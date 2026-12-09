/* Small, bounded interpreter for a documented, single-clock Verilog subset. */
(function(root){
'use strict';
const version='0.1.0', maxText=24576, maxCycles=128, mask=w=>(1<<w)-1;
const demo={
code:"module garden_counter (\n  input wire clk,\n  input wire reset,\n  input wire enable,\n  output reg [3:0] count\n);\n  always @(posedge clk) begin\n    if (reset)\n      count <= 4'd0;\n    else if (enable)\n      count <= count + 4'd1;\n  end\nendmodule",
stimulus:'reset,enable,expect_count\n1,0,0\n0,1,1\n0,1,2\n0,0,2\n0,1,3\n0,1,4\n1,1,0\n0,1,1\n0,0,1\n0,1,2'
};
const identifier=/^[A-Za-z_][A-Za-z0-9_]{0,31}$/;
const keywords=new Set('module input output wire reg always posedge if else begin end endmodule'.split(' '));
function tokenize(source){
 if(typeof source!=='string'||source.length>maxText)throw Error('Use at most '+maxText+' characters of Verilog.');
 let offset=0,line=1,col=1;const ts=[];
 const pattern=/(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?:[0-9]+'[bBdDhH][0-9A-Fa-f_]+)|(?:[A-Za-z_][A-Za-z0-9_]*)|(?:[0-9]+)|(?:<=)|(?:[()[\]@;,:\-+~&|^])/y;
 while(offset<source.length){
  pattern.lastIndex=offset;const hit=pattern.exec(source);
  if(!hit)throw Error('Line '+line+', column '+col+': unsupported character or syntax.');
  const s=hit[0];if(!/^\s|^\/[/*]/.test(s))ts.push({s,line,col});
  const parts=s.split('\n');if(parts.length>1){line+=parts.length-1;col=parts.at(-1).length+1;}else col+=s.length;
  offset+=s.length;if(ts.length>1800)throw Error('The module is too large for this bench (1,800 tokens maximum).');
 }
 ts.push({s:'<end of file>',line,col});return ts;
}
const precedence={'|':1,'^':2,'&':3,'+':4,'-':4};
function compile(code){
 const tokens=tokenize(code);let i=0,depth=0,statements=0;const get=()=>tokens[i], peek=()=>get().s;
 const fail=(s,t=get())=>{throw Error('Line '+t.line+', column '+t.col+': '+s);};
 const take=(s)=>{const t=get();if(s&&s!==t.s)fail('Expected '+s+', found '+t.s+'.');i++;return t;};
 const match=s=>peek()===s&&(take(s),true);
 const name=()=>{const t=take();if(!identifier.test(t.s)||keywords.has(t.s))fail('Expected an identifier.',t);return t;};
 function expression(min=1,level=0){
  if(level>32)fail('Expression nesting exceeds 32 levels.');
  const t=take();let left;
  if(t.s==='('){left=expression(1,level+1);take(')');}
  else if(t.s==='~'){const x=expression(5,level+1);left={kind:'~',x,w:x.w};}
  else if(identifier.test(t.s)&&!keywords.has(t.s)){
   const p=ports.get(t.s);if(!p)fail('Unknown signal '+t.s+'.',t);
   left={kind:'ref',name:t.s,w:p.w};
  }else{
   const m=/^(\d+)'([bdh])([0-9a-f_]+)$/i.exec(t.s);if(!m)fail("Use a signal or an unsigned sized literal such as 4'd1.",t);
   const w=Number(m[1]),b={b:2,d:10,h:16}[m[2].toLowerCase()],digits=m[3].replaceAll('_','');
   if(!Number.isInteger(w)||w<1||w>16||!({2:/^[01]+$/,10:/^\d+$/,16:/^[a-f0-9]+$/i}[b]).test(digits))fail('Literal width or digits are invalid (1 to 16 bits).',t);
   const v=parseInt(digits,b);if(!Number.isSafeInteger(v)||v>mask(w))fail('Literal does not fit its stated width.',t);
   left={kind:'literal',v,w,text:t.s};
  }
  while(Object.hasOwn(precedence,peek())&&precedence[peek()]>=min){
   const op=take().s,right=expression(precedence[op]+1,level+1);
   left={kind:op,a:left,b:right,w:Math.max(left.w,right.w)};
  }
  return left;
 }
 function stmt(){
  if(++statements>150||++depth>24)fail('This bench supports up to 150 statements and 24 nested blocks.');
  let result;
  if(match('begin')){
   const children=[];while(peek()!=='end'){if(peek()==='<end of file>')fail('Missing end for begin.');children.push(stmt());}take('end');result={kind:'block',children};
  }else if(match('if')){
   take('(');const test=expression();take(')');const yes=stmt(),no=match('else')?stmt():null;
   result={kind:'if',test,yes,no};
  }else{
   const t=name(),p=ports.get(t.s);
   if(p?.dir!=='output')fail('Assign only to declared output registers.',t);
   take('<=');const value=expression();take(';');result={kind:'assignment',name:t.s,value};
  }
  depth--;return result;
 }
 take('module');const moduleName=name().s;take('(');
 const ports=new Map();
 do{
  const d=take();
  if(!['input','output'].includes(d.s))fail('Declare input or output on each port.',d);
  if(d.s==='input')match('wire');else take('reg');
  let w=1;
  if(match('[')){const t=take();if(!/^(?:[0-9]|1[0-5])$/.test(t.s))fail('Use a descending width [N:0] (1 to 16 bits).',t);w=Number(t.s)+1;take(':');take('0');take(']');}
  const n=name();if(ports.has(n.s)||n.s.startsWith('expect_'))fail('Duplicate port or reserved expect_ prefix.',n);
  ports.set(n.s,{name:n.s,dir:d.s,w});if(ports.size>12)fail('This bench supports up to 12 ports.');
 }while(match(','));
 take(')');take(';');
 take('always');take('@');take('(');take('posedge');const clock=name();take(')');
 const p=ports.get(clock.s);if(p?.dir!=='input'||p.w!==1)fail('The clock must be a declared one-bit input.',clock);
 const inputs=[...ports.values()].filter(x=>x.dir==='input'&&x.name!==clock.s), outputs=[...ports.values()].filter(x=>x.dir==='output');
 if(!outputs.length)fail('Declare at least one output register.');
 const body=stmt();take('endmodule');take('<end of file>');
 return {moduleName,clock:clock.s,inputs,outputs,body};
}
function patternValue(raw,p,line,expected){
 if(expected&&/^x$/i.test(raw))return null;
 const isHex=/^0x[0-9a-f]+$/i.test(raw),isBin=/^0b[01]+$/i.test(raw);
 if(!isHex&&!isBin&&!/^\d+$/.test(raw))throw Error('Stimulus line '+line+': '+p.name+' needs a whole number'+(expected?' or X':'')+'.');
 const v=Number(raw);
 if(!Number.isSafeInteger(v)||v>mask(p.w))throw Error('Stimulus line '+line+': '+p.name+' exceeds its '+p.w+'-bit range.');
 return v;
}
function readStimulus(stimulus,m){
 if(typeof stimulus!=='string'||stimulus.length>maxText)throw Error('Use at most '+maxText+' characters of stimulus CSV.');
 const lines=stimulus.replace(/^\uFEFF/,'').split(/\r?\n/).map((s,i)=>({s:s.trim(),i:i+1})).filter(a=>a.s);
 if(lines.length<2||lines.length>maxCycles+1)throw Error('Provide a CSV header and 1 to '+maxCycles+' cycles.');
 const col=lines[0].s.split(',').map(k=>k.trim());
 const ports=new Map(m.inputs.map(x=>[x.name,x]));
 const expects=new Map(m.outputs.map(x=>['expect_'+x.name,x]));
 if(col.length!==new Set(col).size||col.some(k=>!ports.has(k)&&!expects.has(k)&&k!=='cycle')||m.inputs.some(x=>!col.includes(x.name)))throw Error('CSV header: include each non-clock input once. Optional columns: cycle, expect_<output>.');
 return lines.slice(1).map(({s,i},index)=>{
  const cells=s.split(',').map(c=>c.trim()), inputs=Object.create(null),expected=Object.create(null);
  if(cells.length!==col.length)throw Error('Stimulus line '+i+': expected '+col.length+' columns.');
  col.forEach((name,j)=>{
   const v=cells[j];
   if(name==='cycle'){if(v!==String(index+1))throw Error('Stimulus line '+i+': cycle numbering must start at 1 and be consecutive.');return;}
   if(ports.has(name))inputs[name]=patternValue(v,ports.get(name),i,false);
   else if(v!=='')expected[expects.get(name).name]=patternValue(v,expects.get(name),i,true);
  });
  return {inputs,expected};
 });
}
function valueOf(e,scope,w=e.w){
 w=Math.max(e.w,w);
 if(e.kind==='ref')return scope[e.name];
 if(e.kind==='literal')return e.v;
 if(e.kind==='~'){const v=valueOf(e.x,scope,w);return v===null?null:(~v)&mask(w);}
 const a=valueOf(e.a,scope,w),b=valueOf(e.b,scope,w);
 if(a===null||b===null)return null;
 return ({'+':()=>a+b,'-':()=>a-b,'&':()=>a&b,'|':()=>a|b,'^':()=>a^b}[e.kind]())&mask(w);
}
function run(code,stimulus){
 const m=compile(code), vectors=readStimulus(stimulus,m), regs=Object.fromEntries(m.outputs.map(p=>[p.name,null]));
 const widths=Object.fromEntries(m.outputs.map(p=>[p.name,p.w]));
 const rows=[];
 function exec(node,env,next){
  if(node.kind==='block'){node.children.forEach(s=>exec(s,env,next));return;}
  if(node.kind==='if'){const t=valueOf(node.test,env)?node.yes:node.no;if(t)exec(t,env,next);return;}
  const v=valueOf(node.value,env,widths[node.name]);next[node.name]=v===null?null:(v&mask(widths[node.name]));
 }
 let first=null,checks=0,failures=0;
 for(const v of vectors){
  const cycle=rows.length+1,before={...regs}, pending=Object.create(null),env={...before,...v.inputs,[m.clock]:1};
  exec(m.body,env,pending);Object.assign(regs,pending);
  const results=Object.entries(v.expected).map(([signal,expected])=>{
   const actual=regs[signal],pass=actual===expected;checks++;
   const c={cycle,signal,expected,actual,pass};if(!pass){failures++;first??=c;}return c;
  });
  rows.push({cycle,inputs:v.inputs,before,outputs:{...regs},checks:results});
 }
 return {module:m,rows,checks,failures,first};
}
function formatExpr(e){
 if(e.kind==='ref')return e.name;
 if(e.kind==='literal')return e.text;
 if(e.kind==='~')return '~'+formatExpr(e.x);
 return '('+formatExpr(e.a)+' '+e.kind+' '+formatExpr(e.b)+')';
}
function adjustableFixture(){
 const rows=['reset,enable,expect_count','1,0,0'];
 for(let c=1;c<=17;c++)rows.push('0,1,'+(c%16));
 return {code:demo.code,stimulus:rows.join('\n')};
}
const api={version,demo,adjustableFixture,compile,run,formatExpr};
if(typeof module==='object'&&module.exports)module.exports=api;else root.GardenDigital=api;
})(globalThis);
