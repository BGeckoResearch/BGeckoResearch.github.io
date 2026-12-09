'use strict';
importScripts('garden-v1.3.0-circuit-studio.js','garden-v1.3.0-circuit-preview-model.js','garden-v1.3.0-circuit-lab-model.js','garden-v1.3.0-circuit-bench-transient.js');
self.onmessage=({data})=>{
 try{
  const c=self.CircuitStudio,d=self.CircuitPreview,l=self.CircuitLabModel;
  const result=data.kind==='ac'?l.ac(c,d,data.project,data.options):transientWithAudit(data.spec);
  self.postMessage({result});
 }catch(error){self.postMessage({error:error.message});}
};
function transientWithAudit(spec){
 const solve=self.CircuitBenchTransient, fine=solve(spec);
 const even=spec.steps%2===0;
 if(spec.steps<400||!even)return {rows:fine,check:null};
 if(spec.shape==='sine'&&spec.frequency*spec.duration/(spec.steps/2)>1/32)return {rows:fine,check:null};
 const coarse=solve({...spec,steps:spec.steps/2});
 const diff=Array(spec.channels.length).fill(0),peak=Array(spec.channels.length).fill(0);
 for(let i=0;i<coarse.length;i++){
  for(let j=0;j<diff.length;j++){
   const a=coarse[i][j+1],b=fine[2*i+1][j+1];
   diff[j]=Math.max(diff[j],Math.abs(a-b));peak[j]=Math.max(peak[j],Math.abs(b));
  }
 }
 return {rows:fine,check:{ratios:diff.map((d,i)=>d/Math.max(1e-9,peak[i])),diff}};
}
