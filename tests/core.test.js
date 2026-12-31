const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Trace=require('../core.js');
const data=vm.runInNewContext(fs.readFileSync(require.resolve('../daily.js'),'utf8')+'\nDAILY_CF');
const list=Trace.preset(data);
const catalog=vm.runInNewContext(fs.readFileSync(require.resolve('../lingcha.js'),'utf8')+'\nLINGCHA');
const tea=Trace.lingcha(catalog);
const sections=vm.runInNewContext(fs.readFileSync(require.resolve('../house.js'),'utf8')+'\nHOUSE_CF');
const house=Trace.house(sections);
test('算法小屋 preserves all published contests and the exact group problem indices',()=>{
  assert.deepEqual(Array.from(sections,s=>[s.id,s.rows.length]),[
    [745054,18],[735986,6],[735134,32],[735125,44],[735071,40],[711487,31],[703545,20],
    [703122,27],[702603,22],[698801,26],[697386,24],[697267,24],[696277,19],[695059,15],
    [694306,14],[690080,21],[689595,22],[688497,26],[669897,26]
  ]);
  assert.ok(sections.every(s=>/[\u4e00-\u9fff]/.test(s.name) && !/\btest\b/i.test(s.title)));
  assert.equal(new Set(sections.map(s=>s.name)).size,sections.length);
  const slots=house.map(p=>p.house[0]);
  assert.equal(house.length,457);
  assert.equal(new Set(slots.map(s=>s.key)).size,house.length);
  assert.ok(slots.every((s,i)=>s.rank===i && s.url==='https://codeforces.com/group/5YbeUSYxuA/contest/'+s.id+'/problem/'+s.index));
  assert.deepEqual(slots.filter(s=>s.id===735125).slice(30,33).map(s=>s.index),['ZE','ZG','ZH']);
  assert.ok(house.every(p=>p.title && p.tags.length===1 && (p.gym ? p.url===p.house[0].url : /^CF\d+[A-Z]\d*$/.test(p.code))));
  assert.equal(house[0].code,'CF154C');
  assert.equal(house[0].rating,2300);
  assert.equal(house.find(p=>p.title==='Count Paths').key,'697386/D');
});
test('merged catalog keeps every group link, shares original IDs, and isolates ambiguous names',()=>{
  const merged=Trace.mergePresets(list,tea,house);
  assert.equal(merged.length,new Set([...list,...tea,...house].map(p=>p.key)).size);
  assert.equal(merged.flatMap(p=>p.house || []).length,house.length);
  assert.ok(house.every(p=>p.house.length===1));
  const repeated=merged.find(p=>p.key==='786/B');
  assert.deepEqual(repeated.house.map(slot=>slot.key),['735125/ZG','694306/N']);
  assert.ok(repeated.tags.includes('线段树') && repeated.tags.includes('最短路'));
  assert.equal(merged.filter(p=>p.title==='Game').length,2);
  const byGroup=new Map(house.map(p=>[p.house[0].key,p]));
  const days=Trace.acceptedByDay([[1,'735125/ZG','Legacy',null],[2,'786/B','Legacy',2300],[3,'735125/A','',null]],byGroup);
  const solved=days.get('1970-01-01');
  assert.equal(solved.length,2);
  assert.equal(solved[0].key,'786/B');
  assert.equal(solved[1].name,'Snowfall Statistics');
  assert.equal(solved[1].url,byGroup.get('735125/A').url);
});
test('Luogu catalog preserves numbered sections and the separate popular order without duplicates',()=>{
  assert.equal(new Set(catalog.sections.map(s=>s[0])).size,catalog.sections.length);
  assert.equal(catalog.sections.length,207);
  assert.equal(tea.length,8715);
  assert.equal(tea.length,new Set(tea.map(p=>p.key)).size);
  assert.deepEqual(tea.slice(0,3).map(p=>p.code),['CF4A','CF9A','CF12A']);
  assert.equal(tea[0].section.id,465316);
  assert.ok(tea[0].tags.includes('数学'));
  const popular=tea.filter(p=>p.hot).sort((a,b)=>a.hot.rank-b.hot.rank);
  assert.equal(popular.length,1000);
  assert.deepEqual(popular.slice(0,3).map(p=>p.code),['CF896C','CF865D','CF896E']);
  assert.ok(popular.every(p=>p.rating>=2400));
  assert.ok(tea.every((p,n)=>p.section.rank===n && p.rating>=800 && p.rating<=3500 &&
    p.tags.every(Boolean) && !p.dates.length && p.luogu.endsWith('/'+p.code)));
});
test('merging preserves daily dates, original ratings, source links and a unique problem identity',()=>{
  const merged=Trace.mergePresets(list,tea);
  assert.equal(merged.length,new Set([...list,...tea].map(p=>p.key)).size);
  const original=list.find(p=>p.key==='662/B'), shared=merged.find(p=>p.key==='662/B');
  assert.equal(original.rating,2100);
  assert.equal(original.section,undefined);
  assert.equal(shared.rating,2200);
  assert.ok(shared.section && shared.luogu);
  assert.equal(shared.entries['2024-04-19'].solution,original.entries['2024-04-19'].solution);
  assert.ok(original.tags.every(t=>shared.tags.includes(t)));
  assert.equal(merged.find(p=>p.key==='105873/G').dates.length,2);
});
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
test('optional fields are independent and bare imports keep the original storage format',()=>{
  const plain=Trace.customList('练习',Trace.parseList('CF4A\nGYM105712E | | |').items);
  assert.deepEqual(plain,{name:'练习',keys:['4/A','105712/E']});
  const parsed=Trace.parseList([
    'CF4A | 800 | 数学, 枚举，数学、暴力 | https://example.org/4?lang=cn#A',
    '4a | 900',
    'GYM105712E｜1600',
    'CF4B || 树',
    'https://codeforces.com/contest/687/problem/A ||| http://example.org/687',
    'CF1195D2'
  ].join('\n'));
  assert.deepEqual(parsed.errors,[]);
  assert.equal(parsed.duplicates,1);
  const saved=Trace.customList('可选字段',parsed.items);
  assert.deepEqual(saved.details,{
    '4/A':{rating:800,tags:['数学','枚举','暴力'],solution:'https://example.org/4?lang=cn#A'},
    '105712/E':{rating:1600},'4/B':{tags:['树']},'687/A':{solution:'http://example.org/687'}
  });
  assert.deepEqual(Trace.customProblems(JSON.parse(JSON.stringify(saved))),parsed.items);
  saved.details['4/A'].solution='javascript:alert(1)';
  assert.equal(Trace.customProblems(saved)[0].solution,undefined);
});
test('invalid optional values report their original lines without importing their rows',()=>{
  const input=['# 题单','CF4A | -800','CF4B | 2e3','CF4C ||| data:text/plain,hello',
    'CF4D ||| //example.org','CF4E ||| https://','CF4F |||| extra','CF4G ||| https://a:b@example.org','CF4H'];
  const parsed=Trace.parseList(input.join('\n'));
  assert.deepEqual(parsed.errors,[2,3,4,5,6,7,8]);
  assert.deepEqual(parsed.items.map(p=>p.code),['CF4H']);
});
test('the annotated TXT template works unchanged in the website and offline download',()=>{
  const template=fs.readFileSync(require.resolve('../problem-list-template.txt'),'utf8');
  const parsed=Trace.parseList(template);
  assert.deepEqual(parsed.items.map(p=>p.code),['CF4A','CF1195D2','GYM105712E','CF687A','GYM105712L','CF662B']);
  assert.deepEqual(parsed.errors,[]);
  assert.equal(parsed.duplicates,0);
  const html=fs.readFileSync(require.resolve('../CF-Tracker.html'),'utf8');
  const data=html.match(/href="data:text\/plain;charset=utf-8,([^"]+)" download="problem-list-template.txt"/);
  assert.ok(data);
  assert.equal(decodeURIComponent(data[1]).replaceAll('\r',''),template.replaceAll('\r',''));
});
test('JSON and TXT templates create identical lists, including the offline download',()=>{
  const read=file=>fs.readFileSync(require.resolve('../'+file),'utf8');
  const template=read('problem-list-template.json');
  const json=Trace.parseList('\uFEFF'+template);
  assert.equal(json.format,'json');
  assert.equal(json.name,'赛前热身');
  assert.deepEqual(json.errors,[]);
  assert.deepEqual(json.items,Trace.parseList(read('problem-list-template.txt')).items);
  const offline=read('CF-Tracker.html');
  const data=offline.match(/href="data:application\/json;charset=utf-8,([^"]+)" download="problem-list-template.json"/);
  assert.ok(data);
  assert.deepEqual(JSON.parse(decodeURIComponent(data[1])),JSON.parse(template));
});
test('JSON arrays normalize mixed references and preserve only the first entry of a duplicate',()=>{
  const markdown='[CF4A](https://codeforces.com/contest/4/problem/A)';
  assert.equal(Trace.parseList(markdown).format,'txt');
  const parsed=Trace.parseList(JSON.stringify([markdown,'GYM105712E',{id:'4a',rating:800},
    {id:'CF662B',tags:['  图论 ','图论','二分'],solution:'https://example.com/post?x=1&y=2'},
    {id:'CF1195D2',tags:'构造，数学',rating:1600}]));
  assert.deepEqual(parsed.errors,[]);
  assert.equal(parsed.duplicates,1);
  const list=Trace.customList('练习',parsed.items);
  assert.deepEqual(list.keys,['4/A','105712/E','662/B','1195/D2']);
  assert.deepEqual(list.details,{
    '662/B':{tags:['图论','二分'],solution:'https://example.com/post?x=1&y=2'},
    '1195/D2':{tags:['构造','数学'],rating:1600}
  });
  assert.deepEqual(Trace.customList('练习',Trace.parseList('["CF4A","GYM105712E"]').items),
    {name:'练习',keys:['4/A','105712/E']});
});
test('invalid JSON documents and bad fields cannot be mistaken for a valid import',()=>{
  for (const text of ['{"problems":["CF4A",]}','null','[]','{"problems":{}}','{"status":"OK","result":[]}',
    '{"name":4,"problems":["CF4A"]}',JSON.stringify({name:'长'.repeat(51),problems:['CF4A']})]) {
    const parsed=Trace.parseList(text,'json');
    assert.ok(parsed.error);
    assert.equal(parsed.items.length,0);
  }
  const parsed=Trace.parseList(JSON.stringify(['CF4A',null,42,{},['CF4B'],{id:'CF4C',rating:0},
    {id:'CF4D',rating:true},{id:'CF4E',tags:[42]},{id:'CF4F',solution:'javascript:alert(1)'},
    {id:'CF4G',solution:'https://name:password@example.com'},{id:'CF4H',rating:[800]},'not-a-problem']));
  assert.deepEqual(parsed.errors,[2,3,4,5,6,7,8,9,10,11,12]);
  assert.deepEqual(parsed.items.map(p=>p.code),['CF4A']);
});
test('comment and blank lines preserve error locations, repeated links on one line are flagged',()=>{
  const r=Trace.parseList('\uFEFF# CF4A\r\n  # https://codeforces.com/contest/4/problem/A\r\n\r\nCF4A\r\n4a\r\nbad\r\nhttps://codeforces.com/gym/105712/problem/E https://codeforces.com/contest/4/problem/A');
  assert.deepEqual(r.errors,[6,7]);
  assert.equal(r.duplicates,1);
  assert.deepEqual(r.items.map(p=>p.code),['CF4A']);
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

// The API uses one-based offsets and returns the highest submission ID first.
async function sync(rows,previous,requests=[],handle=user) {
  return Trace.historyFor(handle,url=>{
    const params=new URL(url).searchParams;
    const from=Number(params.get('from')), count=Number(params.get('count'));
    requests.push([from,count]);
    return {status:'OK',result:rows.slice(from-1,from-1+count)};
  },()=>{},1000,previous);
}
function records(n) {
  return Array.from({length:n},(_,i)=>submission(n-i,'A'+(n-i),'OK'));
}
function checkSummary(actual,rows) {
  const expected=Trace.summarize(rows);
  for (const group of ['passed','attempted','pending']) {
    assert.deepEqual([...actual[group]].sort(),expected[group].sort());
  }
  assert.deepEqual(Trace.acceptedByDay(actual.solves),Trace.acceptedByDay(expected.solves));
}
test('activity groups distinct ACs per Beijing day, preserving unscored problems and chronological order',()=>{
  const midnight=Date.parse('2026-01-01T00:00:00+08:00')/1000;
  function row(offset,index,verdict='OK',contestId=4){
    return {...submission(10+offset,index,verdict,contestId),creationTimeSeconds:midnight+offset};
  }
  const a=row(0,'A');
  a.problem.name='Watermelon';
  const second=row(6,'A');
  second.problem.rating=800;
  const history=Trace.summarize([second,row(5,'B','TESTING'),row(4,'C','WRONG_ANSWER'),
    row(2,'E','OK',105712),a,row(-1,'A'),submission(1,'D','OK'),row(1e15,'F')]);
  const days=Trace.acceptedByDay(history.solves);
  assert.deepEqual([...days.keys()],['2025-12-31','2026-01-01']);
  assert.deepEqual(days.get('2026-01-01'),[
    {key:'4/A',code:'CF4A',name:'Watermelon',url:'https://codeforces.com/problemset/problem/4/A',rating:800},
    {key:'105712/E',code:'GYM105712E',name:'GYM105712E',url:'https://codeforces.com/gym/105712/problem/E',rating:null}
  ]);
  assert.ok(history.passed.includes('687/D'));
});
test('older caches backfill dates once, then replace the replayed ACs without duplicating older solves',async()=>{
  const rows=records(60);
  rows[0].problem.index='A1';
  rows[1].verdict='TESTING';
  for (const sub of rows) sub.creationTimeSeconds=1700000000+sub.id*86400;
  const legacy=await sync(rows);
  delete legacy.solves;
  delete legacy.checkpoint.recentSolves;
  const requests=[];
  const initial=await sync(rows,legacy,requests);
  assert.equal(initial.solves.length,59);
  rows[0].verdict='WRONG_ANSWER';
  rows[1].verdict='OK';
  rows.unshift({...submission(61,'B','OK'),creationTimeSeconds:1706000000});
  const updated=await sync(rows,initial,requests);
  const unchanged=await sync(rows,updated,requests);
  assert.deepEqual(requests,[[1,1000],[1,50],[1,50]]);
  assert.equal(unchanged.solves.length,60);
  checkSummary(unchanged,rows);
  assert.deepEqual(unchanged.solves,updated.solves);
});
test('first sync reads all pages, then a single short request reuses saved history',async()=>{
  const rows=records(2200), requests=[];
  const initial=await sync(rows,null,requests);
  assert.deepEqual(requests,[[1,1000],[1001,1000],[2001,1000]]);
  assert.equal(initial.checkpoint.added,null);
  const saved=JSON.parse(JSON.stringify(initial));
  const unchanged=await sync(rows,saved,requests,'sample');
  assert.deepEqual(requests.slice(3),[[1,50]]);
  assert.equal(unchanged.checkpoint.added,0);
  checkSummary(unchanged,rows);
  const added=[submission(2300,'E','OK',105712),submission(2260,'Z','WRONG_ANSWER'),...rows];
  const next=await sync(added,unchanged,requests);
  assert.deepEqual(requests.slice(4),[[1,50]]);
  assert.equal(next.checkpoint.added,2);
  checkSummary(next,added);
  const more=records(2240);
  const burst=await sync(more,saved,requests);
  assert.deepEqual(requests.slice(5),[[1,50],[51,50]]);
  assert.equal(burst.checkpoint.added,40);
  checkSummary(burst,more);
  assert.deepEqual(initial,saved);
});
test('incremental pages stop at the old history even with many new submissions and overlap',async()=>{
  const initial=await sync(records(2500));
  const rows=records(3600), offsets=[];
  const result=await Trace.historyFor(user,url=>{
    const params=new URL(url).searchParams;
    const from=Number(params.get('from')), count=Number(params.get('count'));
    offsets.push([from,count]);
    const index=from===1 ? 0 : from-2;
    return {status:'OK',result:rows.slice(index,index+count)};
  },()=>{},1000,initial);
  assert.deepEqual(offsets,[[1,50],[51,1000],[1051,1000]]);
  assert.equal(result.checkpoint.added,1100);
  checkSummary(result,rows);
});
test('recheck recent verdicts and older live submissions without losing an earlier AC',async()=>{
  const rows=records(120);
  rows[0]=submission(120,'A1','OK');
  rows[1].verdict='TESTING';
  rows[2].verdict='WRONG_ANSWER';
  rows[62].verdict='TESTING';
  const initial=await sync(rows);
  rows[0].verdict='WRONG_ANSWER';
  rows[1].verdict='OK';
  rows[2].verdict='OK';
  rows[3].verdict='WRONG_ANSWER';
  rows[62].verdict='TIME_LIMIT_EXCEEDED';
  const updated=await sync(rows,initial);
  assert.equal(updated.checkpoint.added,0);
  checkSummary(updated,rows);
  rows.unshift(submission(121,'A119','WRONG_ANSWER'));
  const requests=[];
  checkSummary(await sync(rows,updated,requests),rows);
  assert.deepEqual(requests,[[1,50]]);
});
test('old and imported summaries, another account or a lost boundary trigger a full rebuild',async()=>{
  const initial=await sync(records(1300));
  const rows=records(1300).filter(s=>s.id!==initial.checkpoint.anchor);
  for(const base of [Trace.summarize([submission(1,'OLD','OK')]),
      {...initial,checkpoint:{...initial.checkpoint,handle:'another'}},initial]) {
    const requests=[];
    const updated=await sync(rows,base,requests);
    assert.equal(updated.checkpoint.added,null);
    assert.equal(requests[0][1],base===initial?50:1000);
    checkSummary(updated,rows);
  }
});
test('an empty first sync can resume and a failed update never changes its last good checkpoint',async()=>{
  const empty=await sync([]);
  const initial=await sync(records(2),empty);
  assert.equal(initial.checkpoint.added,2);
  const before=JSON.stringify(initial);
  const pages=[{status:'OK',result:records(70).slice(0,50)},{status:'FAILED',comment:'limit exceeded'}];
  await assert.rejects(Trace.historyFor(user,()=>pages.shift(),()=>{},1000,initial),/limit exceeded/);
  await assert.rejects(sync([],initial),/为空/);
  assert.equal(JSON.stringify(initial),before);
  const retry=await sync(records(70),initial);
  assert.equal(retry.checkpoint.added,68);
  checkSummary(retry,records(70));
});
