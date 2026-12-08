((root,f)=>{const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.CircuitDraftStore=api;})(globalThis,()=>{
'use strict';
function create(getStorage,legacyKey,validate){
 const headKey=legacyKey+'-head-v2',prefix=headKey+':tab:';
 const check=x=>{try{return x&&typeof x.revision==='string'&&Number.isFinite(x.time)&&validate(x.doc)?x:null;}catch{return null;}};
 function read(){
  const storage=getStorage(), raw=storage.getItem(headKey);
  if(raw!==null){
   const entry=check(JSON.parse(raw));
   if(!entry)throw Error('The saved draft could not be read.');
   return entry;
  }
  const old=storage.getItem(legacyKey);
  if(old===null)return null;
  const doc=validate(JSON.parse(old));
  return {revision:'legacy',writer:'legacy',time:0,doc,active:doc.sheets[0].id,zoom:1};
 }
 function stage(entry){
  getStorage().setItem(prefix+entry.writer,JSON.stringify(entry));
 }
 function commit(entry,baseRevision){
  const previous=read();
  if((previous?.revision??null)!==baseRevision)return {state:'conflict',previous};
  const storage=getStorage();
  // The editor stages its own recovery copy before this shared record can change.
  storage.setItem(headKey,JSON.stringify(entry));
  return {state:'saved',revision:entry.revision};
 }
 function recoveries(){
  const storage=getStorage(),head=read(),list=[];
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);if(!key?.startsWith(prefix))continue;
   let entry=null;try{entry=check(JSON.parse(storage.getItem(key)));}catch{}
   if(entry&&entry.revision!==head?.revision&&JSON.stringify(entry.doc)!==JSON.stringify(head?.doc))list.push(entry);
  }
  return list.sort((a,b)=>b.time-a.time);
 }
 return {read,stage,commit,recoveries,headKey,prefix};
}
return {create};
});
