/* Small deterministic C(S¹)-valued readout experiment. No dependencies. */
((root) => {
  'use strict';
  const RAD=Math.PI/180;
  const xs=i=>-1+i/24;
  const phi=x=>[1,x,Math.tanh(2*x),Math.tanh(3*x-1.3),Math.tanh(3*x+1.3)];
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const wave=(z,k)=>[1,...Array.from({length:k},(_,i)=>[Math.SQRT2*Math.cos((i+1)*z),Math.SQRT2*Math.sin((i+1)*z)]).flat()];
  const feat=(x,z,k)=>phi(x).flatMap(xi=>wave(z,k).map(w=>w*xi));
  // Ground truth is explicit, analytic and identical for both estimators.
  function truth(x,z,family){
    const a=phi(x);
    const coeff=[.05+.22*Math.cos(z), .8+.44*Math.sin(z), .16-.48*Math.cos(z), .55*Math.sin(2*z+.3),-.18*Math.cos(2*z)];
    if(family==='rapid'){coeff[1]+=.55*Math.sin(4*z+.2); coeff[3]+=.52*Math.cos(5*z-.55);}
    if(family==='local'){
      const bump=Math.exp(13*(Math.cos(z-Math.PI*.84)-1));
      coeff[3]+=1.38*bump; coeff[1]-=.40*bump;
    }
    return dot(a,coeff);
  }
  function prng(seed){
    let x=seed>>>0;
    return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return (x+.5)/4294967296;};
  }
  function validated(o){
    for(const [name,lo,hi] of [['tasks',12,60],['samples',2,30],['modes',1,6],['seed',0,4294967295],['gap',30,170]]){
      if(!Number.isInteger(o[name])||o[name]<lo||o[name]>hi) throw Error(name+' must be an integer from '+lo+' to '+hi+'.');
    }
    for(const [name,lo,hi] of [['lambda',0,.5],['noise',0,.75]]){
      if(!Number.isFinite(o[name])||o[name]<lo||o[name]>hi) throw Error(name+' must be between '+lo+' and '+hi+'.');
    }
    if(!['smooth','rapid','local'].includes(o.family)) throw Error('Unknown synthetic family.');
  }
  function solveCholesky(A,b){
    const n=b.length,L=Array.from({length:n},()=>new Float64Array(n));
    for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
      let s=A[i][j];for(let k=0;k<j;k++)s-=L[i][k]*L[j][k];
      if(i===j){if(s<=0)throw Error('The fit was numerically unstable.');L[i][j]=Math.sqrt(s);}
      else L[i][j]=s/L[j][j];
    }
    const y=new Float64Array(n), x=new Float64Array(n);
    for(let i=0;i<n;i++){let v=b[i];for(let j=0;j<i;j++)v-=L[i][j]*y[j];y[i]=v/L[i][i];}
    for(let i=n-1;i>=0;i--){let v=y[i];for(let j=i+1;j<n;j++)v-=L[j][i]*x[j];x[i]=v/L[i][i];}
    return x;
  }
  function run(o){
    validated(o);
    const q=2*o.modes+1, d=5*q, baseRidge=.0005;
    const left=180-o.gap/2,right=180+o.gap/2;
    const held=deg=>deg>=left&&deg<=right;
    const rand=prng(o.seed), training=[], seenAngles=[];
    for(let i=0;i<o.tasks;i++){
      const degree=360*(i+.5)/o.tasks;
      if(held(degree))continue;
      seenAngles.push(degree);
      for(let n=0;n<o.samples;n++){
        const x=2*rand()-1, epsilon=Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
        training.push({degree,x,y:truth(x,degree*RAD,o.family)+o.noise*epsilon});
      }
    }
    const gram=Array.from({length:d},()=>new Float64Array(d)), b=new Float64Array(d);
    const scale=1/training.length;
    for(const r of training){
      const f=feat(r.x,r.degree*RAD,o.modes);
      for(let i=0;i<d;i++){
        b[i]+=scale*f[i]*r.y;
        for(let j=0;j<=i;j++)gram[i][j]+=scale*f[i]*f[j];
      }
    }
    for(let i=0;i<d;i++)for(let j=0;j<i;j++)gram[j][i]=gram[i][j];
    const fit=lambda=>{
      const A=gram.map(row=>row.slice());
      for(let i=0;i<d;i++){const k=Math.ceil((i%q)/2);A[i][i]+=baseRidge+lambda*k*k;}
      return solveCholesky(A,b);
    };
    const baseline=fit(0), regular=fit(o.lambda);
    const predict=(x,degree)=>{
      const f=feat(x,degree*RAD,o.modes);
      return {truth:truth(x,degree*RAD,o.family),baseline:dot(f,baseline),regular:dot(f,regular)};
    };
    const errorsAt=degree=>{
      let base=0,reg=0;
      for(let i=0;i<=48;i++){const p=predict(xs(i),degree);base+=(p.baseline-p.truth)**2;reg+=(p.regular-p.truth)**2;}
      return {degree,holdout:held(degree),baseMSE:base/49,regMSE:reg/49,baseline:Math.sqrt(base/49),regular:Math.sqrt(reg/49)};
    };
    const evalRows=Array.from({length:180},(_,i)=>errorsAt((i+.5)*2));
    const plotted=Array.from({length:181},(_,i)=>errorsAt(i*2));
    const aggregate=rows=>({count:rows.length,baseline:Math.sqrt(rows.reduce((s,r)=>s+r.baseMSE,0)/rows.length),regular:Math.sqrt(rows.reduce((s,r)=>s+r.regMSE,0)/rows.length)});
    return {o,d,baseRidge,weights:{baseline:Array.from(baseline),regular:Array.from(regular)},left,right,seenAngles,training,evalRows,plotted,holdout:aggregate(evalRows.filter(r=>r.holdout)),outside:aggregate(evalRows.filter(r=>!r.holdout)),predict,errorsAt,
      trace:degree=>Array.from({length:81},(_,i)=>{const x=-1+i/40;return {x,...predict(x,degree)};}),
      coefficients:degree=>{const angle=wave(degree*RAD,o.modes);return Array.from({length:5},(_,i)=>[dot(angle,baseline.slice(i*q,(i+1)*q)),dot(angle,regular.slice(i*q,(i+1)*q))]);}
    };
  }
  const api={run,truth};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TaskBench=api;
})(globalThis);
