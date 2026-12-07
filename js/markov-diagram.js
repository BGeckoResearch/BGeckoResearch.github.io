/* State-transition view for the Markov Chain Workbench. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg', R=20, PAGE=6;
  const el=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!==undefined)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const sv=(parent,tag,attrs={},text)=>{
    const n=document.createElementNS(NS,tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    if(text!==undefined)n.textContent=text;
    parent.append(n);return n;
  };
  const weight=p=>String(Number(p.toPrecision(4)));
  const name=i=>'State '+(i+1);
  const label=([a,b,p])=>name(a)+' to '+name(b)+': '+p;
  function diagram(edges,points,width,height,hub,oval){
    const box=el('div',undefined,'mc-canvas');
    const svg=sv(box,'svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':(hub===null?'State-transition graph':name(hub)+' transition graph')+'. Exact probabilities are in the transition table.'});
    const defs=sv(svg,'defs');
    const marker=sv(defs,'marker',{id:'mc-arrow',markerWidth:8,markerHeight:8,refX:7,refY:4,orient:'auto',markerUnits:'userSpaceOnUse'});
    sv(marker,'path',{d:'M0 0L8 4L0 8Z',fill:'#48799b'});
    const weights=[];
    for(const e of edges){
      const [a,b,p]=e,[x,y]=points.get(a),[u,v]=points.get(b);
      let path,lx,ly;
      if(a===b){
        // Overview loops face away from the center. Focused loops face up.
        let dx=0,dy=-1;
        if(oval){
          const h=Math.hypot(x-width/2,y-height/2)||1;
          dx=(x-width/2)/h;dy=(y-height/2)/h;
        }
        const q=(d,s)=>[x+dx*d-dy*s,y+dy*d+dx*s];
        path='M'+q(14,-14)+' C'+q(55,-30)+' '+q(55,30)+' '+q(15,15);
        [lx,ly]=q(59,0);
      }else{
        const h=Math.hypot(u-x,v-y),dx=(u-x)/h,dy=(v-y)/h;
        const bend=oval && edges.some(([c,d])=>c===b&&d===a)?29:0;
        const cx=(u+x)/2-dy*bend,cy=(v+y)/2+dx*bend;
        const aLen=Math.hypot(cx-x,cy-y), bLen=Math.hypot(cx-u,cy-v);
        const sx=x+(cx-x)/aLen*(R+1),sy=y+(cy-y)/aLen*(R+1);
        const ex=u+(cx-u)/bLen*(R+4),ey=v+(cy-v)/bLen*(R+4);
        path='M'+sx+','+sy+' Q'+cx+','+cy+' '+ex+','+ey;
        lx=(sx+ex)/4+cx/2;ly=(sy+ey)/4+cy/2-(bend?0:7);
      }
      const line=sv(svg,'path',{d:path,class:'mc-edge','marker-end':'url(#mc-arrow)'});
      sv(line,'title',{},label(e));weights.push([lx,ly,p]);
    }
    for(const [x,y,p] of weights)sv(svg,'text',{x,y,'text-anchor':'middle','dominant-baseline':'central',class:'mc-weight'},weight(p));
    for(const [i,[x,y]] of points){
      const g=sv(svg,'g');
      sv(g,'title',{},name(i));
      sv(g,'circle',{cx:x,cy:y,r:R,fill:hub===i?'#d6f0ff':'#fff',stroke:'#17699c','stroke-width':hub===i?3:2});
      sv(g,'text',{x,y,'text-anchor':'middle','dominant-baseline':'central',class:'mc-state'},i+1);
    }
    return box;
  }
  window.GardenMarkovDiagram=P=>{
    const edges=P.flatMap((row,i)=>row.flatMap((p,j)=>p>0?[[i,j,p]]:[]));
    const n=P.length, overview=n<=6 && edges.length<=18;
    const fig=el('figure',undefined,'research-chart mc-diagram');
    fig.append(el('figcaption','State transition diagram'));
    fig.append(el('p','An arrow from i to j shows the one-step probability P(i, j). A loop means the chain can stay in the same state. Zero-probability transitions are omitted.'));
    const controls=el('div',undefined,'mc-controls'), state=el('select'), direction=el('select');
    const option=(parent,text,value)=>{const o=el('option',text);o.value=value;parent.append(o);};
    const field=(text,control)=>{const l=el('label',text);l.append(control);controls.append(l);return l;};
    if(overview)option(state,'All states','all');
    for(let i=0;i<n;i++)option(state,name(i),String(i));
    option(direction,'Outgoing','out');option(direction,'Incoming','in');
    field('Diagram focus',state);const mode=field('Transitions',direction);
    const status=el('p');status.setAttribute('aria-live','polite');
    const graphic=el('div'), pages=el('div',undefined,'mc-pages');
    const back=el('button','Previous'), next=el('button','Next'), pageText=el('span');
    back.type=next.type='button'; pages.append(back,pageText,next);
    const list=el('details'), tableBox=el('div',undefined,'research-table'), table=el('table');
    const head=el('thead'), row=el('tr'), body=el('tbody');
    for(const title of ['From','To','Probability']){const th=el('th',title);th.scope='col';row.append(th);}
    head.append(row);table.append(head,body);tableBox.append(table);list.append(el('summary','Exact transition probabilities'),tableBox);
    fig.append(controls,status,graphic,pages,list);
    let page=0;
    function render(){
      const all=state.value==='all', hub=all?null:Number(state.value), out=direction.value==='out';
      mode.hidden=all;
      const selected=all?edges:edges.filter(([i,j])=>out?i===hub:j===hub);
      const pagesCount=Math.max(1,Math.ceil(selected.length/PAGE));
      const shown=all?selected:selected.slice(page*PAGE,(page+1)*PAGE);
      const points=new Map();
      let w=450,h=330;
      if(all){
        const phase=n===2?0:-Math.PI/2;
        for(let i=0;i<n;i++){
          const a=phase+2*Math.PI*i/n;
          points.set(i,[w/2+147*Math.cos(a),h/2+95*Math.sin(a)]);
        }
      }else{
        w=420;
        const others=shown.map(e=>out?e[1]:e[0]).filter(i=>i!==hub);
        const loop=shown.some(([a,b])=>a===b);
        const dy=others.length>4?58:64;
        h=Math.max(loop?162:115,others.length*dy+24);
        points.set(hub,[others.length?78:w/2,loop?Math.max(77,h/2):h/2]);
        others.forEach((i,k)=>points.set(i,[w-49,(h-(others.length-1)*dy)/2+k*dy]));
      }
      graphic.replaceChildren();
      if(shown.length)graphic.append(diagram(shown,points,w,h,hub,all));
      status.textContent=all?n+' states · '+edges.length+' nonzero transitions. Select a state to inspect it.':
        (selected.length?'Showing '+(page*PAGE+1)+' to '+(page*PAGE+shown.length)+' of '+selected.length+' '+(out?'outgoing':'incoming')+' transitions for '+name(hub)+'.':'No incoming transitions to '+name(hub)+'.')+
        (overview?'':' Showing one state at a time to keep the diagram readable.');
      pages.hidden=all||pagesCount<2;
      back.disabled=page===0;next.disabled=page+1>=pagesCount;
      pageText.textContent='Page '+(page+1)+' of '+pagesCount;
      body.replaceChildren(...shown.map(([i,j,p])=>{
        const tr=el('tr');tr.append(el('td',name(i)),el('td',name(j)),el('td',String(p)));return tr;
      }));
      list.hidden=!shown.length;
    }
    for(const s of [state,direction])s.addEventListener('change',()=>{page=0;render();});
    back.addEventListener('click',()=>{page--;render();if(back.disabled)next.focus();});
    next.addEventListener('click',()=>{page++;render();if(next.disabled)back.focus();});
    render();return fig;
  };
})();
