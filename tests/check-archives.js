'use strict';
const {execFileSync}=require('node:child_process');

const isArchive=path=>/(?:^|\/)(?:garden|orbit-lab|circuit-studio)-v[^/]*\.html$/.test(path)||/(?:^|\/)circuit-v[\d.]+\//.test(path)||/(?:^|\/)garden-v[\d.]+-(?:circuit-[\w-]+\.js|run\.js|[\w-]+\.circuit\.json)$/.test(path);
function changedArchives(base,head,cwd) {
  // With rename detection off, a rename removes the old path and adds a new one.
  // Check the final tree relative to the target so unrelated branch changes cannot hide an overwrite.
  const fields=execFileSync('git',['diff','--no-renames','--name-status','-z',base,head,'--'],
    {cwd,encoding:'utf8'}).split('\0');
  const violations=[];
  for(let i=0;i+1<fields.length&&fields[i];i+=2) {
    if(fields[i]!=='A'&&isArchive(fields[i+1]))violations.push(fields[i]+' '+fields[i+1]);
  }
  return violations;
}
if(require.main===module) {
  const [base,head]=process.argv.slice(2);
  if(![base,head].every(x=>/^[0-9a-f]{40}$/.test(x)))throw new Error('Provide baseline and candidate commit SHAs.');
  const baseline=/^0{40}$/.test(base)
    ?execFileSync('git',['hash-object','-t','tree','-w','--stdin'],{input:'',encoding:'utf8'}).trim():base;
  const violations=changedArchives(baseline,head);
  if(violations.length) {
    console.error('Published Garden archives are append-only:\n'+violations.join('\n'));
    process.exitCode=1;
  }
}
module.exports={changedArchives};
