'use client';
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ActionKey, CategoryScope, Scenario, StoryLayout, Zone } from './domain';
import { getMaterial } from './data';

interface StudioContextValue {
 zone:Zone; stage:string; presenting:boolean; setZone:(v:Zone)=>void; setStage:(v:string)=>void; setPresenting:(v:boolean)=>void;
 category: CategoryScope; plant: string; search: string; action: ActionKey | 'all'; mode: Scenario; layout: StoryLayout;
 appliedIds: readonly string[] | null; reviewIds: readonly string[]; pending: boolean; invalidSettings: boolean;
 setCategory: (v:CategoryScope)=>void; setPlant:(v:string)=>void; setSearch:(v:string)=>void; setAction:(v:ActionKey|'all')=>void;
 setMode:(v:Scenario)=>void; setLayout:(v:StoryLayout)=>void; applyMaterial:(id:string)=>void; toggleReview:(id:string)=>void; clearReview:()=>void;
 setOpportunityFilter:(category:CategoryScope,action:ActionKey|'all',stage?:string)=>void;
 href:(pathname:string, changes?:Record<string,string|null>)=>string;
}
const Context=createContext<StudioContextValue|null>(null);
const categories=['all','raw','packaging','spares','finished'];
const modes=['normal','risk','action']; const actions=['all','buy-less','move','recover'];
function ids(value:string|null,zone:Zone='EU'):string[]{return [...new Set((value??'').split(',').filter(v=>Boolean(getMaterial(v,zone))))].slice(0,30);}
export function StudioProvider({children}:{children:ReactNode}) {
 const params=useSearchParams(),path=usePathname(),router=useRouter();
 const saved=useRef<Partial<Record<Zone,Record<string,string|null>>>>({});
 const zone:Zone=params.get('zone')==='SA'?'SA':'EU';
 const stage=(params.get('stage')??'all').slice(0,60),presenting=params.get('present')==='1';
 const category=(categories.includes(params.get('category')??'all')?params.get('category')??'all':'all') as CategoryScope;
 const mode=(modes.includes(params.get('scenario')??'risk')?params.get('scenario')??'risk':'risk') as Scenario;
 const layout:StoryLayout='network';
 useEffect(()=>{if(params.get('view')!=='network'){const next=new URLSearchParams(window.location.search);next.set('view','network');window.history.replaceState(null,'',`${window.location.pathname}?${next.toString()}${window.location.hash}`);}},[params,path]);
 const action=(actions.includes(params.get('action')??'all')?params.get('action')??'all':'all') as ActionKey|'all';
 const plant=(params.get('plant')??'all').slice(0,80),search=(params.get('q')??'').slice(0,120);
 const appliedIds=params.has('applied')?ids(params.get('applied'),zone):null,reviewIds=ids(params.get('review'),zone);
 const invalidSettings=!categories.includes(params.get('category')??'all')||!modes.includes(params.get('scenario')??'risk')||!actions.includes(params.get('action')??'all')||(params.has('zone')&&!['EU','SA'].includes(params.get('zone')??''));
 function buildHref(pathname:string,input:URLSearchParams,changes:Record<string,string|null>={}) {
   const next=new URLSearchParams();
   for(const key of ['category','plant','q','action','scenario','view','applied','review','zone','stage','present','outcome','id']) {const v=input.get(key);if(v!==null)next.set(key,v);}
   next.set('zone',input.get('zone')==='SA'?'SA':'EU');
   next.set('category',categories.includes(input.get('category')??'all')?input.get('category')??'all':'all');
   next.set('scenario',modes.includes(input.get('scenario')??'risk')?input.get('scenario')??'risk':'risk');
   next.set('view','network');
   next.set('action',actions.includes(input.get('action')??'all')?input.get('action')??'all':'all');
   for(const [key,value] of Object.entries(changes)){if(value===null)next.delete(key);else next.set(key,value);}
   next.set('view','network');
   const targetZone:Zone=next.get('zone')==='SA'?'SA':'EU';
   if(next.has('applied'))next.set('applied',ids(next.get('applied'),targetZone).join(','));
   if(next.has('review'))next.set('review',ids(next.get('review'),targetZone).join(','));
   if(next.get('category')==='finished'&&next.get('action')==='buy-less')next.set('action','all');
   return `${pathname}${next.size?'?'+next.toString():''}`;
 }
 function href(pathname:string,changes:Record<string,string|null>={}){return buildHref(pathname,new URLSearchParams(params.toString()),changes);}
 function change(values:Record<string,string|null>|((latest:URLSearchParams)=>Record<string,string|null>)){
   const latest=new URLSearchParams(window.location.search);const updates=typeof values==='function'?values(latest):values;
   window.history.pushState(null,'',buildHref(path,latest,updates));
 }
 function setZone(nextZone:Zone){
   const keys=['category','plant','q','action','stage','scenario','applied','review','outcome','id'];
   const latest=new URLSearchParams(window.location.search);saved.current[zone]=Object.fromEntries(keys.map(k=>[k,latest.get(k)]));
   const restored=saved.current[nextZone]??{category:'all',scenario:'risk',action:'all'};
   const updates:Record<string,string|null>=Object.fromEntries(keys.map(k=>[k,restored[k]??null]));updates.zone=nextZone;
   const nextPath=path.startsWith('/materials/')?'/materials':path;
   const target=buildHref(nextPath,latest,updates);if(nextPath!==path)router.push(target);else window.history.pushState(null,'',target);
 }
 const value:StudioContextValue={zone,stage,presenting,setZone,setStage:v=>change({stage:v==='all'?null:v}),setPresenting:v=>change({present:v?'1':null}),category,plant,search,action,mode,layout,appliedIds,reviewIds,pending:false,invalidSettings,href,
 setCategory:v=>change({category:v,action:'all',stage:null}),setPlant:v=>change({plant:v}),setSearch:v=>change({q:v||null}),setAction:v=>change({action:v}),
 setOpportunityFilter:(nextCategory,nextAction,nextStage)=>change(latest=>{
   const selectedStage=nextStage??latest.get('stage')??'all';
   const validStages=nextCategory==='finished'?['Made','In stock','Sent','Delivered']:['Request made','Request approved','Order placed','Stock received','Invoice received','Paid','Stock already here'];
   return{category:nextCategory,action:nextAction,stage:validStages.includes(selectedStage)?selectedStage:null};
 }),
 setMode:v=>change({scenario:v,applied:null}),setLayout:()=>change({view:'network'}),
 applyMaterial:id=>{if(getMaterial(id,zone))change(latest=>({scenario:'action',applied:[...new Set([...ids(latest.get('applied'),zone),id])].join(',')}));},
 toggleReview:id=>{if(getMaterial(id,zone))change(latest=>{const current=ids(latest.get('review'),zone);return {review:current.includes(id)?current.filter(v=>v!==id).join(','):[...current,id].join(',')};});},
 clearReview:()=>change({review:null}),};
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStudio():StudioContextValue {const c=useContext(Context);if(!c)throw new Error('StudioProvider required');return c;}
