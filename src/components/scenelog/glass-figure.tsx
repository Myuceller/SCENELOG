"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { FigureCard } from "@/lib/figure-cards";
import styles from "./glass-figure.module.css";

interface FigureHandle { open: () => void; setCards: (cards: FigureCard[]) => void; close: () => void; destroy: () => void }
interface FigureOptions {
  accent: string; cards: FigureCard[]; hint: boolean; cardWidth: number;
  onCardClick: (index: number) => void; onToggle: (open: boolean) => void;
}
declare global { interface Window { mountGlassFigure?: (stage: HTMLElement, options: FigureOptions) => FigureHandle | null } }

const SCRIPT = "/glass-figure/glass-figure.js";
let loading: Promise<void> | null = null;
/** The figure ships as a plain browser script; load it once and share it between mounts. */
function loadFigureScript() {
  if (window.mountGlassFigure) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT; script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { loading = null; script.remove(); reject(new Error("glass-figure failed to load")); };
    document.head.appendChild(script);
  });
  return loading;
}

export function GlassFigure({ cards, onCardClick, preview }: { cards: FigureCard[]; onCardClick: (index: number) => void; preview: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const figure = useRef<FigureHandle | null>(null);
  // The figure is mounted once; it reads the latest cards and handler through these refs.
  const latest = useRef({ cards, onCardClick });
  const [open, setOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [ready, setReady] = useState(false);

  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const showingPreview = open && cards.length === 0;
  const canOpenCards = ready || (unavailable && cards.length === 0);

  useEffect(() => {
    if (open) closeButton.current?.focus({ preventScroll: true });
    else if (wasOpen.current) trigger.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  function toggleCards() {
    if (unavailable) setOpen(!open);
    else if (open) figure.current?.close();
    else figure.current?.open();
  }

  useEffect(() => { latest.current = { cards, onCardClick }; figure.current?.setCards(cards); }, [cards, onCardClick]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    let cancelled = false;
    let started = false;
    let visible = !window.IntersectionObserver;
    let frame = 0;
    let idle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function mount() {
      if (cancelled || document.hidden) { started = false; return; }
      void loadFigureScript().then(() => {
        if (cancelled) return;
        if (!visible || document.hidden) { started = false; return; }
        if (!window.mountGlassFigure) { setUnavailable(true); return; }
        const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#ff4b21";
        const mounted = window.mountGlassFigure(element!, {
          accent, cards: latest.current.cards, hint: false, cardWidth: 0.54,
          onCardClick: index => latest.current.onCardClick(index), onToggle: setOpen,
        });
        if (!mounted) { setUnavailable(true); return; }
        figure.current = mounted;
        setReady(true);
      }).catch(() => { if (!cancelled) setUnavailable(true); });
    }
    function schedule() {
      if (cancelled || started || !visible || document.hidden) return;
      started = true;
      // Let the archive paint before compiling the decorative WebGL scene.
      frame = requestAnimationFrame(() => {
        if (window.requestIdleCallback) idle = window.requestIdleCallback(mount, { timeout: 1000 });
        else timer = setTimeout(mount, 0);
      });
    }
    const observer = window.IntersectionObserver ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }) : null;
    observer?.observe(element);
    document.addEventListener("visibilitychange", schedule);
    schedule();
    return () => {
      cancelled = true;
      observer?.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      cancelAnimationFrame(frame);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      clearTimeout(timer);
      figure.current?.destroy(); figure.current = null;
    };
  }, []);

  return <div className={styles.wrap} onKeyDown={event => {
    if (unavailable && event.key === "Escape") setOpen(false);
  }}>
    <div className={styles.frame}>
      <div ref={stage} className={styles.stage} data-unavailable={unavailable || undefined}
        data-preview={showingPreview || undefined} aria-busy={!ready && !unavailable} />
      {open && <button ref={closeButton} type="button" className={styles.close} onClick={toggleCards}><X size={18} />닫기</button>}
      {showingPreview && <div className={styles.preview}>{preview}</div>}
    </div>
    {!open && canOpenCards && <button ref={trigger} type="button" className={styles.trigger} onClick={toggleCards}>
      {cards.length ? "내 취향 카드 보기" : "취향 카드 예시 보기"}
    </button>}
    {!open && !canOpenCards && <p className={styles.hint} role="status">
      {unavailable ? "이 기기에서는 3D 화면을 표시할 수 없어요." : "취향 화면을 준비하고 있어요"}
    </p>}
    {open && cards.length > 0 && <p className={styles.hint}>카드를 누르면 자세히 볼 수 있어요</p>}
  </div>;
}
