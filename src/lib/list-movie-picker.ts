import type { ArchiveMovie } from './archive-movies';
import type { FilmLog } from './scene-model';
export type WatchedSort = 'watched-desc' | 'watched-asc' | 'rating-desc' | 'rating-asc' | 'title' | 'recorded';
export const watchedSortLabels: Record<WatchedSort,string> = {
  'watched-desc':'최근 본 날짜순', 'watched-asc':'오래된 관람일순',
  'rating-desc':'내 별점 높은순', 'rating-asc':'내 별점 낮은순',
  title:'가나다순', recorded:'최근 기록순',
};
const titleCollator=new Intl.Collator('ko');
/** Receives this user's latest log per movie. Unknown dates/ratings always sort last. */
export function sortWatchedMovies(movies: ArchiveMovie[], logs: Pick<FilmLog,'movieId'|'rating'|'watchedOn'|'createdAt'>[], query: string, sort: WatchedSort) {
  const records = new Map(logs.map(log=>[log.movieId,log]));
  const term=query.trim().toLocaleLowerCase().replace(/\s/g,'');
  const titleOrder=(a:ArchiveMovie,b:ArchiveMovie)=>titleCollator.compare(a.title,b.title)||a.id.localeCompare(b.id);
  return movies.filter(m=>records.has(m.id)&&[m.title,m.originalTitle].some(s=>s.toLocaleLowerCase().replace(/\s/g,'').includes(term))).sort((a,b)=>{
    const x=records.get(a.id)!,y=records.get(b.id)!;
    if(sort==='title') return titleOrder(a,b);
    if(sort==='rating-desc'||sort==='rating-asc') {
      if(x.rating===null||y.rating===null) return x.rating===y.rating?titleOrder(a,b):x.rating===null?1:-1;
      return (sort==='rating-desc'?y.rating-x.rating:x.rating-y.rating)||titleOrder(a,b);
    }
    if(sort==='recorded')return y.createdAt.localeCompare(x.createdAt)||titleOrder(a,b);
    if(!x.watchedOn||!y.watchedOn)return x.watchedOn===y.watchedOn?titleOrder(a,b):!x.watchedOn?1:-1;
    return (sort==='watched-desc'?y.watchedOn.localeCompare(x.watchedOn):x.watchedOn.localeCompare(y.watchedOn))||titleOrder(a,b);
  });
}
