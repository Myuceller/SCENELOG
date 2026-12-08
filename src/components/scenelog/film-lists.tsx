'use client';
import Image from 'next/image';
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Plus, ArrowUp, ArrowDown, X, Link as LinkIcon, ListVideo, Check, Search } from 'lucide-react';
import { Modal } from './ui';
import { WindowedList } from './windowed-list';
import { ListCover, ListFilms } from './film-list-gallery';
import { ListLoading } from './list-loading';
import { ContentSkeleton } from '@/components/ui/content-skeleton';
import { useMovies } from '@/hooks/use-movies';
import { normalizeMovie, type ArchiveMovie } from '@/lib/archive-movies';
import { requestLists } from '@/lib/api/film-lists';
import { listVisibilityLabels, type FilmList, type FilmListContent, type FilmListItem, type ListVisibility } from '@/types/film-list';
import styles from './film-lists.module.css';
import type { FilmLog } from '@/lib/scene-model';
import { sortWatchedMovies, type WatchedSort } from '@/lib/list-movie-picker';

const listItemKey=(item:FilmListItem)=>item.movie.id;
const movieKey=(movie:ArchiveMovie)=>movie.id;
export function FilmLists({ userId, watchedMovies, watchedLogs, onOpen }: { userId:string; watchedMovies:ArchiveMovie[]; watchedLogs:FilmLog[]; onOpen:(movie:ArchiveMovie)=>void }) {
  const [result,setResult]=useState<FilmList[]|null>(null),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
  const [selected,setSelected]=useState<string|null>(null),[editor,setEditor]=useState<FilmList|'new'|null>(null),[message,setMessage]=useState('');
  const [confirmDelete,setConfirmDelete]=useState(false),[deleting,setDeleting]=useState(false);
  const requestKey=`${userId}:${refresh}`;
  const [settledKey,setSettledKey]=useState<string|null>(null);
  const fetching=settledKey!==requestKey;
  useEffect(()=>{const controller=new AbortController();requestLists<FilmList[]>(userId,'',undefined,controller.signal).then(data=>{if(!controller.signal.aborted){setResult(data);setError('');}}).catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setSettledKey(requestKey);});return()=>controller.abort();},[userId,requestKey]);
  const list=result?.find(l=>l.id===selected);
  async function copyLink(){if(!list)return;try{await navigator.clipboard.writeText(`${location.origin}/lists/${list.id}`);setMessage('리스트 링크를 복사했어요.');}catch{setMessage('링크를 복사하지 못했어요. 아래 주소를 직접 복사해 주세요.');}}
  async function remove(){if(!list)return;setDeleting(true);try{await requestLists(userId,`/${list.id}`,{method:'DELETE',body:{revision:list.revision}});setResult(prev=>prev?.filter(l=>l.id!==list.id)??[]);setSelected(null);setConfirmDelete(false);setMessage('리스트를 삭제했어요. 관람 기록은 유지됩니다.');}catch(e){setError(e instanceof Error?e.message:'삭제하지 못했어요.');}finally{setDeleting(false);}}
  function back(){setSelected(null);setMessage('');setError('');setConfirmDelete(false);setRefresh(v=>v+1);}
  return <div className={styles.root}>
    {error&&<div role="alert" className={styles.error}>{error} <button onClick={()=>setRefresh(v=>v+1)}>다시 불러오기</button></div>}
    {result&&fetching&&<p role="status" className={styles.loadingStatus}><span className={styles.loadingSpinner} aria-hidden="true"/>리스트를 새로 불러오는 중…</p>}
    {list?<>
      <button className={styles.back} onClick={back}>← 내 리스트</button><div className={styles.heading}><h2>{list.title}</h2><span className={styles.badge}>{listVisibilityLabels[list.visibility]}</span></div>{list.description&&<p className={styles.description}>{list.description}</p>}<p className={styles.muted}>{list.items.length}편 · {list.ownerName}</p>
      <div className={styles.toolbar}><button className={styles.primary} onClick={()=>setEditor(list)}><Plus size={16}/> 영화 추가 · 편집</button>{list.visibility!=='private'&&<button onClick={copyLink}><LinkIcon size={16}/> 링크 복사</button>}<button onClick={()=>setConfirmDelete(true)}>리스트 삭제</button></div>
      {message.includes('직접 복사')&&<input readOnly aria-label="공유 주소" value={`${location.origin}/lists/${list.id}`}/>}
      {list.visibility==='private'&&<p className={styles.muted}>공유하려면 편집에서 친구만 보기 또는 전체 공개로 바꿔주세요.</p>}
      {confirmDelete&&<div className={styles.confirm}><p>〈{list.title}〉 리스트를 삭제할까요? 리스트의 영화와 추천 이유가 삭제됩니다.</p><div className={styles.toolbar}><button disabled={deleting} onClick={remove}>{deleting?'삭제 중…':'삭제하기'}</button><button disabled={deleting} onClick={()=>setConfirmDelete(false)}>취소</button></div></div>}
      <ListFilms list={list} onOpen={onOpen}/>{!list.items.length&&<div className={styles.empty}><h3>첫 영화를 담아보세요.</h3><p>본 영화도, 앞으로 보고 싶은 영화도 좋아요.</p><button onClick={()=>setEditor(list)}>영화 추가</button></div>}
    </>:<>
      <div className={styles.heading}><div><h2>나만의 영화 플레이리스트</h2><p className={styles.muted}>좋아하는 영화들을 주제와 마음으로 묶어보세요.</p></div><button className={styles.primary} onClick={()=>{setEditor('new');setMessage('');}}><Plus size={18}/> 새 리스트</button></div>
      {!result&&fetching&&<ListLoading/>}
      {result?.length===0&&<div className={styles.empty}><ListVideo size={32}/><h3>어떤 영화들을 모아볼까요?</h3><p>감성 충만, 비 오는 날, 친구에게 추천하고 싶은 영화…</p><button onClick={()=>setEditor('new')}>첫 리스트 만들기</button></div>}
      <div className={styles.grid}>{result?.map(l=><article className={styles.card} key={l.id}><div className={styles.heading}><h3><button className={styles.listTitle} onClick={()=>{setSelected(l.id);setMessage('');setError('');}}>{l.title}</button></h3><span className={styles.badge}>{listVisibilityLabels[l.visibility]}</span></div>{l.description&&<p className={styles.preview}>{l.description}</p>}<ListCover items={l.items} title={l.title}/><div className={styles.cardFooter}><span>{l.items.length}편</span><button className={styles.textAction} aria-label={`${l.title} 리스트 전체 보기`} onClick={()=>{setSelected(l.id);setMessage('');setError('');}}>리스트 보기 →</button></div></article>)}</div>
    </>}
    {message&&<p role="status">{message}</p>}
    {editor&&<ListEditor key={editor==='new'?'new':editor.id} userId={userId} list={editor==='new'?undefined:editor} watchedMovies={watchedMovies} watchedLogs={watchedLogs} onClose={()=>setEditor(null)} onSaved={saved=>{setResult(prev=>[saved,...(prev??[]).filter(l=>l.id!==saved.id)]);setSelected(saved.id);setEditor(null);setError('');setMessage('리스트를 저장했어요.');}}/>}
  </div>;
}
function ListEditor({userId,list,watchedMovies,watchedLogs,onClose,onSaved}:{userId:string;list?:FilmList;watchedMovies:ArchiveMovie[];watchedLogs:FilmLog[];onClose:()=>void;onSaved:(l:FilmList)=>void}){
  const initial:FilmListContent={title:list?.title??'',description:list?.description??'',visibility:list?.visibility??'private',items:list?.items??[]};
  const [draft,setDraft]=useState(initial),[saving,setSaving]=useState(false),[error,setError]=useState('');
  const [editingItems,setEditingItems]=useState(false);
  function beforeClose(){return !saving && (JSON.stringify(draft)===JSON.stringify(initial) || window.confirm('저장하지 않은 변경 내용을 버릴까요?'));}
  async function save(){setSaving(true);setError('');try{const saved=await requestLists<FilmList>(userId,list?`/${list.id}`:'',{method:list?'PUT':'POST',body:list?{content:draft,revision:list.revision}:draft});onSaved(saved);}catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요.');}finally{setSaving(false);}}
  const move=useCallback((i:number,delta:number)=>{setDraft(d=>{if(i+delta<0||i+delta>=d.items.length)return d;const items=[...d.items];[items[i],items[i+delta]]=[items[i+delta],items[i]];return{...d,items};});},[]);
  const removeItem=useCallback((id:string)=>setDraft(d=>({...d,items:d.items.filter(item=>item.movie.id!==id)})),[]);
  const updateNote=useCallback((id:string,note:string)=>setDraft(d=>({...d,items:d.items.map(item=>item.movie.id===id?{...item,note}:item)})),[]);
  const selected=useMemo(()=>draft.items.map(item=>item.movie.id),[draft.items]);
  const addMovies=useCallback((movies:ArchiveMovie[])=>setDraft(d=>{const ids=new Set(d.items.map(item=>item.movie.id));const added:FilmListItem[]=[];for(const movie of movies){if(!ids.has(movie.id)){ids.add(movie.id);added.push({movie,note:''});}}return {...d,items:[...d.items,...added]};}),[]);
  const toggleMovie=useCallback((movie:ArchiveMovie)=>setDraft(d=>({...d,items:d.items.some(item=>item.movie.id===movie.id)?d.items.filter(item=>item.movie.id!==movie.id):[...d.items,{movie,note:''}]})),[]);
  const renderEditorRow=useCallback((item:FilmListItem,index:number)=><EditorFilmRow item={item} index={index} last={index===draft.items.length-1} onMove={move} onNote={updateNote} onRemove={removeItem}/>,[draft.items.length,move,updateNote,removeItem]);
  return <Modal title={list?'리스트 편집':'새 리스트'} onClose={onClose} beforeClose={beforeClose} wide><div className={styles.root}>
    <p className={styles.muted}>영화는 지금 담아도, 리스트를 만든 뒤 추가해도 좋아요.</p><form onSubmit={e=>{e.preventDefault();void save();}}><fieldset disabled={saving} className={styles.fields}>
      <label>리스트 이름<input required maxLength={60} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))} placeholder="예: 감성 충만"/></label>
      <label>소개 <span className={styles.muted}>선택</span><textarea rows={2} maxLength={500} value={draft.description} onChange={e=>setDraft(d=>({...d,description:e.target.value}))} placeholder="어떤 영화들을 담은 리스트인가요?"/></label>
      <div className={styles.visibilityField}><span className={styles.fieldLabel}>공개 범위</span><div className={styles.visibilityOptions} role="group" aria-label="공개 범위">{Object.entries(listVisibilityLabels).map(([value,label])=><button type="button" key={value} aria-pressed={draft.visibility===value} onClick={()=>setDraft(d=>({...d,visibility:value as ListVisibility}))}>{label}</button>)}</div></div>
      <div className={styles.addSection}><h3 className={styles.addHeading}>영화 추가 <small>선택</small></h3><MoviePicker watchedMovies={watchedMovies} watchedLogs={watchedLogs} selected={selected} onAdd={addMovies} onToggle={toggleMovie}/></div>
      <div className={styles.itemsSummary}><h3>담은 영화 · {draft.items.length}편</h3>{draft.items.length>0&&<button type="button" className={styles.textAction} aria-expanded={editingItems} onClick={()=>setEditingItems(value=>!value)}>{editingItems?'접기':'편집'}</button>}</div>
      {editingItems&&draft.items.length>0&&<div className={styles.itemsEditor}><WindowedList items={draft.items} itemKey={listItemKey} estimate={200} renderItem={renderEditorRow} label="담은 영화 편집"/></div>}
      {error&&<p role="alert" className={styles.error}>{error}</p>}
      <button className={`${styles.primary} ${styles.save}`} disabled={!draft.title.trim()||saving} type="submit">{saving?'저장 중…':list?'변경 저장':'리스트 만들기'}</button>
    </fieldset></form>
  </div></Modal>;
}
const EditorFilmRow=memo(function EditorFilmRow({item,index,last,onMove,onNote,onRemove}:{item:FilmListItem;index:number;last:boolean;onMove:(i:number,delta:number)=>void;onNote:(id:string,note:string)=>void;onRemove:(id:string)=>void}){
  return <div className={styles.movie}><Image src={item.movie.poster} width={48} height={72} alt=""/><div className={styles.body}><strong>{index+1}. {item.movie.title}</strong><label className={styles.noteLabel}>추천 이유<input maxLength={200} value={item.note} onChange={e=>onNote(item.movie.id,e.target.value)} placeholder="이 영화를 담은 이유 · 선택"/></label><div className={styles.toolbar}><button type="button" disabled={index===0} aria-label={`${item.movie.title} 위로`} onClick={()=>onMove(index,-1)}><ArrowUp size={16}/></button><button type="button" disabled={last} aria-label={`${item.movie.title} 아래로`} onClick={()=>onMove(index,1)}><ArrowDown size={16}/></button><button type="button" aria-label={`${item.movie.title} 목록에서 제거`} onClick={()=>onRemove(item.movie.id)}><X size={16}/> 제거</button></div></div></div>;
});
const PickerMovieRow=memo(function PickerMovieRow({movie,added,joinAbove,joinBelow,caption,onToggle}:{movie:ArchiveMovie;added:boolean;joinAbove:boolean;joinBelow:boolean;caption:string;onToggle:(movie:ArchiveMovie)=>void}){
  return <button className={styles.result} type="button" aria-pressed={added} data-join-above={joinAbove||undefined} data-join-below={joinBelow||undefined} aria-label={`${movie.title}, ${added?'담김, 다시 누르면 취소':'누르면 담기'}`} onClick={()=>onToggle(movie)}><Image src={movie.poster} width={36} height={54} loading="eager" alt=""/><span className={styles.resultText}><strong>{movie.title}</strong><small>{caption}</small></span><span className={styles.checkMark} aria-hidden="true">{added?<Check size={14}/>:<Plus size={14}/>}</span></button>;
});
function MoviePicker({watchedMovies,watchedLogs,selected,onAdd,onToggle}:{watchedMovies:ArchiveMovie[];watchedLogs:FilmLog[];selected:string[];onAdd:(movies:ArchiveMovie[])=>void;onToggle:(movie:ArchiveMovie)=>void}){
  const [source,setSource]=useState<'search'|'watched'>(watchedMovies.length?'watched':'search'),[query,setQuery]=useState(''),[term,setTerm]=useState(''),[page,setPage]=useState(1);
  const [sort,setSort]=useState<WatchedSort>('watched-desc');
  useEffect(()=>{const timer=setTimeout(()=>setTerm(query.trim()),300);return()=>clearTimeout(timer);},[query]);
  const {result,retry}=useMovies(term,page,source==='search'&&!!term);
  const deferredQuery=useDeferredValue(query);
  const sortedWatched=useMemo(()=>sortWatchedMovies(watchedMovies,watchedLogs,'',sort),[watchedMovies,watchedLogs,sort]);
  const searchReady=!!query.trim()&&term===query.trim()&&result?.status==='success';
  const options=useMemo(()=>{if(source!=='watched')return searchReady&&result?.status==='success'?result.data.data.map(normalizeMovie):[];const term=deferredQuery.trim().toLocaleLowerCase().replace(/\s/g,'');return term?sortedWatched.filter(movie=>[movie.title,movie.originalTitle].some(title=>title.toLocaleLowerCase().replace(/\s/g,'').includes(term))):sortedWatched;},[source,sortedWatched,deferredQuery,result,searchReady]);
  const selectedIds=useMemo(()=>new Set(selected),[selected]);
  const records=useMemo(()=>new Map(watchedLogs.map(log=>[log.movieId,log])),[watchedLogs]);
  const available=useMemo(()=>options.filter(movie=>!selectedIds.has(movie.id)),[options,selectedIds]);
  const renderResult=useCallback((movie:ArchiveMovie,index:number)=>{const log=records.get(movie.id);const caption=source==='watched'&&log?`${log.watchedOn||'관람일 미정'} · ${log.rating===null?'미평가':`★ ${log.rating.toFixed(1)}`}`:String(movie.year??'개봉일 미정');return <PickerMovieRow movie={movie} added={selectedIds.has(movie.id)} joinAbove={index>0&&selectedIds.has(options[index-1].id)} joinBelow={index+1<options.length&&selectedIds.has(options[index+1].id)} caption={caption} onToggle={onToggle}/>;},[records,source,selectedIds,options,onToggle]);
  return <section className={styles.picker} aria-label="리스트에 영화 추가">
    <div className={styles.pickerHeader}><div className={styles.sourceTabs} role="group" aria-label="영화 찾기"><button type="button" aria-pressed={source==='watched'} onClick={()=>{setSource('watched');setQuery('');setPage(1);}}>내가 본 영화</button><button type="button" aria-pressed={source==='search'} onClick={()=>{setSource('search');setQuery('');setPage(1);}}>전체 검색</button></div><div className={styles.searchField}><Search size={17} aria-hidden="true"/><input aria-label="리스트에 추가할 영화 검색" enterKeyHint="done" onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(!e.nativeEvent.isComposing)e.currentTarget.blur();}}} value={query} maxLength={100} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder="영화 제목 검색"/><button type="button" className={styles.clearSearch} aria-label="검색어 지우기" disabled={!query} onClick={()=>{setQuery('');setPage(1);}}><X size={16}/></button></div></div>
    {source==='watched'&&<div className={styles.sortBar} role="group" aria-label="내가 본 영화 정렬">
      <button type="button" aria-pressed={sort.startsWith('watched')} aria-label={sort==='watched-asc'?'관람일순, 오래된 순. 최신순으로 변경':'관람일순, 최신순. 오래된 순으로 변경'} onClick={()=>setSort(sort==='watched-desc'?'watched-asc':'watched-desc')}>관람일순 {sort.startsWith('watched')&&(sort==='watched-desc'?<ArrowDown size={13}/>:<ArrowUp size={13}/>)}</button>
      <button type="button" aria-pressed={sort.startsWith('rating')} aria-label={sort==='rating-asc'?'내 별점순, 낮은 순. 높은순으로 변경':'내 별점순, 높은순. 낮은순으로 변경'} onClick={()=>setSort(sort==='rating-desc'?'rating-asc':'rating-desc')}>내 별점순 {sort.startsWith('rating')&&(sort==='rating-desc'?<ArrowDown size={13}/>:<ArrowUp size={13}/>)}</button>
      <button type="button" aria-pressed={sort==='title'} onClick={()=>setSort('title')}>가나다순</button>
      <button type="button" aria-pressed={sort==='recorded'} onClick={()=>setSort('recorded')}>최근 기록순</button>
    </div>}
    <div className={styles.resultMeta}><span>{options.length}편</span><button type="button" className={styles.textAction} disabled={!available.length} onClick={()=>onAdd(available)}>{source==='watched'?'전체 담기':'이 페이지 담기'}</button></div>
    <div key={`${source}:${deferredQuery}:${sort}:${page}`} className={styles.results}>
      {source==='search'&&!query.trim()?<p className={styles.pickerMessage}>제목으로 검색해서 영화를 담아보세요.</p>
      :source==='search'&&(term!==query.trim()||!result)?<ContentSkeleton variant="rows" count={4} label="영화를 검색하는 중"/>
      :source==='search'&&result?.status==='error'?<p className={styles.pickerMessage} role="alert">{result.message} <button type="button" onClick={retry}>다시 검색</button></p>
      :!options.length?<p className={styles.pickerMessage}>영화가 없어요. 다른 제목이나 전체 검색을 이용해 주세요.</p>
      :<WindowedList items={options} itemKey={movieKey} estimate={76} renderItem={renderResult} label="누르면 바로 담기는 영화"/>}
    </div>
    {source==='search'&&<div className={styles.pickerPagination}><button type="button" disabled={!searchReady||page===1} onClick={()=>setPage(p=>p-1)}>이전</button><span>{searchReady?`${page} 페이지`:'—'}</span><button type="button" disabled={!searchReady||result?.status!=='success'||page>=result.data.pagination.totalPages} onClick={()=>setPage(p=>p+1)}>다음</button></div>}
  </section>;
}
