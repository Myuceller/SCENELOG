"use client";

import Image from "next/image";
import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import type { ArchiveMovie } from "@/lib/archive-movies";
import { buildFigureCards } from "@/lib/figure-cards";
import { buildTasteInsights, MIN_RATED } from "@/lib/taste-insights";
import { getTodayInSeoul, type AccountId, type FilmLog } from "@/lib/scene-model";
import { buildMonthlyPreview } from "@/lib/discovery-preview";
import type { DiscoveryHero } from "@/types/discovery";
import { Modal } from "./ui";
import { GlassFigure } from "./glass-figure";
import { TasteDetail } from "./taste-detail";
import styles from "./taste-hero.module.css";

export function TasteHero({ movies, logs, user, isGuest, preview, loadDetails, archiveError, onRecord, onOpenMovie, onDiary }: {
  movies: ArchiveMovie[]; logs: FilmLog[]; user: AccountId; isGuest: boolean;
  preview?: DiscoveryHero; loadDetails?: () => Promise<unknown>; archiveError?: string | null;
  onRecord: () => void; onOpenMovie: (movie: ArchiveMovie) => void; onDiary: () => void;
}) {
  const month = getTodayInSeoul().slice(0, 7);
  const [opened, setOpened] = useState<number | null>(null);
  const analysis = useMemo(() => preview ? null : buildTasteInsights(movies, logs, user), [preview, movies, logs, user]);
  const cards = useMemo(() => preview?.cards ?? buildFigureCards(analysis?.insights ?? []), [preview, analysis]);
  const ratedCount = preview?.ratedCount ?? analysis?.ratedCount ?? 0;
  const originOf = useCallback((index: number) => document.querySelectorAll(".gf-card")[index]?.getBoundingClientRect() ?? null, []);
  const { monthlyCount, monthPosters } = useMemo(
    () => preview ?? buildMonthlyPreview(movies, logs, user),
    [preview, movies, logs, user],
  );
  function openCard(index: number) {
    setOpened(index);
    if (preview) void loadDetails?.();
  }
  const remaining = Math.max(0, MIN_RATED - ratedCount);

  return <section className={styles.hero} aria-label="나의 영화 취향 분석">
    <div className={styles.title}>
      {cards.length
        ? <><p className={styles.eyebrow}>{ratedCount}편의 별점으로 분석했어요</p><h1>내가 몰랐던 내 취향<br /><em>{cards.length}가지</em>를 찾았어요</h1></>
        : <><p className={styles.eyebrow}>나의 취향 분석</p><h1>기록이 쌓이면,<br /><em>내 취향</em>이 보여요</h1></>}
    </div>
    <GlassFigure cards={cards} onCardClick={openCard} preview={cards.length === 0 &&
      <article className={styles.sampleCard} aria-label="취향 카드 예시">
        <p className={styles.sampleLabel}>취향 카드 예시</p>
        <h2>SF 영화에 별점을<br />더 후하게 줬어요</h2>
        <dl className={styles.sampleRatings}>
          <div><dt>SF 평균</dt><dd>★ 4.7</dd></div>
          <div><dt>전체 평균</dt><dd>★ 4.1</dd></div>
        </dl>
        <p className={styles.sampleHint}>{remaining > 0
          ? `영화 ${remaining}편${ratedCount ? "만 더 평가하면" : "에 별점을 남기면"} 내 취향을 분석해요.`
          : "더 많은 영화에 별점을 남기면 취향을 발견할 수 있어요."}</p>
        <button type="button" className={styles.primary} onClick={onRecord}>
          {isGuest ? "로그인하고 별점 남기기" : "영화에 별점 남기기"}<ArrowRight size={16} />
        </button>
      </article>
    } />
    {opened !== null && preview && <Modal title="취향 카드" onClose={() => setOpened(null)}>
      {archiveError ? <><p role="alert">{archiveError}</p><button onClick={() => void loadDetails?.()}>다시 불러오기</button></> : <p role="status">카드의 영화 기록을 불러오고 있어요…</p>}
    </Modal>}
    {opened !== null && analysis && analysis.insights.length > 0 && <TasteDetail insights={analysis.insights} index={Math.min(opened, analysis.insights.length - 1)} originOf={originOf} onChange={setOpened} onClose={() => setOpened(null)} onOpenMovie={onOpenMovie} />}
    <div className={styles.actions}>
      <button className={styles.primary} onClick={onRecord}><Plus size={20} />영화 기록하기</button>
      <button className={styles.monthLink} onClick={onDiary}><span>{Number(month.slice(5))}월의 장면 <strong>{monthlyCount}회</strong></span><span className={styles.miniShelf}>{monthPosters.map(movie => <Image key={movie.id} src={movie.poster} width={40} height={60} sizes="24px" alt="" />)}</span><ArrowRight size={17} /></button>
    </div>
  </section>;
}
