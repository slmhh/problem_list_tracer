const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const vm=require('node:vm');
test('updater uses original links, resolves solution file and handles a missing editorial',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'trace-import-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const dir=path.join(root,'daily_problems','2026','12','1225');
  fs.mkdirSync(path.join(dir,'solution'),{recursive:true});
  fs.mkdirSync(path.join(root,'categories'));
  const lines='| *1600 | [GYM105712E](https://codeforces.com/gym/105712/problem/E) | hint |\n'+
    '| 1800 | [CF1195D2](https://codeforces.com/problemset/problem/1195/D2) | hint |';
  fs.writeFileSync(path.join(dir,'problems.md'),lines);
  fs.writeFileSync(path.join(dir,'solution','cf105712e.md'),'');
  fs.writeFileSync(path.join(root,'categories','constructive.md'),lines.split('\n')[0]);
  const output=path.join(root,'test.js');
  execFileSync(process.execPath,[path.resolve(__dirname,'../tools/import.mjs'),root,output],{stdio:'pipe'});
  const data=vm.runInNewContext(fs.readFileSync(output,'utf8')+'\nDAILY_CF');
  assert.equal(data.rows.length,2);
  assert.equal(data.rows[0][4][0],0);
  assert.equal(data.rows[1][5],null);
});
