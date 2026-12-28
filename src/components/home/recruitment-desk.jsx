'use client';
import {useEffect,useState,useRef} from 'react';
import Link from 'next/link';
import {getImageProps} from 'next/image';
import {ArrowRight,ArrowUpRight,BriefcaseBusiness,ChevronLeft,ChevronRight,Pause,Play,ShieldCheck,Search,MapPin,CalendarClock,Radio} from 'lucide-react';
import LiveRefresh from './live-refresh';
import {jobLocation,jobCompensation,jobBenefits,jobJoining} from '@/lib/job-presentation.mjs';

export default function RecruitmentDesk({site,slides,jobs,unavailable,preview=false,activeCount,revision}){
 const {home,banners,theme}=site,hero=home.hero,live=home.live,[current,setCurrent]=useState(0),[paused,setPaused]=useState(!banners.autoplay),[interacting,setInteracting]=useState(false);
 const scrollRef=useRef(null),[feedPaused,setFeedPaused]=useState(!live.autoplay),[feedHover,setFeedHover]=useState(false);
 const n=slides.length,index=current%Math.max(n,1),b=slides[index]||hero;
 const image=b.image||hero.image||'/images/enterprise-hero.webp';
 const imageMeta={alt:b.imageAlt||hero.imageAlt||'Education recruitment',sizes:'(max-width: 720px) 92vw, (max-width: 1100px) 46vw, 565px',width:1536,height:1024,loading:'eager',fetchPriority:index===0?'high':'auto'};
 const desktop=getImageProps({...imageMeta,src:image,unoptimized:image.startsWith('/api/')}).props;
 const mobile=b.mobileImage?getImageProps({...imageMeta,src:b.mobileImage,sizes:'92vw',unoptimized:b.mobileImage.startsWith('/api/')}).props:null;
 const listed=jobs.filter(j=>!live.urgentOnly||j.data.urgent).sort((a,b)=>Number(!!b.data.urgent)-Number(!!a.data.urgent)).slice(0,20);
 useEffect(()=>{if(n<2||paused||interacting||theme.motion==='off'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const id=setInterval(()=>setCurrent(x=>(x+1)%n),banners.intervalSeconds*1000);return()=>clearInterval(id);},[n,paused,interacting,theme.motion,banners.intervalSeconds]);
 function advance(direction=1){const el=scrollRef.current;if(!el)return;const bottom=el.scrollHeight-el.clientHeight;const step=el.firstElementChild?.getBoundingClientRect().height||100;const target=direction>0&&el.scrollTop>=bottom-4?0:direction<0&&el.scrollTop<=4?bottom:el.scrollTop+step*direction;el.scrollTo({top:Math.max(0,Math.min(bottom,target)),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 useEffect(()=>{if(listed.length<2||feedPaused||feedHover||theme.motion==='off'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=setInterval(()=>{const el=scrollRef.current;if(!el)return;const bottom=el.scrollHeight-el.clientHeight;if(bottom<=0)return;el.scrollTo({top:el.scrollTop>=bottom-4?0:Math.min(bottom,el.scrollTop+(el.firstElementChild?.getBoundingClientRect().height||100)),behavior:'smooth'});},live.intervalSeconds*1000);return()=>clearInterval(timer);},[listed.length,feedPaused,feedHover,theme.motion,live.intervalSeconds]);
 return <section className="ic8-hero" aria-label="Education recruitment">
 <div className="container ic8-hero-grid">
 <div className="ic8-hero-copy" onMouseEnter={()=>setInteracting(true)} onMouseLeave={()=>setInteracting(false)} onFocus={()=>setInteracting(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setInteracting(false)}}>
 <p className="ic8-kicker">{hero.eyebrow}</p>
 <h1>{b.title} <em>{b.accent}</em></h1>
 <p className="ic8-lead">{b.description}</p>
 <div className="ic8-hero-actions"><Link href={b.primary.href} className="btn ic8-primary">{b.primary.label}<ArrowUpRight size={19}/></Link><Link href={b.secondary.href} className="btn ic8-secondary">{b.secondary.label}<ArrowRight size={18}/></Link></div>
 <p className="ic8-confidential"><ShieldCheck size={20}/>{hero.note}</p>
 {n>1&&<div className="ic8-campaign-controls" aria-label="Recruitment messages"><button type="button" onClick={()=>setCurrent(x=>(x+n-1)%n)} aria-label="Previous message"><ChevronLeft size={20}/></button><span>{index+1} / {n}</span><button type="button" onClick={()=>setCurrent(x=>(x+1)%n)} aria-label="Next message"><ChevronRight size={20}/></button>{banners.autoplay&&<button type="button" onClick={()=>setPaused(x=>!x)} aria-label={paused?'Play messages':'Pause messages'}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}</div>}
 </div>
 <div className="ic-refresh-hero-visual">
 <picture>{mobile&&<source media="(max-width: 720px)" srcSet={mobile.srcSet||mobile.src} sizes={mobile.sizes}/>}
 {/* Next getImageProps provides the optimized srcset while picture handles art direction. */}
 <img {...desktop} alt={imageMeta.alt} className={'ic-refresh-hero-photo '+(b.imageFit==='contain'?'fit-contain':'fit-cover')}/></picture>
 {hero.caption&&<Link className="ic-refresh-photo-link" href={hero.captionHref}><span>{hero.caption}</span><ArrowUpRight size={21}/></Link>}
 </div>
 </div>
 {hero.search&&<div className="container ic8-search-wrap"><form action="/jobs" role="search" aria-label="Search teaching opportunities" className="ic8-search"><label><Search size={23}/><span>{hero.keywordLabel}<input name="q" placeholder={hero.keywordPlaceholder}/></span></label><label><MapPin size={23}/><span>{hero.locationLabel}<input name="location" placeholder={hero.locationPlaceholder}/></span></label><button className="btn ic8-primary">{hero.searchLabel}<ArrowRight size={18}/></button></form></div>}
 <aside className="container ic8-recruitment-desk" aria-label="Recruitment desk"><section className="ic9-consult-card" aria-label="Consultation">
 <div className="ic8-desk-intro"><div className="ic8-desk-icon"><CalendarClock size={25}/></div><div><h2>{hero.deskTitle}</h2><p>{hero.deskDescription}</p></div></div>
 <div className="ic8-desk-actions"><Link href={hero.deskPrimary.href} className="btn ic8-desk-primary">{hero.deskPrimary.label}<ArrowUpRight size={16}/></Link><Link href={hero.deskSecondary.href}>{hero.deskSecondary.label}<ArrowRight size={16}/></Link></div></section>
 {home.sections.some(s=>s.key==='live'&&s.enabled)&&<section className="ic8-desk-jobs" aria-label="Live jobs">
 <div className="ic8-desk-top"><h3><Radio size={18}/>{live.title}{listed.length>0&&<span className="ic-live-pulse" aria-hidden="true"/>}</h3><Link href={live.link.href}>{live.link.label}<ArrowUpRight size={15}/></Link></div>
 {!preview&&<LiveRefresh intervalSeconds={live.refreshSeconds} initialRevision={revision}/>}<div className="ic13-feed-summary"><span>{unavailable?'Vacancy feed unavailable':live.urgentOnly?listed.length+' urgent roles shown':(activeCount??jobs.length)+' active roles'}</span><span>{live.publicBrowseLabel}</span></div>
 {listed.length?<div ref={scrollRef} onMouseEnter={()=>setFeedHover(true)} onMouseLeave={()=>setFeedHover(false)} onFocus={()=>setFeedHover(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFeedHover(false)}} className="ic8-live-list" tabIndex={0} aria-label="Scrollable published job opportunities">{listed.map(j=><Link href={'/jobs/'+j.id} className="ic8-desk-job" key={j.id}><div><strong>{j.title}</strong>{j.data.urgent&&<span className="ic8-job-urgent">Urgent</span>}</div><span>{jobLocation(j.data)} · {j.data.subject}</span>{j.data.noticeText&&j.data.noticeText!==j.title&&<span className="ic9-notice">{j.data.noticeText}</span>}<span>{jobCompensation(j.data)}</span><small>{jobBenefits(j.data)}{jobJoining(j.data)&&" · Joining: "+jobJoining(j.data)}</small></Link>)}</div>:<div className="ic8-desk-empty"><BriefcaseBusiness size={23}/><p>{unavailable?'Listings are temporarily unavailable.':live.emptyText}</p><Link href="/jobs" className="text-link">{live.link.label} →</Link></div>}{listed.length>1&&<div className="ic13-feed-controls"><button className="ic13-refresh" type="button" onClick={()=>advance(-1)} aria-label="Previous vacancy"><ChevronLeft size={16}/></button><button className="ic13-refresh" type="button" onClick={()=>setFeedPaused(p=>!p)} aria-label={feedPaused?'Play vacancy scroll':'Pause vacancy scroll'}>{feedPaused?<Play size={15}/>:<Pause size={15}/>}</button><button className="ic13-refresh" type="button" onClick={()=>advance(1)} aria-label="Next vacancy"><ChevronRight size={16}/></button></div>}</section>}
 </aside>
 </section>;
}
