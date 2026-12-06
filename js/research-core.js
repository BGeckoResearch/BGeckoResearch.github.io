/* BGecko Garden research workbenches: numerical routines with no DOM dependencies. */
(() => {
  'use strict';
  const sum = x => x.reduce((a, b) => a + b, 0);
  const mean = x => sum(x) / x.length;
  const tv = (a,b) => 0.5*sum(a.map((x,i) => Math.abs(x-b[i])));
  function numeric(s) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim()) || !Number.isFinite(Number(s))) throw Error('Use finite decimal numbers without empty entries.');
    return Number(s);
  }
  function vec(s) {
    const t=s.trim();
    if (!t) throw Error('Enter at least one row.');
    return (t.includes(',') ? t.split(',') : t.split(/\s+/)).map(numeric);
  }
  function probability(x) {
    const z = sum(x);
    if (x.some(v => v < 0 || v > 1) || Math.abs(z-1)>1e-8) throw Error('Every probability row must sum to 1, with entries between 0 and 1.');
    return x.map(p => p/z);
  }
  const step = (p, P) => P[0].map((_,j) => sum(p.map((x,i) => x*P[i][j])));
  const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
  function solve(A,b) {
    const m=A.map((r,i)=>[...r,b[i]]), n=b.length;
    for(let c=0;c<n;c++){
      let pivot=c;
      for(let i=c+1;i<n;i++) if(Math.abs(m[i][c])>Math.abs(m[pivot][c])) pivot=i;
      if(Math.abs(m[pivot][c])<1e-14) throw Error('Stationary solve is numerically ill-conditioned at this precision.');
      [m[c],m[pivot]]=[m[pivot],m[c]];
      const div=m[c][c]; for(let j=c;j<=n;j++) m[c][j]/=div;
      for(let i=0;i<n;i++) if(i!==c){
        const w=m[i][c]; for(let j=c;j<=n;j++) m[i][j]-=w*m[c][j];
      }
    }
    return m.map(r=>r[n]);
  }
  function analyzeMarkov(matrix, initial, steps) {
    if(matrix.length>8000 || initial.length>1000) throw Error('Input is too long.');
    const lines=matrix.trim().split(/\n|;/).filter(x=>x.trim()), n=lines.length;
    if(n<2||n>15) throw Error('Enter a square matrix with 2 to 15 states.');
    const P=lines.map(vec);
    if(P.some(r=>r.length!==n)) throw Error('The transition matrix must be square.');
    P.forEach((r,i)=>{P[i]=probability(r);});
    const p0=initial.trim()?probability(vec(initial)):P.map((_,i)=>i===0?1:0);
    if(p0.length!==n) throw Error('The starting distribution needs one entry per state.');
    if(!Number.isInteger(steps)||steps<1||steps>250) throw Error('Use 1 to 250 steps.');
    const edge=P.map(r=>r.flatMap((x,j)=>x>0?[j]:[]));
    const reached=edge.map((_,start)=>{
      const visited=new Set([start]), work=[start];
      for(let k=0;k<work.length;k++) for(const j of edge[work[k]]) if(!visited.has(j)){visited.add(j);work.push(j);}
      return visited;
    });
    const classes=[], assigned=new Set();
    for(let i=0;i<n;i++) if(!assigned.has(i)){
      const members=[...reached[i]].filter(j=>reached[j].has(i)).sort((a,b)=>a-b);
      members.forEach(j=>assigned.add(j));
      const set=new Set(members), closed=members.every(j=>edge[j].every(k=>set.has(k)));
      const depth=new Map([[i,0]]), queue=[i];
      for(let k=0;k<queue.length;k++) for(const v of edge[queue[k]]) if(set.has(v)&&!depth.has(v)){depth.set(v,depth.get(queue[k])+1);queue.push(v);}
      let period=0;
      for(const u of members) for(const v of edge[u]) if(set.has(v)) period=gcd(period,depth.get(u)+1-depth.get(v));
      let pi=null, residual=null;
      if(closed){
        const m=members.length;
        const A=members.map((u,k)=>members.map((v,l)=>k===m-1?1:P[v][u]-(k===l?1:0)));
        const raw=solve(A,members.map((_,k)=>k===m-1?1:0));
        if(raw.some(v=>v< -1e-8)) throw Error('Stationary solve was unstable.');
        const nn=raw.map(v=>Math.max(0,v)); const z=sum(nn);
        pi=Array(n).fill(0); members.forEach((v,k)=>pi[v]=nn[k]/z);
        residual=tv(pi,step(pi,P));
        if(residual>1e-8) throw Error('Stationary residual exceeds numerical tolerance.');
      }
      classes.push({members,closed,period,pi,residual});
    }
    const closed=classes.filter(c=>c.closed);
    const pi=closed.length===1?closed[0].pi:null;
    let detailed=null;
    if(pi && classes.length===1) detailed=Math.max(...P.flatMap((r,i)=>r.map((p,j)=>Math.abs(pi[i]*p-pi[j]*P[j][i]))));
    let dist=p0, power=P.map((_,i)=>P.map((_,j)=>i===j?1:0));
    const rows=[];
    for(let t=0;t<=steps;t++){
      rows.push({t,dist, tv:pi?tv(dist,pi):null, worst:pi?Math.max(...power.map(r=>tv(r,pi))):null});
      if(t<steps){dist=step(dist,P);if(pi) power=power.map(r=>step(r,P));}
    }
    return {classes,closed,pi,rows,detailed,mixing:pi?rows.find(r=>r.worst<=.25)?.t??null:null};
  }

  function calibration(data, bins, seed) {
    if(data.length>550000) throw Error('Input is too long.');
    if(!Number.isInteger(bins)||bins<2||bins>25) throw Error('Use 2 to 25 bins.');
    if(!Number.isInteger(seed)||seed<0||seed>4294967295) throw Error('Seed must be a 32-bit unsigned integer.');
    let rows=data.trim().split(/\r?\n/).filter(x=>x.trim());
    if(/^prob_a\s*,\s*label(?:\s*,\s*prob_b)?\s*$/i.test(rows[0]?.trim()??'')) rows=rows.slice(1);
    if(rows.length<2||rows.length>10000) throw Error('Provide 2 to 10,000 rows.');
    const pairs=rows.map((r,i)=>{
      let v;
      try{v=vec(r);}catch{throw Error('Invalid number in data row '+(i+1)+'.');}
      if(![2,3].includes(v.length)||![0,1].includes(v[1])||v.some(x=>x<0||x>1)) throw Error('Row '+(i+1)+' must use probabilities in [0, 1] and a 0 or 1 label.');
      return v;
    });
    const paired=pairs[0].length===3;
    if(pairs.some(r=>r.length!==(paired?3:2))) throw Error('Use the same number of columns on every row.');
    function assess(column){
      const items=Array.from({length:bins},(_,i)=>({lo:i/bins,hi:(i+1)/bins,n:0,p:0,y:0}));
      const brier=[], losses=[];
      for(const r of pairs){
        const p=r[column], y=r[1], b=items[Math.min(bins-1,Math.floor(p*bins))];
        b.n++;b.p+=p;b.y+=y;
        brier.push((p-y)**2);
        losses.push(y?-Math.log(p):-Math.log1p(-p));
      }
      const valid=items.filter(b=>b.n).map(b=>({...b,p:b.p/b.n,y:b.y/b.n}));
      return {valid, brier:mean(brier), losses:mean(losses), ece:sum(valid.map(b=>b.n*Math.abs(b.p-b.y)))/pairs.length, individual:brier};
    }
    const A=assess(0), B=paired?assess(2):null;
    let delta=null, ci=null;
    if(B){
      const diff=B.individual.map((x,i)=>x-A.individual[i]);
      delta=mean(diff);
      let state=seed>>>0;
      const boot=Array.from({length:500},()=>{
        let acc=0; for(let i=0;i<diff.length;i++){
          state=(Math.imul(1664525,state)+1013904223)>>>0;
          acc+=diff[Math.floor((state/4294967296)*diff.length)];
        } return acc/diff.length;
      }).sort((a,b)=>a-b);
      ci=[boot[12],boot[487]];
    }
    return {n:pairs.length,A,B,delta,ci};
  }

  function lif(o) {
    const {rest,reset,thr,tau,res,current,ref,duration}=o;
    if(Object.values(o).some(x=>!Number.isFinite(x))) throw Error('All parameters must be finite.');
    if([rest,reset,thr].some(x=>x< -150||x>100)||thr<=Math.max(rest,reset)) throw Error('Voltages must be in −150 to 100 mV, with threshold above rest and reset.');
    if(tau<.1||tau>1000||res<1||res>2000||Math.abs(current)>10||ref<0||ref>500||duration<1||duration>2000) throw Error('Use the stated parameter ranges.');
    const vInf=rest+res*current, rheobase=(thr-rest)/res;
    const crossing=(from,drive)=>drive<=thr?Infinity:tau*Math.log1p((thr-from)/(drive-thr));
    const first=crossing(rest,vInf), period=ref+crossing(reset,vInf);
    const count=first>duration?0:1+Math.floor((duration-first)/period+1e-10);
    if(count>5000) throw Error('Over 5,000 spikes in this window. Reduce current or duration, or increase the refractory time.');
    const spikes=Array.from({length:count},(_,i)=>first+i*period).filter(t=>t<=duration+1e-9);
    const relax=(from,t)=>vInf+(from-vInf)*Math.exp(-t/tau);
    const trace=[];
    let j=0;
    for(let i=0;i<=500;i++){
      const t=duration*i/500;
      while(j<spikes.length&&spikes[j]<=t){
        trace.push({t:spikes[j],v:thr,event:'spike'},{t:spikes[j],v:reset,event:'reset'});
        j++;
      }
      const v=j?relax(reset,Math.max(0,t-spikes[j-1]-ref)):relax(rest,t);
      trace.push({t,v,event:'sample'});
    }
    const sweep=Array.from({length:13},(_,i)=>{
      const input=rheobase*i/6;
      return {input, rate:1000/(ref+crossing(reset,rest+res*input))};
    });
    return {vInf,rheobase,first,rate:1000/period,spikes,trace,sweep};
  }
  const api={analyzeMarkov,calibration,lif};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else window.GardenResearch=api;
})();
