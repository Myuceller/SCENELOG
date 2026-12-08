"use client";
import Image from "next/image";
import type { ArchiveMovie } from "@/lib/archive-movies";
import { groupMovieCategoryLabels, type GroupMovieCategory } from "@/types/group-movie";
import type { GroupAction, GroupShare } from "@/types/group";
import styles from "./groups-panel.module.css";

export type GroupSection = GroupMovieCategory | "lists";
export type { GroupShare } from "@/types/group";

const sections: { id: GroupSection; label: string }[] = [
  { id: "recommendation", label: "추천 영화" },
  { id: "watchlist", label: "같이 볼 영화" },
  { id: "watched", label: "함께 본 영화" },
  { id: "lists", label: "공유 리스트" },
];

export function GroupShares({
  groupId,
  userId,
  shares,
  section,
  onSectionChange,
  onMovie,
  onList,
  onAction,
  busy,
}: {
  groupId: string;
  userId: string;
  shares: GroupShare[];
  section: GroupSection;
  onSectionChange: (section: GroupSection) => void;
  onMovie: (movie: ArchiveMovie) => void;
  onList: (listId: string) => void;
  onAction: (action: GroupAction) => Promise<boolean>;
  busy: boolean;
}) {
  const visibleShares = shares.filter((share) =>
    section === "lists" ? share.listId !== null : share.movieCategory === section,
  );

  function castVote(share: GroupShare) {
    void onAction({ action: "vote", groupId, shareId: share.myVote ? null : share.id });
  }

  function changeCategory(share: GroupShare, category: GroupMovieCategory) {
    void onAction({ action: "setMovieCategory", groupId, shareId: share.id, category });
  }

  return (
    <section aria-label="모임에 공유된 콘텐츠">
      <div className={styles.sectionTabs} role="group" aria-label="모임 공유 목록">
        {sections.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={section === item.id}
            onClick={() => onSectionChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {section === "watchlist" && (
        <p className={styles.voteHint}>한 사람당 한 표 · 다른 영화를 누르면 표가 바뀝니다</p>
      )}
      {visibleShares.length === 0 && (
        <p className={styles.emptyShares}>
          아직 {section === "lists" ? "공유한 리스트" : groupMovieCategoryLabels[section]}가 없어요.
        </p>
      )}
      <div className={styles.shares}>
        {visibleShares.map((share) => (
          <article key={share.id} className={styles.share}>
            {share.movie && <Image src={share.movie.poster} width={48} height={72} alt="" />}
            <div className={styles.shareBody}>
              <strong>{share.movie ? share.movie.title : share.listTitle}</strong>
              <small>{share.authorName}님이 공유</small>
              {share.note && <p>{share.note}</p>}
              <div className={styles.shareActions}>
                {share.movie && (
                  <button type="button" onClick={() => share.movie && onMovie(share.movie)}>
                    영화 보기
                  </button>
                )}
                {share.listId && (
                  <button type="button" onClick={() => share.listId && onList(share.listId)}>
                    리스트 보기
                  </button>
                )}
                {section === "watchlist" && (
                  <button
                    type="button"
                    className={styles.voteButton}
                    aria-pressed={share.myVote}
                    disabled={busy}
                    onClick={() => castVote(share)}
                  >
                    {share.myVote ? "투표 취소" : "투표"} · {share.voteCount}표
                  </button>
                )}
                {section === "watchlist" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeCategory(share, "watched")}
                  >
                    함께 봤어요
                  </button>
                )}
                {section === "watched" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeCategory(share, "watchlist")}
                  >
                    같이 볼 영화로
                  </button>
                )}
                {section === "recommendation" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeCategory(share, "watchlist")}
                  >
                    같이 볼 영화로
                  </button>
                )}
                {share.authorId === userId && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void onAction({ action: "removeShare", groupId, shareId: share.id })
                    }
                  >
                    공유 취소
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
