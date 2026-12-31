const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const source=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const pageScripts=html=>Array.from(html.matchAll(/<script defer src="([\w.-]+\.js)(?:\?v=[a-f0-9]+)?"><\/script>/g),m=>m[1]);

test('Pages references the current assets and the offline edition inlines the same scripts and styles',()=>{
  const index=source('index.html'),offline=source('CF-Tracker.html');
  const scripts=pageScripts(index);
  assert.deepEqual(scripts,['daily.js','lingcha.js','house.js','core.js','app.js']);
  for (const name of ['style.css',...scripts]) {
    const body=source(name).replaceAll('\r\n','\n');
    const version=createHash('sha256').update(body).digest('hex').slice(0,12);
    assert.ok(index.includes('"'+name+'?v='+version+'"'),'Rebuild '+name+' with node tools/bundle.mjs');
    assert.ok(offline.replaceAll('\r\n','\n').includes(body.replace(/<\/script/gi,'<\\/script')),name);
  }
  assert.doesNotMatch(offline,/<script [^>]*src=|<link rel="stylesheet"/);
});

// Lightweight document double for exercising data flow. It does not test layout.
function load(storage=new Map(),request) {
  const html=source('index.html');
  const nodes=new Map();
  function element() {
    return {value:'',parentElement:{},dataset:{},classList:{toggle(){},add(){},remove(){}},
      style:{setProperty(){}},querySelector(){return null;},setAttribute(k,v){this[k]=String(v);},
      showModal(){this.open=true;},close(){this.open=false;},scrollIntoView(){},focus(){},isConnected:true,
      getBoundingClientRect(){return {width:250,height:100};},
      children:[],append(child){this.children.push(child);},
      add(option){this.append(option);if(!this.value)this.value=option.value;},
      replaceChildren(...children){this.children=children;this.value='';}};
  }
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))nodes.set(id,element());
  const get=id=>{assert.ok(nodes.has(id),'Missing element '+id);return nodes.get(id);};
  for(const [,id,body] of html.matchAll(/<template id="([^"]+)">([\s\S]*?)<\/template>/g))get(id).innerHTML=body;
  get('paste').placeholder=get('listImport').innerHTML.match(/<textarea[^>]*placeholder="([^"]+)"/)[1];
  const context=vm.createContext({
    window:{addEventListener(){}},URL,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,innerWidth:800,
    document:{getElementById:get,createElement:element,querySelectorAll(){return [];},querySelector:element,addEventListener(){}},
    Option:class{constructor(label,value){this.label=label;this.value=String(value);}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of pageScripts(html))run(source(file));
  if (request) {
    get('sync').querySelector=()=>get('sync');
    context.request=request;
  }
  return {get,run};
}
test('a template file previews before saving, then restores its name, order and existing solves',async()=>{
  const storage=new Map();
  const {get,run}=load(storage);
  run("acceptProfile('sample',{...Trace.emptyHistory(),synced:1,passed:['4/A']})");
  get('import').onclick();
  assert.match(get('content').innerHTML,/href="problem-list-template.txt"/);
  assert.equal(get('create').disabled,true);
  const picker=get('listFile');
  picker.files=[{name:'周末练习.txt',text:async()=>source('problem-list-template.txt')}];
  await picker.onchange();
  assert.equal(get('name').value,'周末练习');
  assert.equal(get('preview').textContent,'6 道题 · 0 行重复');
  assert.equal(get('create').disabled,false);
  assert.equal(run('lists.length'),0);
  get('create').onclick();
  assert.equal(get('modal').open,false);
  const saved=load(storage);
  assert.equal(saved.get('title').textContent,'周末练习');
  assert.equal(saved.run('problems.map(p=>p.key).join()'),'4/A,1195/D2,105712/E,687/A,105712/L,662/B');
  assert.equal(saved.run("problems.filter(done).length"),1);
  assert.match(saved.get('rows').innerHTML,/CF4A.*>800<\/span>.*data-tag="数学".*solution\/CF4A/);
  assert.equal(saved.get('ratingRange').hidden,false);
  assert.equal(saved.get('tag').hidden,false);
  assert.equal(saved.get('solutionHeader').hidden,false);
  saved.get('minRating').value='1200';saved.get('minRating').oninput();
  assert.equal(saved.run('filtered.map(p=>p.code).join()'),'GYM105712E,GYM105712L');
  saved.get('reset').onclick();
  saved.get('tag').value='图论';saved.get('tag').onchange();
  assert.equal(saved.run('filtered.map(p=>p.code).join()'),'CF687A');
  saved.get('reset').onclick();
  saved.get('sortRating').onclick();
  assert.equal(saved.run('filtered.map(p=>p.code).join()'),'CF4A,GYM105712L,GYM105712E,CF1195D2,CF687A,CF662B');
  saved.get('compactMode').onclick();
  const compact=saved.get('compactList').innerHTML;
  assert.match(compact,/CF662B<\/a><a href="https:\/\/www\.luogu\.com\.cn\/problem\/solution\/CF662B"/);
  assert.match(compact,/CF1195D2<\/a><\/li>/);
  assert.match(compact,/GYM105712E<\/a><span class="badge"[^>]+>1600<\/span><\/li>/);
  saved.get('compactSort').value='rating-desc';saved.get('compactSort').onchange();
  assert.equal(saved.run('filtered.map(p=>p.code).join()'),'GYM105712E,GYM105712L,CF4A,CF1195D2,CF687A,CF662B');
  saved.get('compactSort').value='day-asc';saved.get('compactSort').onchange();
  assert.equal(saved.run('filtered[1].code'),'CF1195D2');
});
test('a JSON file fills its name, previews metadata and restores existing progress after reload',async()=>{
  const storage=new Map(),{get,run}=load(storage);
  run("acceptProfile('Alice',{...Trace.emptyHistory(),synced:1,passed:['105712/E']})");
  get('import').onclick();
  assert.match(get('content').innerHTML,/href="problem-list-template.json"/);
  const picker=get('listFile');
  assert.match(picker.accept,/\.json/);
  picker.files=[{name:'热身.JSON',text:async()=>source('problem-list-template.json')}];
  await picker.onchange();
  assert.equal(get('name').value,'赛前热身');
  assert.equal(get('preview').textContent,'JSON · 6 道题 · 0 项重复');
  assert.equal(get('create').disabled,false);
  assert.equal(run('lists.length'),0);
  get('name').value='自选练习';get('name').oninput();
  get('create').onclick();
  const saved=load(storage);
  assert.equal(saved.get('title').textContent,'自选练习');
  assert.match(saved.get('rows').innerHTML,/CF4A.*数学.*solution\/CF4A/);
  saved.get('status').value='done';saved.get('status').onchange();
  assert.equal(saved.get('result').textContent,'1');
  assert.match(saved.get('rows').innerHTML,/GYM105712E.*1600/);
});
test('JSON appends keep the first name and order, report duplicates, and protect drafts on errors',async()=>{
  const {get,run}=load();
  get('import').onclick();
  const picker=get('listFile'),paste=get('paste');
  const upload=async(name,text)=>{
    picker.files=[{name,text:async()=>text}];
    await picker.onchange();
  };
  await upload('练习.json','["CF4A","CF4B"]');
  assert.equal(get('name').value,'练习');
  assert.equal(get('chooseListFile').textContent,'追加 JSON 文件');
  await upload('补充.json','{"name":"其他","problems":[{"id":"CF4A","rating":800},"CF4C"]}');
  assert.equal(get('name').value,'练习');
  assert.equal(get('preview').textContent,'JSON · 3 道题 · 1 项重复');
  const draft=paste.value;
  for (const [name,text] of [['bad.json','{'],['bad.json','[]'],['wrong.txt','CF4D']]) {
    await upload(name,text);
    assert.equal(get('listFileError').hidden,false);
    assert.equal(paste.value,draft);
  }
  get('create').onclick();
  assert.equal(run('lists[0].keys.join()'),'4/A,4/B,4/C');
  assert.equal(run('lists[0].details'),undefined);
});
test('pasted JSON and the editable example validate before creating a list',()=>{
  const {get,run}=load();
  get('import').onclick();
  get('fillJsonExample').onclick();
  const paste=get('paste'),create=get('create');
  assert.equal(JSON.parse(paste.value).problems.length,3);
  assert.equal(create.disabled,false);
  assert.ok(get('fillExample').disabled && get('fillJsonExample').disabled);
  const edit=text=>{paste.value=text;paste.oninput({inputType:'insertFromPaste'});};
  edit('{"name":"新题单","problems":["CF4A",{"id":"CF4B","rating":-1}]}');
  assert.equal(get('name').value,'新题单');
  assert.match(get('preview').textContent,/第 2 项.*难度/);
  assert.equal(create.disabled,true);
  get('name').value='保留这个名字';get('name').oninput();
  edit('{"problems":["CF4A",]}');
  assert.match(get('preview').textContent,/JSON 格式有误/);
  assert.equal(create.disabled,true);
  assert.equal(run('lists.length'),0);
  edit('{"name":"新题单","problems":["CF4A","GYM105712E"]}');
  assert.equal(get('name').value,'保留这个名字');
  assert.equal(create.disabled,false);
  create.onclick();
  assert.equal(get('title').textContent,'保留这个名字');
  assert.equal(get('ratingRange').hidden,true);
  assert.equal(get('tag').hidden,true);
  assert.equal(get('solutionHeader').hidden,true);
});
test('optional columns appear independently and unsafe links cannot be saved',()=>{
  const {get,run}=load();
  get('import').onclick();
  get('name').value='标签测试';
  const paste=get('paste');
  paste.value='CF4A | | | javascript:alert(1)';paste.oninput();
  assert.match(get('preview').textContent,/第 1 行.*题解/);
  assert.equal(get('create').disabled,true);
  paste.value='CF4A | 1.5';paste.oninput();
  assert.match(get('preview').textContent,/第 1 行.*难度/);
  paste.value='CF4A | | <img src=x>,Binary Search\nCF4B';paste.oninput();
  get('create').onclick();
  assert.equal(get('showTags').hidden,false);
  assert.equal(get('solutionHeader').hidden,true);
  assert.equal(get('ratingRange').hidden,true);
  assert.doesNotMatch(get('rows').innerHTML,/<img/);
  assert.match(get('rows').innerHTML,/&lt;img src=x&gt;/);
  get('query').value='binary search';get('query').oninput();
  assert.equal(get('result').textContent,'1');
  run("lists.push(Trace.customList('题解',Trace.parseList('CF4A ||| https://example.com/post').items));openList(2)");
  assert.equal(get('tag').hidden,true);
  assert.equal(get('ratingRange').hidden,true);
  assert.equal(get('solutionHeader').hidden,false);
  get('compactMode').onclick();
  assert.match(get('compactList').innerHTML,/href="https:\/\/example\.com\/post"[^>]*class="solution">题解<\/a>/);
});
test('the inline example is editable and appending files preserves existing work and validates lines',async()=>{
  const {get}=load();
  get('import').onclick();
  get('name').value='自己的题单';
  get('fillExample').onclick();
  assert.equal(get('create').disabled,false);
  assert.equal(get('fillExample').disabled,true);
  assert.equal(get('chooseListFile').textContent,'追加 TXT 文件');
  const paste=get('paste'), picker=get('listFile'), before=paste.value;
  picker.files=[{name:'empty.txt',text:async()=>''}];
  await picker.onchange();
  assert.equal(get('listFileError').hidden,false);
  assert.equal(paste.value,before);
  picker.files=[{name:'more.TXT',text:async()=>'# 补充\nCF4A\nbad'}];
  await picker.onchange();
  assert.equal(get('listFileError').hidden,true);
  assert.equal(get('name').value,'自己的题单');
  assert.equal(get('preview').textContent,'3 道题 · 1 行重复 · 请修正第 6 行');
  assert.equal(get('create').disabled,true);
  paste.value=paste.value.replace('bad','CF662B');paste.oninput();
  assert.equal(get('preview').textContent,'4 道题 · 1 行重复');
  assert.equal(get('create').disabled,false);
});
test('catalog buttons expose progress and keep the active choice and its filters on repeated clicks',()=>{
  const {get,run}=load();
  const buttons=get('lists').children;
  assert.deepEqual(buttons.map(b=>b['aria-label']),[
    '小羊肖恩题单，已通过 0 题，共 '+run('count(preset.length)')+' 题',
    '灵茶山艾府题单，已通过 0 题，共 8,715 题',
    '算法小屋题单，已通过 0 题，共 457 题',
    '合并题单，已通过 0 题，共 '+run('count(merged.length)')+' 题'
  ]);
  assert.equal(get('customLists').hidden,true);
  for(const selected of buttons){
    selected.onclick();
    assert.deepEqual(buttons.filter(b=>b['aria-pressed']==='true'),[selected]);
    get('query').value='CF1194D';get('query').oninput();
    selected.onclick();
    assert.equal(get('query').value,'CF1194D');
    assert.equal(get('result').textContent,'1');
  }
});
test('算法小屋 and merged view filter each Chinese section in the original problem order',()=>{
  const storage=new Map(), {get,run}=load(storage);
  const [daily,,house,merged]=get('lists').children;
  house.onclick();
  assert.equal(load(storage).get('title').textContent,'算法小屋题单');
  assert.equal(get('houseSource').hidden,false);
  assert.equal(get('source').hidden,true);
  assert.equal(get('month').hidden,true);
  assert.equal(get('section').hidden,false);
  assert.equal(get('calendarModes').hidden,false);
  assert.equal(get('section').children.length,20);
  assert.equal(get('section').children[1].label,'异或哈希 · 18 题');
  assert.match(get('rows').innerHTML,/CF154C.*Double Profiles.*2300.*contest\/745054\/problem\/A.*异或哈希 · A/);
  const select=value=>{get('section').value=value;get('section').onchange();};
  for (const button of [house,merged]) {
    button.onclick();
    for (const {id,rows} of run('HOUSE_CF')) {
      select('house-'+id);
      assert.equal(run('filtered.map(p=>p.visibleHouse[0].index).join()'),rows.map(r=>r[0]).join());
      assert.ok(run('filtered.every(p=>p.visibleHouse.length===1 && p.visibleHouse[0].id==='+id+')'));
    }
    select('house-694306');
    assert.match(get('rows').innerHTML,/contest\/694306\/problem\/N/);
    assert.doesNotMatch(get('rows').innerHTML,/contest\/735125\/problem\/ZG|undefined|NaN/);
    get('sortDate').onclick();
    assert.equal(run('filtered[0].code'),'CF786B');
    get('reset').onclick();
  }
  house.onclick();
  select('house-735125');
  get('query').value='GYM735125ZG';get('query').oninput();
  assert.equal(get('result').textContent,'1');
  assert.match(get('rows').innerHTML,/CF786B/);
  get('query').value='snowfall';get('query').oninput();
  assert.equal(get('result').textContent,'1');
  assert.match(get('rows').innerHTML,/group\/5YbeUSYxuA\/contest\/735125\/problem\/A/);
  get('compactMode').onclick();
  assert.match(get('compactList').innerHTML,/GYM735125A/);
  get('random').onclick();
  assert.match(get('randomLink').href,/contest\/735125\/problem\/A$/);
  daily.onclick();
  assert.equal(get('section').hidden,true);
  assert.equal(get('houseSource').hidden,true);
});
test('group and original submissions share progress across sections and manual marks survive reload',()=>{
  const storage=new Map(), {get,run}=load(storage);
  run("acceptProfile('Alice',{...Trace.emptyHistory(),synced:1,passed:['735125/ZG','1194/D'],attempted:['745054/A'],pending:['745054/B']});openList(HOUSE)");
  assert.equal(run("house.filter(p=>p.key==='786/B' && p.state==='ac').length"),2);
  assert.equal(run("house.find(p=>p.key==='1194/D').state"),'ac');
  assert.equal(run('house[0].state'),'tried');
  assert.equal(run('house[1].state'),'unknown');
  assert.equal(get('lists').children[2].children[0].textContent,'3/457');
  get('rows').onclick({target:{closest:()=>({dataset:{i:'0'}})}});
  const next=load(storage);
  assert.equal(next.run('house[0].state'),'manual');
  next.run('openList(MERGED)');
  assert.equal(next.run("merged.find(p=>p.key==='154/C').state"),'manual');
  assert.equal(next.run("merged.filter(p=>p.state==='ac').length"),2);
});
test('all progress badges follow the current profile, deduplicate shared solves and ignore filters',()=>{
  const {get,run}=load();
  const buttons=get('lists').children;
  const totals=['preset','lingcha','house','merged'].map(list=>run('count('+list+'.length)'));
  const check=(...passed)=>assert.deepEqual(buttons.map(b=>b.children[0].textContent),
    passed.map((n,i)=>n+'/'+totals[i]));
  check(0,0,0,0);
  // One Gym problem from Daily, one exclusive to Lingcha, and one shared problem.
  run(`const teaOnly=merged.find(p=>!p.dates.length).key;
    acceptProfile('Alice',{...Trace.emptyHistory(),synced:1,
      passed:['105712/E',teaOnly],attempted:['662/B']})`);
  check(1,1,0,2);
  get('query').value='CF662B';get('query').oninput();
  const toggle=()=>get('rows').onclick({target:{closest:()=>({dataset:{i:'0'}})}});
  toggle();
  check(2,2,0,3);
  toggle();
  check(1,1,0,2);
  toggle();
  run("acceptProfile('Alice',{...historyData,passed:[...historyData.passed,'662/B']})");
  check(2,2,0,3);
  assert.equal(buttons[3]['aria-label'],'合并题单，已通过 3 题，共 '+totals[3]+' 题');
  run("lists.push({name:'Practice',keys:['662/B']});openList(1)");
  check(2,2,0,3);
  run("acceptProfile('Bob',Trace.summarize([]))");
  check(0,0,0,0);
  run("acceptProfile('Alice',Trace.summarize([]))");
  check(1,1,0,1);
});
test('catalogs share progress, preserve custom IDs and show their source links',()=>{
  const storage=new Map();
  const {get,run}=load(storage);
  const [daily,tea,,merged]=get('lists').children;
  assert.equal(get('title').textContent,'小羊肖恩题单');
  get('query').value='CF662B';get('query').oninput();
  get('rows').onclick({target:{closest:()=>({dataset:{i:'0'}})}});
  tea.onclick();
  assert.equal(get('title').textContent,'灵茶山艾府题单');
  assert.equal(get('result').textContent,'8,715');
  assert.equal(get('calendarModes').hidden,false);
  assert.equal(get('month').hidden,true);
  assert.match(get('rows').innerHTML,/CF4A.*800.*training\/465316#problems.*solution\/CF4A/);
  assert.doesNotMatch(get('rows').innerHTML,/undefined|NaN/);
  get('section').value='hot';get('section').onchange();
  assert.equal(get('result').textContent,'1,000');
  assert.equal(run('filtered[0].code'),'CF896C');
  get('section').value='hot-475907';get('section').onchange();
  assert.equal(get('result').textContent,'50');
  get('section').value='465316';get('section').onchange();
  assert.equal(run('filtered[0].code'),'CF4A');
  get('reset').onclick();
  get('status').value='done';get('status').onchange();
  assert.equal(get('result').textContent,'1');
  assert.match(get('rows').innerHTML,/手动通过.*CF662B.*2200/);
  merged.onclick();
  assert.equal(get('title').textContent,'合并题单');
  assert.equal(get('calendarModes').hidden,false);
  assert.equal(get('result').textContent,run('count(preset.length+lingcha.length+house.length-overlap)'));
  assert.equal(get('houseSource').hidden,false);
  assert.equal(load(storage).get('title').textContent,'合并题单');
  for (const [part,test] of [['both','p.day && p.section'],['daily','p.day && !p.section && !p.house'],
    ['tea','p.section && !p.day && !p.house'],['house','p.house && !p.day && !p.section'],
    ['shared','[p.day,p.section,p.house].filter(Boolean).length>=2']]) {
    get('section').value=part;get('section').onchange();
    assert.equal(get('result').textContent,run('count(merged.filter(p=>'+test+').length)'));
  }
  get('reset').onclick();
  assert.equal(run('filtered[0].visibleDate'),run('preset.at(-1).day'));
  assert.equal(get('compactSort').value,'day-desc');
  get('grid').onclick({target:{dataset:{day:'2024-04-19'}}});
  assert.match(get('rows').innerHTML,/手动通过.*CF662B.*2200.*2024-04-19.*github\.com.*luogu\.com\.cn\/problem\/solution\/CF662B/);
  daily.onclick();
  get('query').value='CF662B';get('query').oninput();
  assert.match(get('rows').innerHTML,/手动通过.*CF662B.*2100/);
  run("lists.push({name:'Practice',keys:['662/B']});save('lists',lists);openList(1)");
  daily.onclick();
  const custom=get('customLists');
  assert.equal(custom.hidden,false);
  assert.equal(custom.value,'');
  assert.equal(custom.children[0].disabled,true);
  assert.equal(custom.children[1].label,'Practice · 1 题');
  custom.value='1';custom.onchange();
  assert.equal(get('calendarModes').hidden,true);
  assert.equal(get('customTitle').hidden,false);
  assert.ok(get('lists').children.every(b=>b['aria-pressed']==='false'));
  assert.equal(load(storage).get('title').textContent,'Practice');
  assert.match(get('rows').innerHTML,/手动通过/);
});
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
  assert.equal(get('customLists').children[1].label,'<example> · 2 题');
});
test('difficulty bounds are inclusive, optional, and combine with other filters in both views',()=>{
  const {get,run}=load();
  const min=get('minRating'), max=get('maxRating');
  get('type').value='gym';get('type').onchange();
  const gymCount=get('result').textContent;
  min.value='1650';min.oninput();
  assert.equal(get('result').textContent,run('count(preset.filter(p=>p.gym && p.rating>=1650).length)'));
  max.value='2000';max.oninput();
  assert.equal(run('filtered.every(p=>p.gym && p.visibleRating>=1650 && p.visibleRating<=2000)'),true);
  assert.equal(run('filtered.some(p=>p.visibleRating===2000)'),true);
  get('compactMode').onclick();
  min.value='2000';min.oninput();
  assert.equal(get('result').textContent,run('count(preset.filter(p=>p.gym && p.rating===2000).length)'));
  assert.match(get('compactList').innerHTML,/>2000<\/span>/);
  min.value='';min.oninput();
  assert.equal(get('result').textContent,run('count(preset.filter(p=>p.gym && p.rating<=2000).length)'));
  max.value='';max.oninput();
  assert.equal(get('result').textContent,gymCount);
  get('grid').onclick({target:{dataset:{day:'2026-05-25'}}});
  min.value='1900';min.oninput();
  assert.match(get('compactList').innerHTML,/GYM105873G/);
});
test('difficulty matches the displayed list rating, resets on list changes and hides for custom lists',()=>{
  const {get,run}=load();
  const min=get('minRating'), max=get('maxRating');
  const [daily,tea,,merged]=get('lists').children;
  for (const [button,expected] of [[daily,'0'],[tea,'1'],[merged,'1']]) {
    button.onclick();
    assert.equal(min.value,'');
    assert.equal(max.value,'');
    get('query').value='CF662B';get('query').oninput();
    min.value=max.value='2200';max.oninput();
    assert.equal(get('result').textContent,expected);
  }
  run("lists.push({name:'Practice',keys:['662/B']});openList(1)");
  assert.equal(get('ratingRange').hidden,true);
  assert.equal(get('result').textContent,'1');
  daily.onclick();
  assert.equal(get('ratingRange').hidden,false);
});
test('invalid difficulty ranges explain the error and clear cleanly',()=>{
  const {get,run}=load();
  const min=get('minRating'), max=get('maxRating');
  min.value='2000';max.value='1600';max.oninput();
  assert.equal(get('empty').hidden,false);
  assert.equal(get('random').disabled,true);
  assert.match(get('emptyMessage').textContent,/最低难度不能高于最高难度/);
  assert.equal(min['aria-invalid'],'true');
  min.value='1500';min.oninput();
  assert.equal(max['aria-invalid'],'false');
  assert.equal(get('empty').hidden,true);
  for (const value of ['-1','1000.5','1e3']) {
    min.value=value;min.oninput();
    assert.match(get('emptyMessage').textContent,/非负整数/);
    assert.equal(get('result').textContent,'0');
  }
  get('clearAll').onclick();
  assert.equal(min.value,'');
  assert.equal(max.value,'');
  max.value='0';max.oninput();
  assert.equal(get('emptyMessage').textContent,'没有匹配的题目');
  assert.equal(get('result').textContent,'0');
  get('reset').onclick();
  assert.equal(max.value,'');
  assert.equal(get('result').textContent,run('count(preset.length)'));
});
test('reroll keeps the modal open and draws filtered unfinished problems once per round',()=>{
  const {get,run}=load();
  run(`lists.push(Trace.customList('Practice',Trace.parseList('CF4A | 900\\nCF4B | 1300\\nGYM105712E | 1600\\nCF4C | 1400\\nCF4D | 1800').items));
    openList(1);
    acceptProfile('sample',{...Trace.emptyHistory(),passed:['4/D'],attempted:['4/B'],synced:1});
    Math.random=()=>0;`);
  get('minRating').value='1200';get('minRating').oninput();
  get('random').onclick();
  assert.match(get('content').innerHTML,/换一题/);
  assert.equal(get('reroll').disabled,false);
  assert.equal(get('randomCode').textContent,'CF4B');
  assert.equal(get('randomDetails').textContent,'尝试未过 · 难度 1300');
  assert.equal(get('randomLink').href,'https://codeforces.com/problemset/problem/4/B');
  get('modal').showModal=get('modal').close=()=>assert.fail('reroll must update the open dialog in place');
  get('reroll').onclick();
  assert.equal(get('randomCode').textContent,'GYM105712E');
  assert.equal(get('randomDetails').textContent,'未尝试 · 难度 1600');
  assert.equal(get('randomLink').href,'https://codeforces.com/gym/105712/problem/E');
  get('reroll').onclick();
  assert.equal(get('randomCode').textContent,'CF4C');
  run('Math.random=()=>0.999');
  const round=[];
  for(let i=0;i<3;i++){
    get('reroll').onclick();
    round.push(get('randomCode').textContent);
  }
  assert.notEqual(round[0],'CF4C');
  assert.deepEqual(round.sort(),['CF4B','CF4C','GYM105712E']);
  assert.equal(get('modal').open,true);
  assert.equal(get('minRating').value,'1200');
});
test('previous problem navigates the open dialog without consuming draws or changing the filter',()=>{
  const {get,run}=load();
  run(`lists.push(Trace.customList('Practice',Trace.parseList('CF4A | 800\\nGYM105712E | 1600\\nCF4B | 1300\\nCF4C | 1400\\nCF4D | 1500').items));
    openList(1);
    acceptProfile('sample',{...Trace.emptyHistory(),attempted:['4/B'],synced:1});
    Math.random=()=>0;`);
  get('minRating').value='1200';get('minRating').oninput();
  const previous=get('previousRandom'), next=get('reroll');
  const code=()=>get('randomCode').textContent;
  get('random').onclick();
  assert.match(get('content').innerHTML,/上一题/);
  assert.equal(previous.disabled,true);
  assert.equal(code(),'GYM105712E');
  next.onclick();
  next.onclick();
  assert.equal(code(),'CF4C');
  assert.equal(previous.disabled,false);
  previous.onclick();
  assert.equal(code(),'CF4B');
  assert.equal(get('randomDetails').textContent,'尝试未过 · 难度 1300');
  assert.equal(get('randomLink').href,'https://codeforces.com/problemset/problem/4/B');
  previous.onclick();
  assert.equal(previous.disabled,true);
  assert.equal(code(),'GYM105712E');
  assert.equal(get('randomDetails').textContent,'未尝试 · 难度 1600');
  assert.equal(get('randomLink').href,'https://codeforces.com/gym/105712/problem/E');
  for(const expected of ['CF4B','CF4C','CF4D','GYM105712E']){
    next.onclick();
    assert.equal(code(),expected);
  }
  previous.onclick();
  assert.equal(code(),'CF4D');
  assert.equal(get('modal').open,true);
  assert.equal(get('minRating').value,'1200');
  get('close').onclick();
  get('random').onclick();
  assert.equal(code(),'GYM105712E');
  assert.equal(previous.disabled,false);
  previous.onclick();
  assert.equal(code(),'CF4D');
});
test('random history survives closing, a reload and filter changes, with up-to-date progress',()=>{
  const storage=new Map(), {get,run}=load(storage);
  run(`lists.push({name:'Practice',keys:['4/A','105712/E','4/C']});openList(1);Math.random=()=>0`);
  get('random').onclick();
  assert.equal(get('randomCode').textContent,'CF4A');
  get('close').onclick();
  get('random').onclick();
  assert.equal(get('randomCode').textContent,'GYM105712E');
  get('previousRandom').onclick();
  assert.equal(get('randomCode').textContent,'CF4A');
  get('reroll').onclick();
  assert.equal(get('randomCode').textContent,'GYM105712E');
  get('close').onclick();
  run("manual.add('105712/E');saveProfile();update()");
  const page=load(storage), el=page.get;
  el('query').value='CF4C';el('query').oninput();
  el('random').onclick();
  assert.equal(el('randomCode').textContent,'CF4C');
  assert.equal(el('reroll').disabled,true);
  el('previousRandom').onclick();
  assert.equal(el('randomDetails').textContent,'手动通过');
  assert.equal(el('randomLink').href,'https://codeforces.com/gym/105712/problem/E');
  assert.equal(el('reroll').disabled,false);
  el('previousRandom').onclick();
  assert.equal(el('randomCode').textContent,'CF4A');
  assert.equal(el('previousRandom').disabled,true);
  el('reroll').onclick();el('reroll').onclick();
  assert.equal(el('randomCode').textContent,'CF4C');
  el('close').onclick();el('random').onclick();
  el('previousRandom').onclick();
  assert.equal(el('randomCode').textContent,'GYM105712E');
});
test('draws are isolated by account and list even when custom list positions change',()=>{
  const storage=new Map(), {get,run}=load(storage);
  run(`lists.push({name:'Same',keys:['4/A','4/B']},{name:'Same',keys:['4/A','4/B']});
    openList(2);Math.random=()=>0`);
  get('random').onclick();get('close').onclick();
  run('openList(1)');
  get('random').onclick();
  assert.equal(get('previousRandom').disabled,true);
  get('close').onclick();
  run("openList(2);acceptProfile('alice',Trace.summarize([]))");
  get('random').onclick();
  assert.equal(get('previousRandom').disabled,true);
  get('close').onclick();
  run("lists.shift();save('lists',lists);openList(1)");
  const saved=load(storage);
  saved.get('random').onclick();
  assert.equal(saved.get('randomCode').textContent,'CF4B');
  saved.get('previousRandom').onclick();
  assert.equal(saved.get('randomCode').textContent,'CF4A');
});
test('missing problems are skipped and unavailable storage preserves draws within the page',()=>{
  const storage=new Map(), {get,run}=load(storage);
  run(`lists.push({name:'Practice',keys:['4/A','4/B','4/C','4/D']});openList(1);Math.random=()=>0`);
  get('random').onclick();get('reroll').onclick();get('reroll').onclick();
  run("lists[0].keys.splice(1,1);save('lists',lists)");
  const page=load(storage);
  page.run("Math.random=()=>0;localStorage.setItem=()=>{throw Error('quota')}");
  page.get('random').onclick();
  assert.equal(page.get('randomCode').textContent,'CF4D');
  page.get('close').onclick();page.get('random').onclick();
  for(const code of ['CF4D','CF4C','CF4A']){
    page.get('previousRandom').onclick();
    assert.equal(page.get('randomCode').textContent,code);
  }
  assert.equal(page.get('previousRandom').disabled,true);
  assert.match(page.get('notice').textContent,/暂未保存/);
});
test('reroll handles a single candidate and resets when reopening on passed problems',()=>{
  const {get,run}=load();
  run(`lists.push({name:'Practice',keys:['4/A','4/B','4/C']});openList(1);
    acceptProfile('sample',{...Trace.emptyHistory(),passed:['4/A','4/B'],synced:1})`);
  get('random').onclick();
  assert.equal(get('reroll').disabled,true);
  assert.equal(get('previousRandom').disabled,true);
  assert.equal(get('randomCode').textContent,'CF4C');
  assert.equal(get('randomDetails').textContent,'未尝试 · 只剩一道未通过');
  get('close').onclick();
  get('status').value='done';get('status').onchange();
  get('random').onclick();
  assert.equal(get('reroll').disabled,false);
  const first=get('randomCode').textContent;
  get('reroll').onclick();
  assert.deepEqual([first,get('randomCode').textContent].sort(),['CF4A','CF4B']);
  get('reroll').onclick();
  assert.equal(get('randomCode').textContent,first);
  get('close').onclick();
  get('query').value='CF4A';get('query').oninput();
  get('random').onclick();
  assert.equal(get('reroll').disabled,true);
  assert.equal(get('randomDetails').textContent,'已通过 · 仅此一题');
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
test('compact mode fits 100 problems, remembers the setting and preserves the detailed page across toggles',()=>{
  const storage=new Map(), {get,run}=load(storage);
  const jump=page=>get('pagination').onclick({target:{closest:()=>({dataset:{page}})}});
  const toggle=()=>get('compactMode').onclick();
  assert.equal(get('compactList').hidden,true);
  jump(7);
  const original=get('rows').innerHTML;
  assert.match(get('interval').textContent,/121 – 140/);
  toggle();
  assert.equal(get('compactMode')['aria-pressed'],'true');
  assert.equal(get('detailList').hidden,true);
  assert.equal(get('showTags').hidden,true);
  assert.equal(get('compactSort').hidden,false);
  const html=get('compactList').innerHTML;
  assert.equal((html.match(/<li /g)||[]).length,100);
  assert.equal((html.match(/class="badge"/g)||[]).length,100);
  assert.equal((html.match(/class="code"/g)||[]).length,100);
  assert.doesNotMatch(html,/<button|class="(?:tag|date|state)"|<td/);
  assert.match(get('interval').textContent,/101 – 200/);
  assert.ok(html.includes(run('filtered[120].code')));
  assert.equal(load(storage).get('compactList').hidden,false);
  toggle();
  assert.equal(get('rows').innerHTML,original);
  assert.equal(get('showTags').hidden,false);
  toggle();
  jump(3);
  toggle();
  assert.match(get('interval').textContent,/201 – 220/);
  assert.equal(load(storage).get('compactList').hidden,true);
});
test('compact items share state, filters, sorting and date-specific problem and solution links',()=>{
  const {get,run}=load();
  run("acceptProfile('sample',{...Trace.emptyHistory(),synced:1,passed:[filtered[0].key],attempted:[filtered[1].key]});manual.add(filtered[2].key);update()");
  get('compactMode').onclick();
  const html=()=>get('compactList').innerHTML;
  assert.deepEqual(Array.from(html().matchAll(/<li data-state="(\w+)"/g),m=>m[1]).slice(0,4),['done','tried','done','new']);
  assert.match(html(),/title="手动通过"/);
  get('type').value='gym';get('type').onchange();
  get('compactSort').value='rating-asc';get('compactSort').onchange();
  assert.equal(run("filtered.every((p,i)=>p.gym && (!i || filtered[i-1].rating<=p.rating))"),true);
  get('compactMode').onclick();
  assert.equal(get('sortRating').innerHTML,'难度 ↑');
  assert.equal(get('type').value,'gym');
  get('compactMode').onclick();
  get('grid').onclick({target:{dataset:{day:'2026-05-25'}}});
  assert.match(html(),/codeforces.com\/gym\/105873\/problem\/G/);
  assert.match(html(),/GYM105873G<\/a><span class="badge"[^>]*>1900<\/span><a href="[^"]+2026\/05\/0525\/solution\//);
  get('query').value='missing-problem';get('query').oninput();
  assert.equal(get('empty').hidden,false);
  assert.equal(get('compactList').hidden,true);
  assert.equal(get('pagination').innerHTML,'');
  run("lists.push({name:'Practice',keys:['4/A','105712/E']});openList(1)");
  assert.equal(get('compactSort').hidden,true);
  assert.match(html(),/CF4A.*GYM105712E/);
  assert.doesNotMatch(html(),/undefined|class="badge"|class="solution"/);
});
test('Lingcha progress uses the first Beijing AC date per catalog problem and leaves source metadata intact',()=>{
  const storage=new Map(),{get,run}=load(storage);
  const rows=[
    [Date.parse('2026-01-02T12:00Z')/1000,'4/A','Watermelon',800],
    [Date.parse('2025-12-31T16:00Z')/1000,'4/A','<Watermelon>',800],
    [Date.parse('2025-12-31T16:15Z')/1000,'9/A','Die Roll',800],
    [Date.parse('2025-12-31T15:59Z')/1000,'12/A','Super Agent',800],
    [Date.parse('2026-01-03T12:00Z')/1000,'999999/A','Outside',2400]
  ];
  run("acceptProfile('test',{...Trace.emptyHistory(),synced:1,passed:['4/A','9/A','12/A','999999/A'],solves:"+JSON.stringify(rows)+"});openList(TEA)");
  assert.equal(get('calendarTitle').textContent,'题单进度');
  assert.equal(get('calendarTitle')['aria-pressed'],'true');
  assert.equal(get('customTitle').hidden,true);
  assert.equal(get('calendarPrompt').hidden,true);
  assert.match(get('calendarNote').textContent,/首次通过日.*北京时间/);
  assert.match(get('legend').innerHTML,/0 题.*4\+ 题/);
  assert.match(get('grid').innerHTML,/--cell:#b7affb" data-day="2026-01-01"[^>]*首次通过 2 题/);
  assert.doesNotMatch(get('grid').innerHTML,/data-day="2026-01-0[23]"|data-solved=/);
  const target={dataset:{day:'2026-01-01'},getAttribute:()=>'2026-01-01 · 首次通过 2 题',
    getBoundingClientRect:()=>({left:40,top:180,width:12})};
  get('grid').onmouseover({target});
  assert.match(get('tip').innerHTML,/CF4A · &lt;Watermelon&gt;.*CF9A · Die Roll/);
  assert.doesNotMatch(get('tip').innerHTML,/Outside|<Watermelon>/);
  get('grid').onclick({target});
  assert.equal(get('selection').hidden,false);
  assert.equal(get('result').textContent,'2');
  assert.match(get('rows').innerHTML,/CF4A.*CF800 · 第 1 册.*CF9A/);
  assert.doesNotMatch(get('rows').innerHTML,/2026-01-01/);
  assert.ok(run('filtered.every(p=>!p.dates.length)'));
  get('year').value='2025';get('year').onchange();
  assert.equal(get('selection').hidden,true);
  assert.match(get('grid').innerHTML,/data-day="2025-12-31"[^>]*首次通过 1 题/);
  get('grid').onclick({target:{dataset:{day:'2025-12-31'}}});
  assert.equal(run('filtered[0].code'),'CF12A');
  get('ratingView').onclick();
  assert.equal(get('selection').hidden,true);
  assert.equal(get('year').value,'2026');
  assert.match(get('grid').innerHTML,/data-solved="2026-01-02".*data-solved="2026-01-03"/);
  get('calendarTitle').onclick();
  assert.equal(get('year').value,'2025');
  const again=load(storage);
  assert.match(again.get('grid').innerHTML,/首次通过 2 题/);
  again.run('openList(MERGED)');
  assert.match(again.get('calendarNote').textContent,/小羊肖恩题单的出题日/);
  assert.ok(again.run('calendarDays.size>100 && [...calendarDays.values()].flat().every(p=>p.day)'));
});
test('house progress counts each matching contest slot once and filters group aliases and group-only tasks',()=>{
  const {get,run}=load();
  run(`const ac=(day,id,index)=>({verdict:'OK',problem:{contestId:id,index},creationTimeSeconds:Date.UTC(2026,4,day)/1000});
    acceptProfile('test',Trace.summarize([ac(3,786,'B'),ac(1,735125,'ZG'),ac(1,694306,'N'),
      ac(1,735125,'A'),ac(1,154,'C'),ac(1,4,'A')]));
    manual.add('1225/D');openList(HOUSE)`);
  assert.equal(get('calendarTitle')['aria-pressed'],'true');
  assert.equal(get('lists').children[2].children[0].textContent,'5/457');
  assert.match(get('grid').innerHTML,/--cell:#5848df" data-day="2026-05-01"[^>]*首次通过 4 题/);
  assert.doesNotMatch(get('grid').innerHTML,/data-day="2026-05-03"/);
  const target={dataset:{day:'2026-05-01'},getAttribute:()=>'2026-05-01 · 首次通过 4 题',
    getBoundingClientRect:()=>({left:12,top:150,width:12})};
  get('grid').onmouseover({target});
  assert.match(get('tip').innerHTML,/Double Profiles.*contest\/735125\/problem\/A.*Snowfall Statistics.*线段树 · ZG.*最短路（Dijkstra） · N/);
  assert.doesNotMatch(get('tip').innerHTML,/CF4A|CF1225D/);
  get('grid').onclick({target});
  assert.equal(get('result').textContent,'4');
  assert.equal(run("filtered.filter(p=>p.code==='CF786B').length"),2);
  get('section').value='house-694306';get('section').onchange();
  assert.equal(get('result').textContent,'1');
  assert.match(get('rows').innerHTML,/CF786B.*最短路（Dijkstra） · N/);
  get('grid').onclick({target});
  assert.equal(get('result').textContent,'457');
  get('ratingView').onclick();
  assert.match(get('grid').innerHTML,/data-solved="2026-05-03"/);
  run('openList(TEA)');
  assert.equal(get('ratingView')['aria-pressed'],'true');
  get('calendarTitle').onclick();
  assert.equal(run("calendarDays.get('2026-05-01').filter(p=>p.key==='4/A').length"),1);
  run("acceptProfile('another',Trace.summarize([]))");
  assert.doesNotMatch(get('grid').innerHTML,/data-day=/);
  assert.match(get('calendarNote').textContent,/本题单暂无/);
});
test('both undated preset calendars offer sync before any record and request missing timestamps on old profiles',()=>{
  const {get,run}=load();
  for (const id of ['TEA','HOUSE']) {
    run('openList('+id+')');
    assert.equal(get('calendarModes').hidden,false);
    assert.equal(get('calendarTitle').textContent,'题单进度');
    assert.equal(get('calendarPrompt').hidden,false);
    assert.match(get('promptText').textContent,/同步 Codeforces/);
    get('ratingView').onclick();
    assert.equal(get('ratingView')['aria-pressed'],'true');
    get('calendarTitle').onclick();
  }
  run("acceptProfile('old',{passed:['4/A'],attempted:[],pending:[],synced:1})");
  assert.match(get('promptText').textContent,/旧记录/);
  run("acceptProfile('old',Trace.summarize([]))");
  assert.equal(get('calendarPrompt').hidden,true);
  assert.match(get('calendarNote').textContent,/暂无/);
});
test('rating heatmap shows daily maximum and clickable ACs from the whole account, independently of list filters',()=>{
  const storage=new Map(),{get,run}=load(storage);
  const ac=(index,name,rating,when)=>({verdict:'OK',problem:{contestId:2230,index,name,rating},
    creationTimeSeconds:Date.parse(when+'+08:00')/1000});
  const rows=[ac('C','Arrange the Numbers in a Circle',1300,'2026-05-18T23:08'),
    ac('B','Digit String',1000,'2026-05-18T22:46'),ac('A','Optimal Purchase',800,'2026-05-18T22:37'),
    ac('D','<b>&',null,'2020-02-29T12:00')];
  run("acceptProfile('sample',Trace.summarize("+JSON.stringify(rows)+"))");
  get('year').value='2026';get('year').onchange();
  assert.match(get('grid').innerHTML,/--cell:#e5e9f1" data-day="2026-12-25"/);
  get('grid').onclick({target:{dataset:{day:'2026-12-25'}}});
  get('ratingView').onclick();
  assert.equal(get('selection').hidden,true);
  assert.match(get('grid').innerHTML,/--cell:#77df82" data-solved="2026-05-18" aria-label="2026-05-18 · 通过 3 题 · 最高难度 1300"/);
  assert.doesNotMatch(get('grid').innerHTML,/data-day=/);
  const target={dataset:{solved:'2026-05-18'},getBoundingClientRect:()=>({left:0,top:180,width:12})};
  get('grid').onmouseover({target});
  assert.equal(get('tip').hidden,false);
  assert.equal(get('tip').style.left,'8px');
  assert.match(get('tip').innerHTML,/Optimal Purchase \(800\).*Digit String \(1000\).*Arrange the Numbers in a Circle \(1300\)/);
  assert.match(get('tip').innerHTML,/https:\/\/codeforces.com\/problemset\/problem\/2230\/C/);
  get('grid').onclick({target});
  assert.equal(get('tip').hidden,true);
  assert.ok(get('modal').open);
  assert.match(get('content').innerHTML,/Digit String/);
  assert.equal(run('day'),'');
  get('year').value='2020';get('year').onchange();
  assert.match(get('grid').innerHTML,/repeating-linear-gradient[^"]+" data-solved="2020-02-29"/);
  assert.equal((get('grid').innerHTML.match(/class="cell"/g)||[]).length,366);
  get('grid').onclick({target:{dataset:{solved:'2020-02-29'}}});
  assert.match(get('content').innerHTML,/&lt;b&gt;&amp; \(暂无评分\)/);
  assert.match(load(storage).get('grid').innerHTML,/data-solved="2026-05-18"/);
  get('calendarTitle').onclick();
  assert.equal(get('year').value,'2026');
  get('ratingView').onclick();
  assert.equal(get('year').value,'2020');
  run("acceptProfile('other',Trace.summarize([]))");
  assert.doesNotMatch(get('grid').innerHTML,/data-solved=/);
});
test('unrated Gym solves use the latest Daily CF estimate without changing saved submissions',()=>{
  const storage=new Map(),{get,run}=load(storage);
  const ac=(day,contestId,index,rating)=>({verdict:'OK',problem:{contestId,index,rating},
    creationTimeSeconds:Date.UTC(2026,4,day)/1000});
  const rows=[ac(1,105712,'E'),ac(1,4,'A',800),ac(2,105873,'G'),
    ac(3,105712,'E',1200),ac(4,1195,'D2'),ac(4,999999,'E'),
    ac(5,105712,'E'),ac(5,4,'B',1600),ac(6,105712,'E'),ac(6,4,'C',2400)];
  run("acceptProfile('sample',Trace.summarize("+JSON.stringify(rows)+"))");
  get('ratingView').onclick();
  const grid=get('grid').innerHTML;
  assert.match(grid,/--cell:#a2a5ff" data-solved="2026-05-01"[^>]*最高难度 1600（估）/);
  assert.match(grid,/data-solved="2026-05-02"[^>]*最高难度 1800（估）/);
  assert.match(grid,/--cell:#77df82" data-solved="2026-05-03"[^>]*最高难度 1200"/);
  assert.match(grid,/data-solved="2026-05-04"[^>]*暂无评分/);
  assert.match(grid,/data-solved="2026-05-05"[^>]*最高难度 1600"/);
  assert.match(grid,/data-solved="2026-05-06"[^>]*最高难度 2400"/);
  const target={dataset:{solved:'2026-05-01'},getBoundingClientRect:()=>({left:0,top:180,width:12})};
  get('grid').onmouseover({target});
  assert.match(get('tip').innerHTML,/--cell:#a2a5ff".*GYM105712E \(1600 · Daily CF 估分\)/);
  get('grid').onclick({target:{dataset:{solved:'2026-05-03'}}});
  assert.match(get('content').innerHTML,/GYM105712E \(1200\)/);
  assert.doesNotMatch(get('content').innerHTML,/估分/);
  const reloaded=load(storage);
  assert.equal(reloaded.run('historyData.solves[0][3]'),null);
  reloaded.run("lists.push({name:'Custom',keys:['4/A']});openList(1)");
  assert.match(reloaded.get('grid').innerHTML,/data-solved="2026-05-01"[^>]*最高难度 1600（估）/);
});
test('rating bands use the highest available rating even on mixed days',()=>{
  const {run}=load();
  const colors=['#b9bec9','#77df82','#60d5bb','#a2a5ff','#ea83ef','#ffc176','#ff797f'];
  for(const [i,rating] of [800,1200,1400,1600,1900,2100,2400].entries()) {
    run("solvesByDay.set('day',[{rating:"+rating+"},{rating:null},{rating:800}])");
    assert.equal(run("ratingCell('day').color"),colors[i]);
    if(i) assert.equal(run('band('+(rating-1)+')[1]'),colors[i-1]);
  }
});
test('heatmap distinguishes missing history and old profiles from a successful empty sync',async()=>{
  const {get,run}=load(new Map(),()=>({status:'OK',result:[]}));
  get('ratingView').onclick();
  assert.equal(get('calendarPrompt').hidden,false);
  assert.match(get('promptText').textContent,/同步 Codeforces/);
  run("acceptProfile('test',{passed:[],attempted:[],pending:[],synced:1})");
  assert.match(get('promptText').textContent,/旧记录/);
  await get('fillCalendar').onclick();
  assert.equal(get('calendarPrompt').hidden,true);
  assert.match(get('calendarNote').textContent,/暂无/);
  assert.match(get('notice').textContent,/全量同步完成/);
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
