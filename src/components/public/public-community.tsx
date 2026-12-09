"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ArchiveMovie } from "@/lib/archive-movies";
import type { PublicSocial } from "@/types/public-social";
import { RecordCard, Pagination } from "@/components/social/social-cards";
import styles from "@/components/social/friends-tab.module.css";

export function PublicCommunity({ initialData, profileId, onMovie }: { initialData?: PublicSocial; profileId?: string; onMovie?: (movie: ArchiveMovie) => void }) {
  const router = useRouter();
  const [page, setPage] = useState(initialData?.page ?? 1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: PublicSocial; error?: string } | null>(null);
  const initialPageData = initialData?.page === page ? initialData : undefined;
  const key = `${profileId ?? ""}:${page}:${attempt}`;
  useEffect(() => {
    if (initialPageData) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), ...(profileId ? { profile: profileId } : {}) });
    fetch(`/api/public/social?${params}`, { signal: controller.signal, cache: "no-store" }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message || "공개 기록을 불러오지 못했습니다.");
      if (!controller.signal.aborted) setResult({ key, data: body });
    }).catch(error => { if (!controller.signal.aborted) setResult({ key, error: error instanceof Error ? error.message : "다시 시도해 주세요." }); });
    return () => controller.abort();
  }, [key, page, profileId, initialPageData]);
  const requestedPage = result?.key === key ? result : null;
  const pageData = initialPageData ?? requestedPage?.data;
  const pageError = requestedPage?.error;
  return <section className={`${styles.page} public-community`} aria-labelledby="public-records-title">
    <div className={styles.heading}><div><span className={styles.eyebrow}>SCENES WE SHARE</span><h1 id="public-records-title">{profileId && pageData?.profiles[0] ? `${pageData.profiles[0].displayName}의 장면` : "함께 보는 영화 기록"}</h1><p>공개로 설정된 별점과 감상을 로그인 없이 읽어보세요.</p></div><Link href="/login">로그인하고 기록 남기기 ↗</Link></div>
    {!pageData && !pageError && <p role="status">공개 기록을 불러오는 중…</p>}
    {!pageData && pageError && <p role="alert">{pageError} <button onClick={() => setAttempt(value => value + 1)}>다시 시도</button></p>}
    {pageData && <><div className={styles.people}>{!profileId && pageData.profiles.map(profile => <Link className={styles.person} href={`/people/${encodeURIComponent(profile.id)}`} key={profile.id}><strong>{profile.displayName}</strong><span>평가 {profile.ratedCount}편 · 리뷰 {profile.reviewCount}개</span></Link>)}</div>
      <div className={styles.recordGrid}>{pageData.records.map(record => <RecordCard key={`${record.userId}:${record.id}`} record={record} profileHref={`/people/${encodeURIComponent(record.userId)}`} movieHref={!onMovie && /^\d+$/.test(record.movie.id) ? `/movies/${record.movie.id}` : undefined} onProfile={() => { router.push(`/people/${encodeURIComponent(record.userId)}`); }} onMovie={() => { if (onMovie) onMovie(record.movie); else router.push(/^\d+$/.test(record.movie.id) ? `/movies/${record.movie.id}` : "/app"); }} />)}</div>
      {!pageData.records.length && <p className={styles.empty}>아직 공개된 영화 기록이 없어요.</p>}
      <Pagination page={page} hasNext={pageData.hasNext} onChange={setPage} />
    </>}
  </section>;
}
