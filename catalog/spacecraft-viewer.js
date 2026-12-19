/* Interpretive 3D spacecraft silhouettes, deliberately not engineering drawings. */
(() => {
 'use strict';
 const L='https://science.nasa.gov/mission/landsat-9/';
 const LC='https://assets.science.nasa.gov/content/dam/science/missions/landsat/2019/02/Case_Studies_Book2018_Landsat_Final_12x9web.pdf#page=4';
 const H='https://science.nasa.gov/asset/hubble/hubbles-instruments-including-control-and-support-systems-cutaway/';
 const G='https://ospo.noaa.gov/resources/documents/PDFs/Beginners_Guide_to_GOES-R_Series_Data.pdf#page=6';
 const I='https://www.nasa.gov/international-space-station/international-space-station-assembly-elements/';
 const T='https://www.nasa.gov/international-space-station/integrated-truss-structure/';
 const C='https://chandra.harvard.edu/about/specs.html';
 const CD='https://chandra.harvard.edu/graphics/resources/ppt/illustrations/illustration_4.pdf#page=1';
 const part=(id,label,location,description,source)=>({id,label,location,description,source});
 const edge=(from,to,label)=>({from,to,label});
 const models={
  iss:{name:'International Space Station',source:I,sourceLabel:'NASA · station assembly and systems',parts:[
   part('truss','Integrated truss','Span across the station','The truss provides attachment points for arrays, radiators, and external payloads.',T),
   part('solar','Solar arrays','Paired wings along the truss','Solar cells generate electrical power. This silhouette groups arrays and does not show every upgrade or deployment state.',I),
   part('labs','Pressurized modules','Cluster at the center of the truss','Crew live and carry out experiments inside the pressurized volumes. The model groups modules rather than identifying individual docking ports.',I),
   part('radiators','Heat rejection radiators','Grouped near either side of the central truss','The thermal control system carries excess heat to radiator panels, which reject it to space.',T)
  ],connections:[edge('solar','labs','Electric power'),edge('labs','radiators','Heat removal'),edge('truss','solar','Structural support'),edge('truss','radiators','Structural support')]},
  chandra:{name:'Chandra X-ray Observatory',source:CD,sourceLabel:'Chandra X-ray Center · spacecraft diagram',parts:[
   part('mirrors','High Resolution Mirror Assembly','Near the telescope entrance','Four nested pairs of grazing-incidence mirrors focus incoming X-rays.',C),
   part('bench','Optical bench','Long tube between the mirror assembly and instruments','The bench maintains separation and alignment between the mirrors and focal-plane instruments.',CD),
   part('detectors','ACIS and HRC','Focal-plane instrument assembly','ACIS uses CCDs for imaging and spectroscopy; HRC uses microchannel plates for high-resolution imaging. Shown as one group.',C),
   part('solar','Solar arrays','Two wings attached to the central spacecraft module','Two three-panel arrays generate electrical power.',C),
   part('bus','Spacecraft module','Central body at the base of the array wings','The spacecraft supports the telescope and its operation.',CD)
  ],connections:[edge('mirrors','detectors','Focused X-rays'),edge('bench','detectors','Optical alignment'),edge('solar','bus','Electrical power')]},
  landsat9:{name:'Landsat 9',source:LC,sourceLabel:'NASA Landsat spacecraft diagram',parts:[
   part('bus','Spacecraft bus','Support body below the instruments','Carries the power, command, data handling, communications, and pointing subsystems.',LC),
   part('solar','Solar array','One deployed wing off the bus','Converts sunlight into electrical power for the spacecraft and its instruments.',LC),
   part('oli','Operational Land Imager 2 (OLI-2)','Earth-viewing instrument assembly','Measures reflected light in visible, near-infrared, and shortwave-infrared bands.',L),
   part('tirs','Thermal Infrared Sensor 2 (TIRS-2)','Adjacent to OLI-2 on the instrument assembly','Measures emitted thermal infrared radiation in two bands used to study surface temperature.',L),
   part('antenna','Communications antenna','Representative external location','Radio links carry commands and science data. This schematic antenna is a communications marker, not a placement reference.',L)
  ],connections:[edge('solar','bus','Electrical power'),edge('bus','oli','Power, pointing and instrument data'),edge('bus','tirs','Power, pointing and instrument data'),edge('bus','antenna','Commands and downlink data')]},
  hubble:{name:'Hubble Space Telescope',source:H,sourceLabel:'NASA Hubble instrument and support cutaway',parts:[
   part('optics','Optical telescope assembly','Forward cylindrical shell','Primary and secondary mirrors bring incoming light to a focus for the science instruments.',H),
   part('aperture','Aperture and door','Open end of the forward shell','The front opening admits light. The aperture door can protect the telescope when closed.',H),
   part('solar','Solar arrays','Two wings on either side','Solar cells provide electricity for the observatory.',H),
   part('science','Science instrument bays','Aft section behind the optics','Instrument bays house cameras and spectrographs. Bodies are represented as one group, not a bay inventory.',H),
   part('control','Pointing and control section','Central ring and electronics bays','Reaction wheels and control electronics help orient and stabilize the telescope.',H),
   part('antenna','High-gain antennas','External dish assemblies','Send recorded science and engineering data through NASA communications satellites.',H)
  ],connections:[edge('aperture','optics','Incoming light'),edge('optics','science','Focused light'),edge('solar','control','Electrical power'),edge('control','science','Pointing and commands'),edge('science','antenna','Science data via onboard recorders')]},
  goes19:{name:'GOES-19',source:G,sourceLabel:'NOAA GOES-R series instrument diagram',parts:[
   part('bus','Spacecraft bus','Central support body','Carries the power, pointing, command, and data handling subsystems.',G),
   part('solar','Solar array','Deployed wing off the bus','Supplies electrical power to spacecraft systems.',G),
   part('abi','Advanced Baseline Imager (ABI)','Earth-viewing instrument deck','Multispectral imager used to observe weather, oceans, and the environment.',G),
   part('glm','Geostationary Lightning Mapper (GLM)','Earth-viewing instrument deck near ABI','Observes optical flashes from lightning across its field of view.',G),
   part('antenna','Communications antennas','Representative external location','Illustrative communications marker, not antenna placement or a link-budget model.',G),
   part('suvi','Solar Ultraviolet Imager (SUVI)','Sun-observing group near the array side','Observes the Sun at extreme-ultraviolet wavelengths.',G),
   part('mag','Extended magnetometer boom','Deployed away from the spacecraft bus','Positions the geomagnetic sensor away from parts of the spacecraft that could disturb its measurements.',G)
  ],connections:[edge('solar','bus','Electrical power'),edge('abi','bus','Imagery and instrument commands'),edge('glm','bus','Lightning observations and commands'),edge('suvi','bus','Solar observations and commands'),edge('mag','bus','Magnetic-field measurements'),edge('bus','antenna','Commands and downlink data')]}
 };
 const face=(faces,id,color,vertices)=>faces.push({id,color,vertices});
 function box(f,id,col,[x,y,z],[w,h,d]){
  const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,g=z-d/2,j=z+d/2;
  for(const v of [[[a,c,g],[b,c,g],[b,e,g],[a,e,g]],[[a,c,j],[a,e,j],[b,e,j],[b,c,j]],[[a,c,g],[a,e,g],[a,e,j],[a,c,j]],[[b,c,g],[b,c,j],[b,e,j],[b,e,g]],[[a,c,g],[a,c,j],[b,c,j],[b,c,g]],[[a,e,g],[b,e,g],[b,e,j],[a,e,j]]])face(f,id,col,v);
 }
 function tube(f,id,col,[x,y,z],radius,length,{caps=true,axis='y',n=18}={}){
  const ring=(h,i)=>{const a=i*Math.PI*2/n,p=radius*Math.cos(a),q=radius*Math.sin(a);return axis==='z'?[x+p,y+q,z+h]:[x+p,y+h,z+q];};
  const lo=Array.from({length:n},(_,i)=>ring(-length/2,i)),hi=Array.from({length:n},(_,i)=>ring(length/2,i));
  for(let i=0;i<n;i++)face(f,id,col,[lo[i],lo[(i+1)%n],hi[(i+1)%n],hi[i]]);
  if(caps){face(f,id,col,lo);face(f,id,col,hi);}
 }
 function ring(f,id,col,[x,y,z],radius,inner){
  const v=(r,i)=>{const a=i*Math.PI*2/24;return [x+r*Math.cos(a),y,z+r*Math.sin(a)];};
  for(let i=0;i<24;i++)face(f,id,col,[v(radius,i),v(radius,i+1),v(inner,i+1),v(inner,i)]);
 }
 function wing(f,x,y,z,w,h){
  box(f,'solar','#466b9b',[x,y,z],[w,h,.10]);
  const nx=Math.max(4,Math.round(w*2)),ny=5;
  const dx=w*.90/nx,dy=h*.89/ny;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const u=x+(i-(nx-1)/2)*dx,v=y+(j-(ny-1)/2)*dy;
   for(const side of [-1,1])face(f,'solar',(i+j)%3===0?'#1e58a0':'#21477d',[[u-dx*.43,v-dy*.42,z+side*.054],[u+dx*.43,v-dy*.42,z+side*.054],[u+dx*.43,v+dy*.42,z+side*.054],[u-dx*.43,v+dy*.42,z+side*.054]]);
  }
 }
 function dish(f,id,[x,y,z],r){
  tube(f,id,'#91a8be',[x,y,z-.14],r*.26,.29,{axis:'z',n:12});
  tube(f,id,'#b8cad4',[x,y,z+.04],r,.16,{axis:'z',n:18});
  tube(f,id,'#748da7',[x,y,z+.18],r*.13,.20,{axis:'z',n:12});
 }
 const geometry={
  iss(){
   const f=[];
   box(f,'truss','#91a4b6',[0,0,0],[7.7,.30,.40]);
   for(let k=-7;k<=7;k++)box(f,'truss','#677d91',[k*.50,0,0],[.14,.44,.54]);
   for(const a of [-1,1]){
    for(const x of [2.53,3.69]){
     box(f,'solar','#879daf',[a*x,0,0],[.12,3.85,.10]);
     for(const y of [-1.21,1.21])wing(f,a*x,y,-.10,.83,1.48);
    }
    for(let i=0;i<3;i++)box(f,'radiators',i%2?'#819cae':'#b6c6cf',[a*(.92+i*.35),.31,.51+i*.22],[.67,.058,.49]);
   }
   for(let i=-1;i<=1;i++){
    tube(f,'labs',i===0?'#bac9d5':'#a2b3c1',[0,-.38,i*.69],.29,.66,{axis:'z',n:16});
    tube(f,'labs','#6b8296',[0,-.38,i*.69+.30],.31,.08,{axis:'z',n:16});
   }
   tube(f,'labs','#b1c3d0',[.5,-.38,-.08],.24,.90,{axis:'z',n:16});
   tube(f,'labs','#a4b7c5',[-.46,-.38,.13],.25,.83,{axis:'z',n:16});
   return {faces:f,center:[0,0,0],span:8.55,anchors:{truss:[1.10,.15,0],solar:[3.69,1.21,-.15],labs:[0,-.38,.91],radiators:[1.41,.34,.85]}};
  },
  chandra(){
   const f=[];
   tube(f,'mirrors','#c2ccd5',[0,1.14,0],.69,.85,{n:24,caps:false});
   ring(f,'mirrors','#c7d4da',[0,1.57,0],.70,.49);
   tube(f,'mirrors','#263c4f',[0,1.41,0],.49,.045,{n:24});
   tube(f,'mirrors','#617a91',[-.56,1.85,.09],.44,.09,{axis:'z',n:20});
   box(f,'bus','#b2914e',[0,.49,0],[1.48,.60,1.32]);
   box(f,'bus','#d0ac63',[0,.55,.61],[1.51,.40,.18]);
   tube(f,'bench','#aebbcb',[0,-.49,0],.47,1.65,{n:24});
   tube(f,'bench','#74899c',[0,-.97,0],.494,.12,{n:24});
   box(f,'detectors','#b7c9d5',[0,-1.54,.03],[.95,.38,.79]);
   box(f,'detectors','#74899d',[.26,-1.55,.44],[.31,.23,.13]);
   for(const a of [-1,1]){
    box(f,'solar','#9aaebc',[a*.97,.52,0],[.57,.09,.13]);
    for(let j=0;j<3;j++)wing(f,a*(1.43+j*.56),.52,0,.52,.87);
   }
   return {faces:f,center:[0,.05,0],span:6.42,anchors:{mirrors:[0,1.57,0],bench:[0,-.65,.47],detectors:[.27,-1.54,.48],solar:[2.06,.52,.06],bus:[.25,.53,.72]}};
  },
  landsat9(){
   const f=[];
   box(f,'bus','#c3a173',[0,-.37,0],[2.25,1.15,1.38]);
   box(f,'bus','#677d95',[0,.23,0],[2.32,.20,1.47]);
   box(f,'oli','#bacad7',[-.60,.58,.11],[1.02,.53,1.13]);
   tube(f,'oli','#314857',[-.60,.90,.12],.28,.16);
   box(f,'tirs','#cfb078',[.53,.54,.08],[.99,.48,1.08]);
   tube(f,'tirs','#324b5d',[.53,.86,.07],.25,.17);
   box(f,'solar','#859ab3',[1.35,-.16,0],[.50,.15,.22]);
   wing(f,3.03,-.16,0,3.04,1.18);
   dish(f,'antenna',[-1.13,-.43,.77],.37);
   return {faces:f,center:[1.15,.02,0],span:5.85,anchors:{bus:[0,-.37,0],solar:[3.05,-.16,0],oli:[-.60,.92,.11],tirs:[.53,.87,.07],antenna:[-1.13,-.43,.98]}};
  },
  hubble(){
   const f=[];
   tube(f,'optics','#bdcdd7',[0,1.0,0],.83,1.68,{caps:false,n:24});
   ring(f,'aperture','#aebdca',[0,1.845,0],.852,.61);
   tube(f,'aperture','#183046',[0,1.58,0],.615,.03,{n:24});
   tube(f,'aperture','#91a8ba',[-.75,2.16,-.26],.52,.075,{axis:'z',n:20});
   tube(f,'control','#839bb2',[0,-.04,0],.96,.45,{n:24});
   tube(f,'science','#b7c8d7',[0,-.77,0],1.00,1.06,{n:24});
   for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    box(f,'science','#94aabd',[Math.cos(a)*.995,-.76,Math.sin(a)*.995],[Math.abs(Math.sin(a))*.44+.08,.41,Math.abs(Math.cos(a))*.44+.08]);
   }
   for(const s of [-1,1]){
    box(f,'solar','#8ca4ba',[s*1.13,.06,0],[.46,.10,.14]);
    wing(f,s*2.13,.06,0,1.63,.92);
    box(f,'antenna','#8095a9',[s*1.01,-.44,.35],[.16,.07,.45]);
    dish(f,'antenna',[s*1.02,-.44,.68],.25);
   }
   return {faces:f,center:[0,.31,0],span:6.30,anchors:{optics:[0,.98,.5],aperture:[0,1.90,0],solar:[2.13,.06,.08],science:[0,-.79,.77],control:[0,-.05,.78],antenna:[-1.03,-.45,.86]}};
  },
  goes19(){
   const f=[];
   box(f,'bus','#c1a077',[0,-.12,0],[1.85,1.74,1.35]);
   box(f,'bus','#8fa5b7',[0,.72,0],[1.92,.12,1.43]);
   box(f,'abi','#c2d1de',[-.40,.35,.77],[.69,.68,.44]);
   tube(f,'abi','#344d62',[-.40,.35,1.04],.192,.19,{axis:'z'});
   box(f,'glm','#d1b378',[.50,.26,.76],[.62,.49,.42]);
   tube(f,'glm','#405d71',[.50,.26,1.02],.15,.12,{axis:'z'});
   box(f,'suvi','#a5b9cd',[.79,-.38,.70],[.37,.31,.37]);
   tube(f,'suvi','#5a7892',[.79,-.38,.93],.105,.16,{axis:'z'});
   box(f,'solar','#859ab3',[1.23,.08,0],[.64,.12,.14]);wing(f,2.86,.08,0,2.72,1.38);
   box(f,'mag','#b0c3d4',[-1.92,-.27,-.17],[2.06,.055,.055]);box(f,'mag','#699caa',[-2.94,-.27,-.17],[.22,.14,.12]);
   dish(f,'antenna',[-.67,-.53,.76],.28);
   return {faces:f,center:[.60,0,0],span:7.25,anchors:{bus:[0,-.1,0],solar:[2.86,.08,0],abi:[-.40,.35,1.13],glm:[.50,.26,1.14],antenna:[-.67,-.53,.97],suvi:[.79,-.38,1.03],mag:[-2.94,-.27,-.17]}};
  }
 };
 const palette={top:'#102a45',bottom:'#071525',line:'#5ab0ef'};
 function mix(a,b,t){
  const as=parseInt(a.slice(1),16),bs=parseInt(b.slice(1),16);
  const chan=(n)=>Math.round(((as>>n)&255)*(1-t)+((bs>>n)&255)*t);
  return 'rgb('+[chan(16),chan(8),chan(0)].join(',')+')';
 }
 function mount(container,id,{onSelect=()=>{}}={}){
  const key=String(id).toLowerCase().replace(/[\s_-]/g,''), meta=models[key], shape=geometry[key]?.();
  if(!shape||!container)return {select(){},setConnections(){},destroy(){}};
  const canvas=document.createElement('canvas');
  canvas.className='spacecraft-model-canvas';canvas.tabIndex=0;canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',meta.name+' interpretive spacecraft model. Arrow keys rotate; plus and minus zoom; Home resets. Use the subsystem list as a keyboard alternative.');
  canvas.style.cssText='width:100%;height:clamp(285px,42vw,435px);display:block;touch-action:none;cursor:grab;border-radius:inherit;';
  container.append(canvas);
  const ctx=canvas.getContext('2d');
  if(!ctx){canvas.replaceWith(document.createTextNode('3D canvas unavailable. Use the subsystem list.'));return {select(){},setConnections(){},destroy(){}};}
  let yaw=.57,pitch=.29,zoom=1,shown=false,selected=null,width=0,height=0,list=[],handle=0,drag=null,disposed=false;
  function frame(){
   handle=0;if(disposed)return;
   const bounds=canvas.getBoundingClientRect();width=Math.max(1,bounds.width);height=Math.max(1,bounds.height);
   const dpr=Math.min(globalThis.devicePixelRatio||1,2.5);
   const w=Math.round(width*dpr),h=Math.round(height*dpr);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   ctx.setTransform(dpr,0,0,dpr,0,0);
   const bg=ctx.createLinearGradient(0,0,0,height);bg.addColorStop(0,palette.top);bg.addColorStop(1,palette.bottom);
   ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
   ctx.fillStyle='#d9ebff33';
   for(let n=0;n<42;n++){const a=(n*193+27)%701/701,b=(n*n*59+173)%887/887;ctx.fillRect(a*width,b*height,n%5===0?1.5:1,n%5===0?1.5:1);}
   const unit=Math.min(width*.84/shape.span,height*.76/shape.span)*zoom;
   const [ox,oy,oz]=shape.center,c=Math.cos(yaw),s=Math.sin(yaw),j=Math.cos(pitch),k=Math.sin(pitch);
   function project(p){
    const x=p[0]-ox,y=p[1]-oy,z=p[2]-oz,u=x*c+z*s,v=z*c-x*s,zz=v*j-y*k;
    const q=10/(10-zz),v2=y*j+v*k;
    return {x:width*.50+u*unit*q,y:height*.49-v2*unit*q,z:zz};
   }
   function makePath(points){const path=new Path2D();points.forEach((p,i)=>i?path.lineTo(p.x,p.y):path.moveTo(p.x,p.y));path.closePath();return path;}
   list=shape.faces.map(f=>{
    const points=f.vertices.map(project);
    const avg=points.reduce((a,p)=>a+p.z,0)/points.length;
    const [a,b,c]=points, area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    return {points,avg,id:f.id,color:f.color,area};
   }).sort((a,b)=>a.avg-b.avg);
   for(const f of list){
    f.path=makePath(f.points);
    const active=selected===f.id;
    const shade=Math.max(.12,Math.min(.42,.26-f.avg*.055+(f.area<0?.045:0)));
    ctx.fillStyle=active?mix(f.color,'#55dcff',.64):mix(f.color,'#0b1a2b',shade);
    ctx.strokeStyle=active?'#93edffd8':'#304862ba';ctx.lineWidth=active?1.1:.65;
    ctx.fill(f.path);ctx.stroke(f.path);
   }
   if(shown){
    for(const e of meta.connections){
     const a=project(shape.anchors[e.from]),b=project(shape.anchors[e.to]);
     const relevant=!selected||selected===e.from||selected===e.to;
     ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=relevant?'#b7f3ffe8':'#8fcbe24a';ctx.lineWidth=relevant?1.55:1;ctx.setLineDash([5,4]);ctx.stroke();
     ctx.setLineDash([]);ctx.beginPath();ctx.arc(b.x,b.y,2.3,0,Math.PI*2);ctx.fillStyle=ctx.strokeStyle;ctx.fill();
    }
   }
   if(selected&&shape.anchors[selected]){
    const a=project(shape.anchors[selected]);ctx.beginPath();ctx.arc(a.x,a.y,4,0,Math.PI*2);ctx.fillStyle='#c6f5ff';ctx.fill();
   }
  }
  function redraw(){if(!handle&&!disposed)handle=requestAnimationFrame(frame);}
  function turn(dx,dy){yaw+=dx;pitch=Math.max(-1.42,Math.min(1.42,pitch+dy));redraw();}
  function adjust(n){zoom=Math.min(2.4,Math.max(.62,zoom*n));redraw();}
  function reset(){yaw=.57;pitch=.29;zoom=1;redraw();}
  function pick(ev){
   const r=canvas.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;
   const hit=list.slice().reverse().find(f=>ctx.isPointInPath(f.path,x*Math.min(devicePixelRatio||1,2.5),y*Math.min(devicePixelRatio||1,2.5)));
   if(hit){select(hit.id);onSelect(hit.id);}
  }
  function down(ev){
   if(ev.button!==0)return;
   drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,startX:ev.clientX,startY:ev.clientY,moved:false};
   canvas.setPointerCapture(ev.pointerId);canvas.style.cursor='grabbing';
  }
  function move(ev){
   if(!drag||drag.id!==ev.pointerId)return;
   if(Math.hypot(ev.clientX-drag.startX,ev.clientY-drag.startY)>4)drag.moved=true;
   if(drag.moved)turn((ev.clientX-drag.x)*.012,(ev.clientY-drag.y)*.012);
   drag.x=ev.clientX;drag.y=ev.clientY;
  }
  function up(ev){
   if(!drag||drag.id!==ev.pointerId)return;
   if(ev.type==='pointerup'&&!drag.moved)pick(ev);
   drag=null;canvas.style.cursor='grab';
  }
  function keydown(ev){
   const dirs={ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowUp:[0,-.14],ArrowDown:[0,.14]};
   if(dirs[ev.key])turn(...dirs[ev.key]);
   else if(ev.key==='+'||ev.key==='=')adjust(1.15);
   else if(ev.key==='-')adjust(1/1.15);
   else if(ev.key==='Home'||ev.key==='0')reset();
   else return;
   ev.preventDefault();
  }
  function wheel(ev){if(!ev.ctrlKey&&!ev.metaKey)return;ev.preventDefault();adjust(ev.deltaY<0?1.12:1/1.12);}
  const bindings=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['keydown',keydown],['wheel',wheel,{passive:false}]];
  bindings.forEach(([event,fn,opts])=>canvas.addEventListener(event,fn,opts));
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(redraw):null;
  if(ro)ro.observe(canvas);else window.addEventListener('resize',redraw);
  function select(v){selected=meta.parts.some(p=>p.id===v)?v:null;redraw();}
  redraw();
  return {select,setConnections(v){shown=Boolean(v);redraw();},reset,zoomIn(){adjust(1.2);},zoomOut(){adjust(1/1.2);},destroy(){
   disposed=true;if(handle)cancelAnimationFrame(handle);ro?.disconnect();if(!ro)window.removeEventListener('resize',redraw);
   bindings.forEach(([event,fn,opts])=>canvas.removeEventListener(event,fn,opts));canvas.remove();
  }};
 }
 window.SpacecraftViewer={models,mount};
})();
