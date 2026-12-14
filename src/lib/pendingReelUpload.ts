import { createReelWithProgress } from '@/lib/api/reelApi';
export type ReelUploadPayload = Parameters<typeof createReelWithProgress>[0] & Record<string, unknown>;
export interface PendingReelUpload { payload: ReelUploadPayload; progress: number; status: 'uploading'|'published'|'failed'; error: string|null; errorCode: string|null; }
let current: PendingReelUpload|null=null; let abortFn: (()=>void)|null=null; const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(l=>l());
function update(p:Partial<PendingReelUpload>){ if(!current)return; current={...current,...p}; emit(); }
export const subscribePendingReelUpload=(l:()=>void)=>{listeners.add(l); return ()=>{listeners.delete(l);};};
export const getPendingReelUpload=()=>current;
export function startPendingReelUpload(payload:ReelUploadPayload){ if(current?.status==='uploading') return false; current={payload,progress:0,status:'uploading',error:null,errorCode:null}; emit(); send(); return true; }
function send(){ if(!current)return; const {promise,abort}=createReelWithProgress(current.payload,(pct)=>update({progress:pct})); abortFn=abort; promise.then((result:any)=>{ abortFn=null; if(result?.success){ update({progress:100,status:'published'}); window.dispatchEvent(new CustomEvent('frianzo:reel-published')); } else if(result?.error?.code!=='ABORTED') update({status:'failed',error:result?.error?.message||'Could not post your reel. Please try again.',errorCode:result?.error?.code??null}); }); }
export function retryPendingReelUpload(){ if(current?.status!=='failed')return; update({status:'uploading',progress:0,error:null,errorCode:null}); send(); }
export function discardPendingReelUpload(){ if(current?.status==='uploading') abortFn?.(); abortFn=null; current=null; emit(); }
