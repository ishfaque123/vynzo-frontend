'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { discardPendingReelUpload, getPendingReelUpload, retryPendingReelUpload, subscribePendingReelUpload } from '@/lib/pendingReelUpload';
import LimitCompleteCard from '@/components/LimitCompleteCard';
export default function ReelUploadBar(){
 const upload=useSyncExternalStore(subscribePendingReelUpload,getPendingReelUpload,()=>null);
 useEffect(()=>{ if(upload?.status!=='published')return; const t=setTimeout(discardPendingReelUpload,4000); return ()=>clearTimeout(t); },[upload?.status]);
 if(!upload)return null;
 return <div className="pointer-events-none fixed inset-x-0 top-0 z-50 px-4 pt-[calc(env(safe-area-inset-top,0px)+12px)]"><div className="pointer-events-auto relative mx-auto flex max-w-xl items-center gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xl">
 {upload.status==='uploading'&&<><div className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700"/><p className="min-w-0 flex-1 text-sm font-medium text-slate-700">{upload.progress>=100?'Processing your reel...':`Uploading reel - ${upload.progress}%`}</p><span className="text-sm font-semibold text-blue-600">{upload.progress}%</span><button onClick={discardPendingReelUpload} className="rounded-full border px-3 py-1.5 text-sm">Cancel</button></>}
 {upload.status==='published'&&<p className="flex-1 text-sm font-medium text-slate-700">Your reel has been published</p>}
 {upload.status==='failed'&&<>{upload.errorCode==='DAILY_LIMIT_REACHED'?<LimitCompleteCard kind="reel" bare/>:<p className="min-w-0 flex-1 text-sm font-medium text-red-600">{upload.error}</p>}{upload.errorCode!=='DAILY_LIMIT_REACHED'&&<button onClick={retryPendingReelUpload} className="rounded-full bg-slate-900 px-4 py-1.5 text-sm text-white">Retry</button>}<button onClick={discardPendingReelUpload} className="rounded-full border px-3 py-1.5 text-sm">Discard</button></>}
 {upload.status==='uploading'&&<span className="absolute inset-x-0 bottom-0 h-1 bg-blue-600 transition-all" style={{width:`${upload.progress}%`}}/>}
 </div></div>;
}
