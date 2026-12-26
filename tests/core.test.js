const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Trace=require('../core.js');
const data=vm.runInNewContext(fs.readFileSync(require.resolve('../daily.js'),'utf8')+'\nDAILY_CF');
const list=Trace.preset(data);
const user='Sample';
function submission(id,index,verdict,contestId=687){
  return {id,problem:{contestId,index},author:{members:[{handle:user}]},verdict};
}
test('snapshot contains unique problems, valid dates, and both sources',()=>{
  assert.equal(list.length,new Set(data.rows.map(r=>r[1]+'/'+r[2])).size);
  assert.equal(list[0].day,'2024-02-26');
  assert.ok(list.length>=1766);
  assert.equal(list.find(p=>p.code==='GYM105873G').dates.length,2);
  assert.equal(list.find(p=>p.code==='CF1195D2').rating,1800);
  assert.ok(list.some(p=>p.url==='https://codeforces.com/gym/105712/problem/E'));
  for(const p of list){
    assert.ok(!Number.isNaN(Date.parse(p.day)));
    assert.ok(p.tags.every(t=>typeof t==='string'));
    assert.ok(/^https:\/\/codeforces.com\//.test(p.url));
    assert.equal(Trace.parseList(p.url).items[0].key,p.key);
  }
});
test('custom list normalizes, deduplicates and rejects unrelated links',()=>{
  const r=Trace.parseList('CF4A\nhttps://codeforces.com/contest/4/problem/A\n[4A](https://codeforces.com/problemset/problem/4/A)\nGYM105712E\n687b\nhttps://example.com/4/A\n<script>');
  assert.equal(r.duplicates,2);
  assert.deepEqual(r.errors,[6,7]);
  assert.deepEqual(r.items.map(p=>p.key),['4/A','105712/E','687/B']);
});
for (const contestId of [687,106631]) {
  test('regular and Gym problems follow the same status rules for contest '+contestId,()=>{
    const problems=['A','B','C','D','E'].map(idx=>Trace.problem(contestId,idx));
    const beforeSync=Trace.classifier(Trace.emptyHistory(),new Set());
    assert.equal(beforeSync(Trace.problem(contestId,'E')),'unknown');
    const hist=Trace.summarize([
      submission(1,'A','OK',contestId),submission(2,'A','WRONG_ANSWER',contestId),
      submission(3,'B','TIME_LIMIT_EXCEEDED',contestId),submission(4,'C','TESTING',contestId)
    ]);
    const state=Trace.classifier(hist,new Set([contestId+'/A',contestId+'/D']));
    assert.deepEqual(problems.map(state),['ac','tried','unknown','manual','new']);
  });
}
test('overlapping pages, case-insensitive account comparison, progress',async()=>{
  const a=submission(4,'A','OK'), b=submission(3,'B','OK'), c=submission(2,'C','WRONG_ANSWER');
  const pages=[[a,b],[b,c],[]], totals=[],offsets=[];
  const result=await Trace.historyFor('sample',async url=>{
    offsets.push(new URL(url).searchParams.get('from'));
    return {status:'OK',result:pages.shift()};
  },n=>totals.push(n),2);
  assert.deepEqual(offsets,['1','3','5']);
  assert.deepEqual(totals,[0,2,3]);
  assert.deepEqual(result.passed,['687/A','687/B']);
  assert.deepEqual(result.attempted,['687/C']);
});
test('failure does not return a partial snapshot or accept the wrong user',async()=>{
  const first={status:'OK',result:[submission(1,'A','OK')]};
  assert.throws(()=>Trace.unpack(first,'Another'));
  const pages=[first,{status:'FAILED',comment:'limit exceeded'}];
  await assert.rejects(Trace.historyFor(user,()=>pages.shift(),()=>{},1),/limit exceeded/);
  await assert.rejects(Trace.historyFor(user,()=>first,()=>{},1),/分页/);
});
