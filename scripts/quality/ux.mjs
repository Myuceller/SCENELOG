// Read-only guest flows in Chrome. Install the shared audit tools with npm run quality:setup.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { values: options } = parseArgs({ options: {
  base: { type: 'string' }, tools: { type: 'string' }, devices: { type: 'string', default: 'desktop,mobile' },
} });
if (!options.base) throw new Error('Pass --base=http://127.0.0.1:3046 or the production origin.');
const base = new URL(options.base);
if (!['http:', 'https:'].includes(base.protocol) || base.href !== base.origin + '/') {
  throw new Error('--base must be an HTTP(S) origin without credentials or a path');
}
const devices = [...new Set(options.devices.split(',').map(item => item.trim()))];
if (devices.some(device => !['desktop', 'mobile'].includes(device))) throw new Error('Choose desktop and/or mobile for --devices.');

const requireTools = createRequire(join(resolve(options.tools ?? join(root, '.local/quality-tools')), 'package.json'));
const requireLighthouse = createRequire(requireTools.resolve('lighthouse/package.json'));
const { default: puppeteer } = await import(pathToFileURL(requireLighthouse.resolve('puppeteer-core')));
const { getChromePath } = await import(pathToFileURL(requireLighthouse.resolve('chrome-launcher')));
const nav = 'nav[aria-label="주 메뉴"]';

async function openView(page, view) {
  await page.goto(new URL('/app#' + view, base).href, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(nav + ' a[aria-current="page"][href="#' + view + '"]', { visible: true });
}

async function activate(page, selector, device) {
  await page.waitForSelector(selector, { visible: true });
  if (device === 'mobile') {
    try {
      await page.tap(selector);
    } catch (error) {
      throw new Error('Could not tap ' + selector + ': ' + error.message);
    }
  } else {
    await page.focus(selector);
    await page.keyboard.press('Enter');
  }
}

async function checkNavigation(page, device) {
  await openView(page, 'discover');
  const initialHistoryLength = await page.evaluate(() => history.length);
  for (const view of ['diary', 'collection', 'collection']) {
    const link = nav + ' a[href="#' + view + '"]';
    await activate(page, link, device);
    await page.waitForSelector(link + '[aria-current="page"]');
  }
  assert.equal(await page.evaluate(() => history.length) - initialHistoryLength, 2, 'Changing views adds one entry per distinct view');
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector(nav + ' a[href="#diary"][aria-current="page"]');
  await page.goForward({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector(nav + ' a[href="#collection"][aria-current="page"]');
}

async function checkMenuAndSkipLink(page) {
  await openView(page, 'collection');
  const links = await page.$$eval(nav + ' a', items => items.map(item => ({
    label: item.innerText.trim(), href: item.href,
  })));
  for (const { label, href } of links) {
    const namedLink = await page.$('::-p-aria([name="' + label + '"][role="link"])');
    assert.ok(namedLink, 'A menu link has the accessible name ' + label);
    assert.equal(await namedLink.evaluate(el => el.href), href, 'The visible label names the intended link: ' + label);
  }
  await page.focus('a.skip-link');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement.id === 'main');
  assert.equal(new URL(page.url()).hash, '#collection', 'Skipping the menu preserves the selected view');
  await page.waitForSelector(nav + ' a[href="#collection"][aria-current="page"]');
}

async function measureMovieOpen(page, device, poster, movieTitle) {
  const inputType = device === 'mobile' ? 'pointerdown' : 'keydown';
  await page.$eval(poster, (button, { inputType, movieTitle }) => {
    performance.clearMeasures('qa-movie-open');
    button.addEventListener(inputType, event => {
      if (!event.isTrusted || (event.type === 'keydown' && event.key !== 'Enter')) return;
      const inputTime = event.timeStamp;
      function waitForVisibleTitle() {
        const dialog = document.querySelector('dialog[open]');
        const heading = dialog?.querySelector('h2');
        if (heading?.textContent === movieTitle) {
          const bounds = heading.getBoundingClientRect();
          if (bounds.height > 0 && bounds.top < innerHeight && bounds.bottom > 0 && Number(getComputedStyle(dialog).opacity) > 0) {
            requestAnimationFrame(() => performance.measure('qa-movie-open', { start: inputTime, end: performance.now() }));
            return;
          }
        }
        requestAnimationFrame(waitForVisibleTitle);
      }
      requestAnimationFrame(waitForVisibleTitle);
    }, { once: true, capture: true });
  }, { inputType, movieTitle });
  await activate(page, poster, device);
  const elapsed = await page.waitForFunction(() => performance.getEntriesByName('qa-movie-open', 'measure')[0]?.duration);
  return Math.round(await elapsed.jsonValue());
}

async function checkMovieLoginAndFocus(page, device) {
  await openView(page, 'discover');
  const poster = 'article button[aria-label$=" 기록 열기"]';
  await page.waitForSelector(poster, { visible: true });
  const movieTitle = await page.$eval(poster, el => el.getAttribute('aria-label').replace(/ 기록 열기$/, ''));
  const firstOpenMs = await measureMovieOpen(page, device, poster, movieTitle);
  // The mobile sheet slides in from below. A touch needs the button inside
  // the visual viewport, not just attached to the open dialog.
  await page.$eval('dialog[open]', dialog => Promise.allSettled(dialog.getAnimations().map(animation => animation.finished)).then(() => {}));
  const loginButton = 'dialog[open] ::-p-aria([name="로그인하고 기록하기"][role="button"])';
  await activate(page, loginButton, device);
  await page.waitForFunction(() => document.activeElement.closest('dialog')?.querySelector('h2')?.textContent === '로그인하고 기록을 남겨보세요');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 1);
  assert.equal(await page.$eval('dialog[open] h2', el => el.textContent), movieTitle);
  assert.ok(await page.$eval(loginButton, el => el === document.activeElement), 'Focus returns to the record button');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  assert.ok(await page.$eval(poster, el => el === document.activeElement), 'Focus returns to the original movie poster');
  const reopenMs = await measureMovieOpen(page, device, poster, movieTitle);
  console.log('MOVIE_OPEN', device, JSON.stringify({ firstOpenMs, reopenMs }), 'input to visible title + next frame (ms). Detail API completion and INP require separate measurements.');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || getChromePath(), headless: true });
try {
  for (const device of devices) {
    const context = await browser.createBrowserContext();
    for (const [name, check] of [
      ['First movie open, login gate and focus on dismissal', checkMovieLoginAndFocus],
      ['Back and Forward through workspace tabs', checkNavigation],
      ['Visible menu names and skip to current content', checkMenuAndSkipLink],
    ]) {
      const page = await context.newPage();
      try {
        const mobile = device === 'mobile';
        await page.setViewport({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900, isMobile: mobile, hasTouch: mobile });
        page.setDefaultTimeout(15000);
        await check(page, device);
        console.log('PASS', device, name);
      } catch (error) {
        process.exitCode = 1;
        console.error('FAIL', device, name, error.message);
      } finally {
        await page.close();
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}
