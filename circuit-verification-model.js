((root)=>{
'use strict';
const VERSION='1.0.0',FILE_LIMIT=4*1024*1024, MAX_ROWS=8000;
const significant=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
function number(s,field){
 const raw=String(s??'').trim().replace(/^"([^"]*)"$/,'$1');
 if(!significant.test(raw)||!Number.isFinite(Number(raw)))throw Error(field+' must be a finite number.');
 return Number(raw);
}
function parseCSV(raw){
 if(typeof raw!=='string'||raw.length>FILE_LIMIT)throw Error('Trace must be under 4 MiB.');
 const rows=raw.replace(/^\uFEFF/,'').split(/\r?\n/).map((line,i)=>({line:line.trim(),i:i+1})).filter(x=>x.line);
 const split=x=>x.split(',').map(s=>s.trim().replace(/^"([^"]*)"$/,'$1'));
 const h=split(rows.shift()?.line||'');
 if(h.length!==2||new Set(h).size!==2||!h.includes('frequency_hz')||!h.includes('gain_db'))throw Error('Use two CSV columns named frequency_hz and gain_db.');
 if(rows.length<2||rows.length>MAX_ROWS)throw Error('Provide 2 to 8,000 measurement rows.');
 let previous=0;
 return rows.map(({line,i})=>{
  const f=split(line);
  if(f.length!==2)throw Error('Line '+i+' must contain two columns.');
  const hz=number(f[h.indexOf('frequency_hz')],'Frequency on line '+i);
  const db=number(f[h.indexOf('gain_db')],'Gain on line '+i);
  if(hz<.001||hz>1e10||hz<=previous)throw Error('Line '+i+': frequencies must increase strictly and lie between 0.001 Hz and 10 GHz.');
  if(Math.abs(db)>400)throw Error('Line '+i+': gain magnitude exceeds 400 dB. Confirm the units.');
  previous=hz;return [hz,db];
 });
}
function logValue(rows,f){
 if(!rows.length||f<rows[0][0]||f>rows.at(-1)[0])return null;
 let lo=0,hi=rows.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid][0]<f)lo=mid+1;else hi=mid;}
 if(rows[lo][0]===f)return rows[lo][1];
 if(!lo)return null;
 const [a,x]=rows[lo-1],[b,y]=rows[lo];
 return x+(y-x)*Math.log(f/a)/Math.log(b/a);
}
function verdict(db,limit,uncertainty=0){
 if(db===null)return {status:'Not covered',margin:null};
 if(uncertainty===null)return {status:'Uncertainty not supplied',margin:db-limit};
 const margin=db-limit;
 return {margin,status:margin-uncertainty>=0?'Pass':margin+uncertainty<0?'Fail':'Inconclusive'};
}
function compare(model,trace,f,limit,u){
 const observed=trace?logValue(trace,f):null,simulated=logValue(model,f);
 const residuals=trace?.map(([hz,db])=>{const p=logValue(model,hz);return p===null?null:[hz,db-p];}).filter(Boolean)||[];
 const [worst]=[...residuals].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
 const rmse=residuals.length?Math.sqrt(residuals.reduce((s,x)=>s+x[1]**2,0)/residuals.length):null;
 return {simulated,observed,model:verdict(simulated,limit),measurement:verdict(observed,limit,u),residuals,rmse,worst:worst??null};
}
function cases(pctR,pctC){
 const unsigned=(x,p)=>x*(1+p/100);
 return [[-1,-1],[-1,1],[1,-1],[1,1]].map(([a,b],i)=>({id:i+1,a,b,r:a*pctR,c:b*pctC,applyR:x=>unsigned(x,a*pctR),applyC:x=>unsigned(x,b*pctC)}));
}
function effects(rows){
 if(rows.length!==4||rows.some(x=>!Number.isFinite(x.db)))throw Error('Four complete cases are required.');
 const effect=f=>rows.reduce((s,r)=>s+f(r)*r.db,0)/2;
 return {r:effect(x=>x.a),c:effect(x=>x.b),interaction:effect(x=>x.a*x.b)};
}
const api={VERSION,FILE_LIMIT,number,parseCSV,logValue,verdict,compare,cases,effects};
if(typeof module==='object'&&module.exports)module.exports=api;else root.CircuitVerificationModel=api;
})(globalThis);
