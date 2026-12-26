const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

// Lightweight document double for exercising data flow. It does not test layout.
function load(storage=new Map(),request) {
  const html=source('index.html');
  const nodes=new Map();
  function element() {
    return {value:'',parentElement:{},dataset:{},classList:{toggle(){},add(){},remove(){}},
      style:{setProperty(){}},querySelector(){return null;},setAttribute(){},
      add(option){if(!this.value)this.value=option.value;},replaceChildren(){this.value='';}};
  }
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))nodes.set(id,element());
  const get=id=>{assert.ok(nodes.has(id),'Missing element '+id);return nodes.get(id);};
  const context=vm.createContext({
    document:{getElementById:get,querySelectorAll(){return [];},querySelector:element,addEventListener(){}},
    Option:class{constructor(label,value){this.value=value;}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['daily.js','core.js','app.js'])run(source(file));
  if (request) {
    get('sync').querySelector=()=>get('sync');
    context.request=request;
  }
  return {get,run};
}
test('page initializes from local files and filters by day and topic',()=>{
  const {get,run}=load();
  // The calendar initially opens the latest year, which changes as the catalog grows.
  get('year').value='2026';get('year').onchange();
  assert.ok(get('grid').innerHTML.includes('2026-12-25'));
  assert.equal((get('rows').innerHTML.match(/<tr\b/g)||[]).length,20);
  get('grid').onclick({target:{dataset:{day:'2026-12-25'}}});
  assert.equal(get('result').textContent,'2');
  assert.match(get('rows').innerHTML,/GYM105712E/);
  get('tag').value='构造';get('tag').onchange();
  assert.equal(get('result').textContent,'1');
  get('reset').onclick();
  get('query').value='CF1195D2';get('query').oninput();
  assert.equal(get('result').textContent,'1');
  assert.match(get('rows').innerHTML,/cf1195d2\.md/);
  run("lists.push({name:'<example>',keys:['4/A','105712/E']});openList(1)");
  assert.match(get('rows').innerHTML,/CF4A/);
  assert.doesNotMatch(get('lists').innerHTML,/<example>/);
});
test('rows reflect accepted, attempted and neutral states, including manual changes',()=>{
  const {get,run}=load();
  const states=()=>Array.from(get('rows').innerHTML.matchAll(/<tr data-state="(\w+)">/g),m=>m[1]);
  run("lists.push({name:'Practice',keys:['4/A','4/B','4/C','105712/E']});openList(1)");
  assert.deepEqual(states(),['unknown','unknown','unknown','unknown']);
  run("acceptProfile('test',{passed:['4/A'],attempted:['4/B'],pending:[],synced:1})");
  assert.deepEqual(states(),['done','tried','new','new']);
  const toggle=()=>get('rows').onclick({target:{closest:()=>({dataset:{i:'1'}})}});
  toggle();
  assert.deepEqual(states(),['done','done','new','new']);
  toggle();
  assert.deepEqual(states(),['done','tried','new','new']);
});
test('manual marks survive reload and remain isolated per account',()=>{
  const storage=new Map();
  const {run}=load(storage);
  run("manual.add('105712/E'); saveProfile();update()");
  const reloaded=load(storage);
  assert.equal(reloaded.run("problems.find(p=>p.key==='105712/E').state"),'manual');
  reloaded.run("acceptProfile('test',Trace.summarize([]))");
  assert.equal(reloaded.run("problems.find(p=>p.key==='105712/E').state"),'new');
  assert.equal(reloaded.run("problems.find(p=>p.key==='687/A').state"),'new');
});
test('Gym filters use the saved sync result even when the submission history is empty',()=>{
  const storage=new Map();
  load(storage).run("acceptProfile('test',Trace.summarize([]))");
  const {get}=load(storage);
  get('type').value='gym';get('type').onchange();
  get('query').value='GYM105712E';get('query').oninput();
  get('status').value='new';get('status').onchange();
  assert.match(get('rows').innerHTML,/GYM105712E 未尝试/);
  get('status').value='unknown';get('status').onchange();
  assert.equal(get('result').textContent,'0');
});
test('sync resumes per account across reloads and keeps manual marks on failure and full refresh',async()=>{
  const storage=new Map(), calls=[];
  let fail=false;
  const request=url=>{
    const params=new URL(url).searchParams;
    const handle=params.get('handle');
    calls.push([handle,Number(params.get('count'))]);
    if(fail)throw new Error('offline');
    const index=handle.toLowerCase()==='alice'?'A':'B';
    return {status:'OK',result:[{id:1,problem:{contestId:687,index},author:{members:[{handle}]},verdict:'OK'}]};
  };
  let page=load(storage,request);
  const syncAs=async name=>{
    page.get('handle').value=name;
    await page.get('account').onsubmit({preventDefault(){}});
    return page.get('notice').textContent;
  };
  assert.match(await syncAs('Alice'),/全量同步完成/);
  page.run("manual.add('105712/E');saveProfile()");
  page=load(storage,request);
  assert.match(await syncAs('alice'),/增量同步完成，新增 0 条/);
  assert.match(await syncAs('Bob'),/全量同步完成/);
  assert.equal(page.run("historyData.passed.join()"),'687/B');
  assert.equal(page.run('manual.size'),0);
  fail=true;
  assert.match(await syncAs('Alice'),/同步失败，仍显示 Bob/);
  assert.equal(page.run('handle'),'Bob');
  fail=false;
  assert.match(await syncAs('Alice'),/增量同步完成/);
  assert.equal(page.run("historyData.passed.join()"),'687/A');
  await page.run('syncProfile(handle,true)');
  assert.match(page.get('notice').textContent,/全量同步完成/);
  assert.equal(page.run("manual.has('105712/E')"),true);
  assert.deepEqual(calls,[['Alice',1000],['alice',50],['Bob',1000],['Alice',50],['Alice',50],['Alice',1000]]);
});
