"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import type { ArchiveMovie } from "@/lib/archive-movies";
import type { TasteInsight } from "@/lib/taste-insights";
import styles from "./taste-detail.module.css";

const percent = (value: number) => `${Math.max(0, Math.min(5, value)) / 5 * 100}%`;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The opened analysis card: flies out of the figure's card, pages with arrows or swipes, closes with Esc or the backdrop. */
export function TasteDetail({ insights, index, originOf, onChange, onClose, onOpenMovie }: {
  insights: TasteInsight[]; index: number; originOf: (index: number) => DOMRect | null;
  onChange: (index: number) => void; onClose: () => void; onOpenMovie: (movie: ArchiveMovie) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const count = insights.length;
  const active = insights[index];

  // Fly out of the card that was tapped (first paint only; paging only fades the content).
  useLayoutEffect(() => {
    const element = page.current;
    const origin = originOf(index);
    if (!element || !origin || reducedMotion()) return;
    const box = element.getBoundingClientRect();
    const offsetX = origin.left + origin.width / 2 - (box.left + box.width / 2);
    const offsetY = origin.top + origin.height / 2 - (box.top + box.height / 2);
    const scale = Math.max(.18, origin.width / box.width);
    const entrance = element.animate([
      { transform: `translate(${offsetX}px,${offsetY}px) scale(${scale})`, opacity: 0 },
      { transform: "none", opacity: 1 },
    ], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
    return () => entrance.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const element = panel.current;
    if (!element || reducedMotion()) { onClose(); return; }
    const current = getComputedStyle(element);
    const transform = current.transform;
    element.animate([
      { transform, opacity: current.opacity },
      { transform: `${transform} translateY(8px) scale(.98)`, opacity: 0 },
    ], { duration: 150, easing: "ease-in", fill: "forwards" }).onfinish = onClose;
  }, [onClose]);

  const step = useCallback((direction: number) => {
    onChange((index + direction + count) % count);
  }, [index, count, onChange]);

  useEffect(() => {
    closeButton.current?.focus({ preventScroll: true });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    // Capture phase + stopPropagation keeps Esc/arrows from also reaching the figure underneath.
    const onKey = (event: KeyboardEvent) => {
      if (!["Escape", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.stopPropagation();
      if (event.key === "Escape") close(); else step(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close, step]);

  if (!active) return null;
  return createPortal(<>
    <div className={styles.veil} onClick={close} />
    <button ref={closeButton} className={styles.close} onClick={close} aria-label="닫기"><X size={20} /></button>
    <div ref={panel} className={styles.detail} role="dialog" aria-modal="true" aria-label={active.label}>
      <div className={styles.sheet}
        onTouchStart={event => {
          const touch = event.touches[0];
          touchStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={event => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
        }}>
        <div key={active.id} ref={page} className={styles.page}>
          <InsightCard insight={active} insights={insights} onOpenMovie={movie => { close(); onOpenMovie(movie); }} />
        </div>
      </div>
      <div className={styles.nav}>
        <button onClick={() => step(-1)} aria-label="이전 카드"><ArrowLeft size={20} /></button>
        <span aria-live="polite" aria-atomic="true">{index + 1} / {count}</span>
        <button onClick={() => step(1)} aria-label="다음 카드"><ArrowRight size={20} /></button>
      </div>
    </div>
  </>, document.body);
}

type RankMode = "liked" | "watched";
const rankHeadings = {
  liked: "별점으로 본 내 장르 순위",
  watched: "시청 편수로 본 내 장르 순위",
};

function InsightCard({ insight, insights, onOpenMovie }: {
  insight: TasteInsight;
  insights: TasteInsight[];
  onOpenMovie: (movie: ArchiveMovie) => void;
}) {
  const [rankMode, setRankMode] = useState<RankMode>("liked");
  const [showRemainingFilms, setShowRemainingFilms] = useState(false);
  const ranking = insight.rank;
  const isHighestRating = insight.id === "best";
  const remainingFilmCount = isHighestRating ? Math.max(0, insight.films.length - 3) : 0;
  const lead = insight.films[0]?.movie;
  const headerName = ranking?.[rankMode][0]?.name ?? insight.name;
  const heading = ranking ? rankHeadings[rankMode] : insight.sentence;

  return <article className={styles.card} style={{ "--hue": insight.hue } as CSSProperties}>
    <header className={styles.hero}>
      {!ranking && lead && !lead.poster.includes("placeholder") && <Image src={lead.poster} fill sizes="400px" alt="" />}
      <div className={styles.kicker}>{insight.label}</div>
      <div className={styles.number}><b>{insight.big}</b><span title={headerName}>{headerName}</span></div>
    </header>
    <div className={styles.body}>
      <div className={styles.summary}>
        <h2>{heading}</h2>
        {/* Only text shares this grid cell so each summary has room at the current font size and width. */}
        {insights.flatMap(card => card.rank ? Object.values(rankHeadings) : [card.sentence])
          .filter(sentence => sentence !== heading)
          .map((sentence, index) => <span key={index} aria-hidden="true">{sentence}</span>)}
      </div>
      <div className={styles.metrics}>
        {ranking
          ? <div className={styles.toggle} role="group" aria-label="순위 기준">
              <span className={styles.thumb} style={{ transform: `translateX(${rankMode === "liked" ? 0 : 100}%)` }} />
              <button aria-pressed={rankMode === "liked"} onClick={() => setRankMode("liked")}>좋아한 순</button>
              <button aria-pressed={rankMode === "watched"} onClick={() => setRankMode("watched")}>많이 본 순</button>
            </div>
          : <RatingChart insight={insight} />}
      </div>
      {ranking ? <>
        <ol className={styles.ranking}>
          {ranking[rankMode].map((row, index) => <li key={row.name}>
            <span className={styles.rankNo}>{index + 1}위</span>
            <span>{row.name}</span>
            <span className={styles.rankValue}>
              <b>{rankMode === "liked" ? `★ ${row.average.toFixed(1)}` : `${row.count}편`}</b>
              {" "}{rankMode === "liked" ? `${row.count}편` : `★ ${row.average.toFixed(1)}`}
            </span>
          </li>)}
        </ol>
        <p className={styles.foot}>
          {ranking.criteria[rankMode]}
          {" "}{ranking.foot}
        </p>
      </> : <>
        <div className={styles.more}>
          {insight.films.slice(0, 3).map(({ movie, log }) => <button key={movie.id}
            onClick={() => onOpenMovie(movie)} aria-label={isHighestRating ? `${movie.title} 기록 열기` : `${movie.title} ${log.rating?.toFixed(1)}점 기록 열기`}>
            <Image src={movie.poster} width={120} height={180} sizes="120px" alt="" />
            <small><span>{movie.title}</span>{!isHighestRating && <b>★{log.rating?.toFixed(1)}</b>}</small>
          </button>)}
        </div>
        {remainingFilmCount > 0 && <div className={styles.remainingFilms}>
          <button type="button" aria-expanded={showRemainingFilms} onClick={() => setShowRemainingFilms(!showRemainingFilms)}>
            {showRemainingFilms ? "접기" : `나머지 ${remainingFilmCount}편 보기`}
          </button>
          {showRemainingFilms && <ul>{insight.films.slice(3).map(({ movie }) => <li key={movie.id}>
            <button type="button" onClick={() => onOpenMovie(movie)} aria-label={`${movie.title} 기록 열기`}>{movie.title}</button>
          </li>)}</ul>}
        </div>}
        {insight.stats.length > 0 && <dl className={styles.stats}>
          {insight.stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>}
      </>}
    </div>
  </article>;
}

function RatingChart({ insight }: { insight: TasteInsight }) {
  if (insight.bars) return <div className={styles.mini}>
    {insight.bars.map(bar => <div key={bar.label}>
      <span>{bar.label}</span><i style={{ "--w": percent(bar.average) } as CSSProperties} /><b>{bar.average.toFixed(1)}</b>
    </div>)}
  </div>;

  const comparison = insight.compare;
  if (!comparison) return null;
  return <div className={styles.compare}>
    <div className={styles.track}>
      <span className={styles.fillBar} style={{ "--w": percent(comparison.value) } as CSSProperties} />
      <span className={styles.mark} style={{ "--x": percent(comparison.base) } as CSSProperties} />
    </div>
    <div className={styles.compareCaption}>
      <span>{comparison.baseLabel} <b>{comparison.base.toFixed(1)}</b></span>
      <span>{comparison.valueLabel} <b>{comparison.value.toFixed(1)}</b></span>
    </div>
  </div>;
}
