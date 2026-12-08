'use client';
import { useEffect, useState } from 'react';
import { useMovies } from '@/hooks/use-movies';
import { normalizeMovie, type ArchiveMovie } from '@/lib/archive-movies';
import { ContentSkeleton } from '@/components/ui/content-skeleton';
import { groupMovieCategoryLabels, groupMovieCategories, type GroupMovieCategory } from '@/types/group-movie';
import styles from './groups-panel.module.css';

export function GroupMoviePicker({ initialCategory, isSaving, onSelect }: {
  initialCategory: GroupMovieCategory;
  isSaving: boolean;
  onSelect: (movie: ArchiveMovie, category: GroupMovieCategory) => void;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const { result: searchResult, retry } = useMovies(searchQuery, pageNumber, Boolean(searchQuery));
  const isWaiting = Boolean(searchInput.trim()) && (searchQuery !== searchInput.trim() || !searchResult);

  useEffect(() => {
    const timeout = setTimeout(() => setSearchQuery(searchInput.trim()), 300);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  return <>
    <div className={styles.categoryChoice} role="group" aria-label="영화 공유 종류">
      {groupMovieCategories.map(movieCategory => <button type="button" key={movieCategory}
        aria-pressed={category === movieCategory} onClick={() => setCategory(movieCategory)}>
        {groupMovieCategoryLabels[movieCategory]}
      </button>)}
    </div>
    <label>영화 검색<input value={searchInput} onChange={event => {
      setSearchInput(event.target.value);
      setPageNumber(1);
    }} placeholder="영화 제목" /></label>
    {isWaiting && <ContentSkeleton variant="rows" count={3} label="영화를 검색하는 중" />}
    {!isWaiting && searchInput.trim() && searchResult?.status === 'error' && <p role="alert">
      {searchResult.message} <button type="button" onClick={retry}>다시 시도</button>
    </p>}
    {!isWaiting && searchInput.trim() && searchResult?.status === 'success' && <>
      <div className={styles.results}>
        {searchResult.data.data.map(movie => <button type="button" key={movie.id} disabled={isSaving}
          onClick={() => onSelect(normalizeMovie(movie), category)}>
          {movie.title} · {movie.year ?? '개봉일 미정'}
        </button>)}
        {searchResult.data.data.length === 0 && <p>검색 결과가 없어요.</p>}
      </div>
      {searchResult.data.pagination.totalPages > 1 && <div className={styles.row}>
        <button type="button" disabled={pageNumber === 1} onClick={() => setPageNumber(page => page - 1)}>이전</button>
        <span>{pageNumber} 페이지</span>
        <button type="button" disabled={pageNumber >= searchResult.data.pagination.totalPages}
          onClick={() => setPageNumber(page => page + 1)}>다음</button>
      </div>}
    </>}
  </>;
}
