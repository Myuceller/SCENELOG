"use client";
import { useCallback, useEffect, useState } from "react";
import {
  fetchGroupOverview,
  fetchGroupDetail,
  fetchSharedGroupList,
  applyGroupAction,
} from "@/lib/api/groups";
import { requestSocial } from "@/lib/api/social";
import { requestLists } from "@/lib/api/film-lists";
import type { ArchiveMovie } from "@/lib/archive-movies";
import type { FilmList } from "@/types/film-list";
import type { SocialList, SocialProfile } from "@/types/social";
import type { GroupAction, GroupOverview, GroupDetail } from "@/types/group";
import { ListFilms } from "@/components/scenelog/film-list-gallery";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import type { GroupMovieCategory } from "@/types/group-movie";
import { GroupMoviePicker } from "./group-movie-picker";
import { GroupDetailHeader } from "./group-detail-header";
import { GroupPhoto } from "./group-photo";
import { GroupPhotoPicker } from "./group-photo-picker";
import { GroupShares, type GroupSection } from "./group-shares";
import styles from "./groups-panel.module.css";
export function GroupsPanel({
  userId,
  onMovie,
}: {
  userId: string;
  onMovie: (movie: ArchiveMovie) => void;
}) {
  const [groupOverview, setGroupOverview] = useState<GroupOverview | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [groupDetail, setGroupDetail] = useState<GroupDetail | null>(null);
  const [error, setError] = useState("");
  const [isSubmittingGroupAction, setSubmittingGroupAction] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isCreatingGroup, setCreatingGroup] = useState(false);
  const [isInvitingFriends, setInvitingFriends] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [newGroupPhoto, setNewGroupPhoto] = useState<string | null>(null);
  const [isPreparingPhoto, setPreparingPhoto] = useState(false);
  const [friendResult, setFriendResult] = useState<{
    key: string;
    friends: SocialProfile[];
    hasNext: boolean;
  } | null>(null);
  const [friendPage, setFriendPage] = useState(1);
  const [invitees, setInvitees] = useState<string[]>([]);
  const [shareType, setShareType] = useState<"movie" | "list" | null>(null);
  const [lists, setLists] = useState<FilmList[] | null>(null);
  const [listsFailed, setListsFailed] = useState(false);
  const [openedList, setOpenedList] = useState<FilmList | null>(null);
  const [note, setNote] = useState("");
  const [section, setSection] = useState<GroupSection>("recommendation");
  const [movieCategory, setMovieCategory] = useState<GroupMovieCategory>("recommendation");
  useEffect(() => {
    if (!groupId || isSubmittingGroupAction) {
      return;
    }
    function refreshVisibleGroup() {
      if (document.visibilityState === "visible") {
        setRevision((value) => value + 1);
      }
    }
    const intervalId = window.setInterval(refreshVisibleGroup, 30_000);
    window.addEventListener("focus", refreshVisibleGroup);
    document.addEventListener("visibilitychange", refreshVisibleGroup);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshVisibleGroup);
      document.removeEventListener("visibilitychange", refreshVisibleGroup);
    };
  }, [groupId, isSubmittingGroupAction]);
  const friendKey = `${userId}:${friendPage}`;
  const friends = friendResult?.key === friendKey ? friendResult.friends : null;
  const hasNext = friendResult?.key === friendKey && friendResult.hasNext;
  useEffect(() => {
    const controller = new AbortController();
    fetchGroupOverview({ userId, signal: controller.signal })
      .then((data) => {
        setGroupOverview(data);
        setLoadFailed(false);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(error.message);
          setLoadFailed(true);
        }
      });
    return () => controller.abort();
  }, [userId, revision]);
  useEffect(() => {
    if (!groupId) {
      return;
    }
    const controller = new AbortController();
    fetchGroupDetail({ userId, groupId, signal: controller.signal })
      .then((data) => {
        setGroupDetail(data);
        setLoadFailed(false);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(error.message);
          setLoadFailed(true);
        }
      });
    return () => controller.abort();
  }, [userId, groupId, revision]);
  useEffect(() => {
    if (!isCreatingGroup && !isInvitingFriends) {
      return;
    }
    const controller = new AbortController();
    requestSocial<SocialList>(
      userId,
      new URLSearchParams({ tab: "friends", page: String(friendPage) }).toString(),
      undefined,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setFriendResult({ key: friendKey, friends: data.users, hasNext: data.hasNext });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(error.message);
          setFriendResult({ key: friendKey, friends: [], hasNext: false });
        }
      });
    return () => controller.abort();
  }, [userId, isCreatingGroup, isInvitingFriends, friendPage, friendKey]);
  useEffect(() => {
    if (shareType !== "list") {
      return;
    }
    const controller = new AbortController();
    requestLists<FilmList[]>(userId, "", undefined, controller.signal)
      .then(setLists)
      .catch((error) => {
        if (!controller.signal.aborted) {
          setError(error.message);
          setListsFailed(true);
        }
      });
    return () => controller.abort();
  }, [userId, shareType]);
  const submitGroupAction = useCallback(
    async (action: GroupAction) => {
      setSubmittingGroupAction(true);
      setError("");
      try {
        await applyGroupAction({ userId, action });
        setRevision((v) => v + 1);
        return true;
      } catch (error) {
        setError(error instanceof Error ? error.message : "요청에 실패했어요.");
        return false;
      } finally {
        setSubmittingGroupAction(false);
      }
    },
    [userId],
  );
  async function openSharedFilmList(id: string) {
    if (!groupId) {
      return;
    }
    setSubmittingGroupAction(true);
    setError("");
    try {
      setOpenedList(await fetchSharedGroupList({ userId, groupId, listId: id }));
    } catch (error) {
      setError(error instanceof Error ? error.message : "리스트를 불러오지 못했어요.");
    } finally {
      setSubmittingGroupAction(false);
    }
  }
  async function shareMovie(movie: ArchiveMovie, category: GroupMovieCategory) {
    if (!groupId) {
      return;
    }
    const saved = await submitGroupAction({ action: "movie", groupId, movie, note, category });
    if (saved) {
      setSection(category);
      setShareType(null);
    }
  }
  const openFriendInvitationForm = (create: boolean) => {
    setInvitees([]);
    if (create) setNewGroupPhoto(null);
    setFriendPage(1);
    setFriendResult(null);
    setCreatingGroup(create);
    setInvitingFriends(!create);
  };
  return (
    <section className={styles.root} aria-label="내 그룹">
      {error && (
        <p role="alert" className={styles.error}>
          {error}{" "}
          {loadFailed && (
            <button
              onClick={() => {
                setError("");
                setLoadFailed(false);
                setRevision((v) => v + 1);
              }}
            >
              다시 시도
            </button>
          )}
        </p>
      )}
      {openedList ? (
        <>
          <button onClick={() => setOpenedList(null)}>← 그룹으로</button>
          <h2>{openedList.title}</h2>
          <p>{openedList.description}</p>
          <p>
            {openedList.items.length}편 · {openedList.ownerName}
          </p>
          <ListFilms list={openedList} onOpen={onMovie} />
        </>
      ) : isCreatingGroup || isInvitingFriends ? (
        <>
          <button
            onClick={() => {
              setCreatingGroup(false);
              setInvitingFriends(false);
            }}
          >
            ← 돌아가기
          </button>
          <h2>{isCreatingGroup ? "그룹 만들기" : "친구 초대"}</h2>
          {isCreatingGroup && <GroupPhotoPicker userId={userId} hasPhoto={false} isSaving={isSubmittingGroupAction || isPreparingPhoto} onPreparingChange={setPreparingPhoto} onChoose={(photo) => { setNewGroupPhoto(photo); return true; }} />}
          {isCreatingGroup && (
            <label>
              그룹 이름
              <input
                value={groupName}
                maxLength={60}
                onChange={(event) => setGroupName(event.target.value)}
                placeholder="예: 주말 영화 모임"
              />
            </label>
          )}
          <p>초대할 친구를 선택해 주세요. 초대를 수락하면 그룹에 참여합니다.</p>
          <div className={styles.people}>
            {!friends ? (
              <ContentSkeleton variant="rows" count={3} label="친구 목록을 불러오는 중" />
            ) : (
              friends.map((f) => (
                <label key={f.id}>
                  <input
                    type="checkbox"
                    checked={invitees.includes(f.id)}
                    onChange={() =>
                      setInvitees((v) =>
                        v.includes(f.id) ? v.filter((id) => id !== f.id) : [...v, f.id],
                      )
                    }
                  />
                  {f.displayName}
                </label>
              ))
            )}
          </div>
          <div className={styles.row}>
            <button disabled={friendPage === 1} onClick={() => setFriendPage((p) => p - 1)}>
              이전
            </button>
            <span>
              {friendPage} 페이지 · {invitees.length}명 선택
            </span>
            <button disabled={!hasNext} onClick={() => setFriendPage((p) => p + 1)}>
              다음
            </button>
          </div>
          <button
            className={styles.primary}
            disabled={
              isSubmittingGroupAction || isPreparingPhoto || (isCreatingGroup ? !groupName.trim() : !invitees.length)
            }
            onClick={async () => {
              const ok = await submitGroupAction(
                isCreatingGroup
                  ? { action: "create", name: groupName.trim(), invitees, ...(newGroupPhoto ? { photoBase64: newGroupPhoto } : {}) }
                  : { action: "invite", groupId: groupId!, invitees },
              );
              if (ok) {
                setCreatingGroup(false);
                setInvitingFriends(false);
                setGroupName("");
                setInvitees([]);
              }
            }}
          >
            {isCreatingGroup ? "그룹 만들기" : "초대 보내기"}
          </button>
        </>
      ) : groupId && groupDetail?.group.id === groupId ? (
        <>
          <GroupDetailHeader
            photo={
              <GroupPhotoPicker
                key={groupId}
                compact
                userId={userId}
                groupId={groupId}
                hasPhoto={groupDetail.group.hasPhoto}
                hasPersonalPhoto={groupDetail.group.hasPersonalPhoto}
                revision={revision}
                isSaving={isSubmittingGroupAction}
                onChoose={(photoBase64) => submitGroupAction({ action: "setPersonalPhoto", groupId, photoBase64 })}
                onReset={() => submitGroupAction({ action: "setPersonalPhoto", groupId, photoBase64: null })}
              />
            }
            groupName={groupDetail.group.name}
            memberNames={groupDetail.members.map((member) => member.name)}
            canInvite={groupDetail.group.ownerId === userId}
            onBack={() => {
              setGroupId(null);
              setGroupDetail(null);
              setShareType(null);
            }}
            onInvite={() => openFriendInvitationForm(false)}
            onShareMovie={() => {
              setMovieCategory(section === "lists" ? "recommendation" : section);
              setShareType("movie");
              setNote("");
            }}
            onShareList={() => {
              setLists(null);
              setListsFailed(false);
              setShareType("list");
              setNote("");
            }}
          />
          {shareType && (
            <div className={styles.box}>
              <div className={styles.row}>
                <h3>{shareType === "movie" ? "영화 공유" : "내 리스트 공유"}</h3>
                <button onClick={() => setShareType(null)}>닫기</button>
              </div>
              <label>
                추천 이유 · 선택
                <input
                  value={note}
                  maxLength={200}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="친구들에게 전하고 싶은 말"
                />
              </label>
              {shareType === "movie" ? (
                <GroupMoviePicker
                  initialCategory={movieCategory}
                  isSaving={isSubmittingGroupAction}
                  onSelect={(movie, category) => void shareMovie(movie, category)}
                />
              ) : (
                <>
                  <p>
                    공유한 리스트는 공개 설정과 관계없이 이 그룹의 모든 멤버가 볼 수 있어요. 원본
                    수정 내용도 반영됩니다.
                  </p>
                  <div className={styles.results}>
                    {lists?.map((filmList) => (
                      <button
                        key={filmList.id}
                        disabled={isSubmittingGroupAction}
                        onClick={async () => {
                          if (
                            await submitGroupAction({
                              action: "list",
                              groupId,
                              listId: filmList.id,
                              note,
                            })
                          ) {
                            setSection("lists");
                            setShareType(null);
                          }
                        }}
                      >
                        {filmList.title} · {filmList.items.length}편
                      </button>
                    ))}
                    {lists === null && !listsFailed ? (
                      <ContentSkeleton variant="rows" count={3} label="리스트를 불러오는 중" />
                    ) : (
                      lists?.length === 0 && <p>공유할 내 리스트가 없어요.</p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
          <GroupShares
            groupId={groupId}
            userId={userId}
            shares={groupDetail.shares}
            section={section}
            onSectionChange={setSection}
            onMovie={onMovie}
            onList={(id) => void openSharedFilmList(id)}
            onAction={submitGroupAction}
            busy={isSubmittingGroupAction}
          />
        </>
      ) : groupId ? (
        !loadFailed && <ContentSkeleton variant="group-detail" label="그룹을 불러오는 중" />
      ) : (
        <>
          <div className={styles.row}>
            <h2>내 그룹</h2>
            <button className={styles.primary} onClick={() => openFriendInvitationForm(true)}>
              그룹 만들기
            </button>
          </div>
          {!groupOverview ? (
            !loadFailed && <ContentSkeleton variant="groups" label="그룹을 불러오는 중" />
          ) : (
            <>
              {groupOverview.invitations.length > 0 && (
                <>
                  <h3>받은 그룹 초대</h3>
                  {groupOverview.invitations.map((i) => (
                    <article className={styles.box} key={i.id}>
                      <strong>{i.name}</strong>
                      <p>{i.inviterName}님이 초대했어요.</p>
                      <div className={styles.row}>
                        <button
                          disabled={isSubmittingGroupAction}
                          onClick={() =>
                            void submitGroupAction({ action: "accept", groupId: i.id })
                          }
                        >
                          수락
                        </button>
                        <button
                          disabled={isSubmittingGroupAction}
                          onClick={() =>
                            void submitGroupAction({ action: "decline", groupId: i.id })
                          }
                        >
                          거절
                        </button>
                      </div>
                    </article>
                  ))}
                </>
              )}
              <div className={styles.groupList}>
                {groupOverview.groups.map((group) => (
                  <button
                    key={group.id}
                    onClick={() => {
                      setGroupDetail(null);
                      setGroupId(group.id);
                    }}
                  >
                    <GroupPhoto userId={userId} groupId={group.id} hasPhoto={group.hasPhoto} revision={revision} />
                    <span className={styles.groupCardText}><strong>{group.name}</strong><small>멤버 {group.memberCount}명</small></span>
                    <span className={styles.groupCardArrow} aria-hidden="true">→</span>
                  </button>
                ))}
              </div>
              {!groupOverview.groups.length && (
                <div className={styles.empty}>
                  <p>아직 그룹이 없습니다</p>
                  <button className={styles.primary} onClick={() => openFriendInvitationForm(true)}>
                    ＋ 그룹 만들기
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
