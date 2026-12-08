'use client';
import Image from 'next/image';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ArchiveMovie } from '@/lib/archive-movies';
import type { FilmList, FilmListItem } from '@/types/film-list';
import { WindowedList } from './windowed-list';
import styles from './film-lists.module.css';

const POSTER_WIDTH=88, POSTER_GAP=8, POSTER_STEP=POSTER_WIDTH+POSTER_GAP;
function LoadingPoster({src,alt,compact=false}:{src:string;alt:string;compact?:boolean}) {
  const [state,setState]=useState<'loading'|'ready'|'error'>('loading');
  return <div className={styles.loadingPoster} aria-busy={state==='loading'}>
    {state==='loading'&&<div className={`${styles.skeleton} ${styles.imageSkeleton}`} aria-hidden="true"/>}
    <Image src={state==='error'?'/images/poster-placeholder.svg':src} alt={alt} width={compact?88:160} height={compact?132:240} sizes={compact?'88px':'(max-width:600px) 30vw, 140px'} data-ready={state!=='loading'} onLoad={()=>setState(previous=>previous==='error'?'error':'ready')} onError={()=>setState('error')}/>
  </div>;
}
/** Keep a long playlist swipeable without mounting thousands of posters. */
export function ListCover({items,title='리스트'}:{items:FilmListItem[];title?:string}) {
  const rail=useRef<HTMLDivElement>(null);
  const [view,setView]=useState({left:0,width:320});
  useLayoutEffect(()=>{
    const node=rail.current;if(!node)return;
    const measure=()=>setView({left:node.scrollLeft,width:node.clientWidth});
    measure();const observer=new ResizeObserver(measure);observer.observe(node);
    return()=>observer.disconnect();
  },[items.length]);
  if(!items.length)return null;
  const total=items.length*POSTER_STEP-POSTER_GAP;
  const start=Math.max(0,Math.floor(view.left/POSTER_STEP)-3);
  const end=Math.min(items.length,Math.ceil((view.left+view.width)/POSTER_STEP)+3);
  const move=(direction:number)=>rail.current?.scrollBy({left:direction*Math.max(POSTER_STEP,view.width-POSTER_STEP),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  return <div className={styles.cover}>
    <div ref={rail} className={styles.posterRail} role="region" aria-label={`${title} 영화 미리보기`} tabIndex={0}
      onScroll={event=>setView({left:event.currentTarget.scrollLeft,width:event.currentTarget.clientWidth})}
      onKeyDown={event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();move(event.key==='ArrowRight'?1:-1);}}}>
      <div className={styles.posterTrack} style={{width:total}}>{items.slice(start,end).map((item,index)=><div className={styles.posterSlot} key={item.movie.id} style={{left:(start+index)*POSTER_STEP}}><LoadingPoster key={item.movie.poster} src={item.movie.poster} alt={item.movie.title} compact/></div>)}</div>
    </div>
    {total>view.width&&<div className={styles.railControls}><button type="button" aria-label={`${title} 이전 포스터`} disabled={view.left<=1} onClick={()=>move(-1)}><ChevronLeft size={16}/></button><button type="button" aria-label={`${title} 다음 포스터`} disabled={view.left+view.width>=total-1} onClick={()=>move(1)}><ChevronRight size={16}/></button></div>}
  </div>;
}

type FilmGridRow={id:string;items:FilmListItem[];start:number};
const gridRowKey=(row:FilmGridRow)=>row.id;
export function ListFilms({list,onOpen}:{list:FilmList;onOpen?:(movie:ArchiveMovie)=>void}) {
  const container=useRef<HTMLDivElement>(null);
  const [width,setWidth]=useState(360);
  useLayoutEffect(()=>{
    const node=container.current;if(!node)return;
    const measure=()=>setWidth(node.clientWidth);
    measure();const observer=new ResizeObserver(measure);observer.observe(node);
    return()=>observer.disconnect();
  },[]);
  const columns=Math.max(3,Math.min(8,Math.floor((width+12)/112)));
  const rows=useMemo(()=>{
    const result:FilmGridRow[]=[];
    for(let i=0;i<list.items.length;i+=columns)result.push({id:`${columns}:${list.items[i].movie.id}`,items:list.items.slice(i,i+columns),start:i});
    return result;
  },[list.items,columns]);
  const render=useCallback((row:FilmGridRow)=><div className={styles.filmGridRow} style={{gridTemplateColumns:`repeat(${columns},minmax(0,1fr))`}}>{row.items.map((item,index)=>{
    const content=<><div className={styles.filmPoster}><LoadingPoster key={item.movie.poster} src={item.movie.poster} alt=""/><span>{row.start+index+1}</span></div><h3 title={item.movie.title}>{item.movie.title}</h3><small>{item.movie.year??'개봉일 미정'}</small></>;
    return <article key={item.movie.id} className={styles.filmTile}>{onOpen?<button type="button" className={styles.filmTileButton} onClick={()=>onOpen(item.movie)}>{content}</button>:content}{item.note&&<p>{item.note}</p>}</article>;
  })}</div>,[columns,onOpen]);
  return <div ref={container} className={styles.filmGallery}><WindowedList key={columns} items={rows} itemKey={gridRowKey} estimate={Math.max(0,(width-12*(columns-1))/columns)*1.5+76} renderItem={render} label="리스트에 담긴 모든 영화"/></div>;
}
