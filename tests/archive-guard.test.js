'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,writeFileSync,rmSync,renameSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {changedArchives}=require('./check-archives.js');

test('archive guard allows additions but rejects modifications, removals, and renames',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'garden-archive-'));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid',...args],{cwd,encoding:'utf8'});
  const write=(file,text)=>writeFileSync(join(cwd,file),text);
  function commit() {git('add','-A');git('commit','-qm','fixture');return git('rev-parse','HEAD').trim();}
  git('init','-q');
  write('garden-v1.0.0.html','first');
  write('orbit-lab-v1.0.0.html','first orbit');
  const base=commit();
  write('garden-v1.1.0.html','second');
  write('index.html','live site');
  const added=commit();
  assert.deepEqual(changedArchives(base,added,cwd),[]);
  write('garden-v1.0.0.html','changed');
  const modified=commit();
  assert.deepEqual(changedArchives(added,modified,cwd),['M garden-v1.0.0.html']);
  rmSync(join(cwd,'garden-v1.0.0.html'));
  renameSync(join(cwd,'orbit-lab-v1.0.0.html'),join(cwd,'orbit-lab-v1.0.1.html'));
  assert.deepEqual(changedArchives(modified,commit(),cwd),['D garden-v1.0.0.html','D orbit-lab-v1.0.0.html']);
});
