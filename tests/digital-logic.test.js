'use strict';
const test=require('node:test'),a=require('node:assert/strict'),d=require('../circuit-digital-core');
test('counter matches an independent hand trace, including reset over enable and hold',()=>{
 const r=d.run(d.demo.code,d.demo.stimulus);
 a.deepEqual(r.rows.map(x=>x.outputs.count),[0,1,2,2,3,4,0,1,1,2]);
 a.equal(r.rows[0].before.count,null);a.equal(r.checks,10);a.equal(r.failures,0);
});
test('one deliberate mismatch is reported at edge six with expected and actual',()=>{
 const r=d.run(d.demo.code,d.demo.stimulus.replace('0,1,4','0,1,5'));
 a.equal(r.failures,1);a.deepEqual(r.first,{cycle:6,signal:'count',expected:5,actual:4,pass:false});
});
test('4-bit hardware rollover is 15 to 0; resulting outputs are compared after the edge',()=>{
 const s=d.adjustableFixture(),r=d.run(s.code,s.stimulus);
 a.deepEqual(r.rows.slice(-3).map(x=>x.outputs.count),[15,0,1]);a.equal(r.checks,18);a.equal(r.failures,0);
});
test('register reads are simultaneous; later assignments in a block take precedence',()=>{
 const src="module swap(input clk, input reset, output reg a, output reg b); always @(posedge clk) begin if (reset) begin a <= 1'b0; b <= 1'b1; end else begin a <= 1'b0; a <= b; b <= a; end end endmodule";
 const r=d.run(src,'reset,expect_a,expect_b\n1,0,1\n0,1,0\n0,0,1');
 a.equal(r.checks,6);a.equal(r.failures,0);
});
test('unknown startup and blank assertions are distinct',()=>{
 const r=d.run(d.demo.code,'reset,enable,expect_count\n0,1,X\n0,0,\n1,1,0');
 a.equal(r.rows[0].outputs.count,null);a.equal(r.checks,2);a.equal(r.failures,0);
});
test('non-default unsigned bus and hexadecimal stimulus work without special cases',()=>{
 const src="module sampler(input clk, input [7:0] data, output reg [15:0] q); always @(posedge clk) q <= data + 8'd1; endmodule";
 const r=d.run(src,'data,expect_q\n0xff,0x100\n0b101,6');
 a.deepEqual(r.rows.map(x=>x.outputs.q),[256,6]);a.equal(r.failures,0);
});
test('malformed, unsupported, oversized and out-of-range inputs fail closed',()=>{
 a.throws(()=>d.compile(d.demo.code.replace('posedge','negedge')),/Line .*Expected posedge/);
 a.throws(()=>d.compile(d.demo.code.replace("4'd1","2'd4")),/does not fit/);
 a.throws(()=>d.run(d.demo.code,'reset,enable\n0,2'),/Stimulus line 2/);
 a.throws(()=>d.run(d.demo.code,'enable\n1'),/CSV header/);
 a.throws(()=>d.run(d.demo.code,'reset,enable\n'+'0,1\n'.repeat(129)),/128 cycles/);
});
test('128-edge run replays exactly and the prior-state trace survives serialization',()=>{
 const stim='reset,enable,expect_count\n1,0,0\n'+Array.from({length:127},(_,k)=>'0,1,'+((k+1)%16)).join('\n');
 const r=d.run(d.demo.code,stim);
 a.equal(r.checks,128);a.equal(r.failures,0);a.equal(r.rows.at(-1).outputs.count,15);
 a.deepEqual(JSON.parse(JSON.stringify(r.rows)),JSON.parse(JSON.stringify(d.run(d.demo.code,stim).rows)));
});
