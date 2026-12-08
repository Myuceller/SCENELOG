import type { ArchiveMovie } from '@/lib/archive-movies';
export type ListVisibility = 'private' | 'friends' | 'public';
export const listVisibilityLabels: Record<ListVisibility, string> = { private: '나만 보기', friends: '친구만 보기', public: '전체 공개' };
export interface FilmListItem { movie: ArchiveMovie; note: string }
export interface FilmListContent { title: string; description: string; visibility: ListVisibility; items: FilmListItem[] }
export interface FilmList extends FilmListContent { id: string; ownerId: string; ownerName: string; revision: number; updatedAt: string }
