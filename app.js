'use strict';
const $ = id => document.getElementById(id);
const paths = {
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.1',
  external:'M14 4h6v6m0-6L10 14m0-10H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  github:'M9 22v-3c-4 .8-4-2-6-2m12 5v-4a3.4 3.4 0 0 0-1-2.5c3.5-.4 7-1.7 7-7a5.6 5.6 0 0 0-1.5-4A5 5 0 0 0 19 1s-1.5-.4-4 1.3a14 14 0 0 0-6 0C6.5.6 5 1 5 1a5 5 0 0 0-.5 3.5A5.6 5.6 0 0 0 3 8.5c0 5.3 3.5 6.6 7 7A3.4 3.4 0 0 0 9 18',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2c0-6 16-6 16 0v2',
  sync:'M21 4v6h-6M3 20v-6h6M4 9a8 8 0 0 1 14-3l3 4M3 14l3 4a8 8 0 0 0 14-3',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  list:'M9 6h12M9 12h12M9 18h12M2 5l1.5 1.5L6 4m-4 7 1.5 1.5L6 10m-4 7 1.5 1.5L6 16',
  tiles:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  back:'M19 12H5m6-6-6 6 6 6',
  shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
  sort:'M8 20V4M4 8l4-4 4 4m4-4v16m-4-4 4 4 4-4',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14', x:'M6 6l12 12M6 18 18 6',
  unknown:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9.5 9a2.5 2.5 0 1 1 4 2c-1.5 1-1.5 1.5-1.5 2.5m0 3v.1',
  ac:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-14 0 3 3 5-6',
  tried:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v5l3 2',
  new:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0'
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="'+paths[name]+'"/></svg>';
function renderIcons(root) {
  root.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
}
renderIcons(document);
document.querySelectorAll('template').forEach(t=>renderIcons(t.content));
const escaped = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const count = Trace.number;
const labels = {done:'已通过',ac:'已通过',manual:'手动通过',tried:'尝试未过',new:'未尝试',unknown:'待确认'};
const colors = {done:'#5a4ae6',tried:'#eba750',new:'#94a4bd',unknown:'#e5e9f2'};
const isPassed = state => state==='ac' || state==='manual';
const done = p => isPassed(p.state);
const progressState = p => done(p) ? 'done' : p.state;
const preset = Trace.preset(DAILY_CF);
const lingcha = Trace.lingcha(LINGCHA);
const house = Trace.house(HOUSE_CF);
const groupProblems = new Map(house.map(p=>[p.house[0].key,p]));
const canonical = key => groupProblems.get(key)?.key ?? key;
const merged = Trace.mergePresets(preset,lingcha,house);
// Keep 0 and positive IDs compatible with previously saved custom lists.
const DAILY=0, TEA=-1, MERGED=-2, HOUSE=-3;
const catalogs = new Map([
  [DAILY,{name:'小羊肖恩题单',items:preset}],
  [TEA,{name:'灵茶山艾府题单',items:lingcha}],
  [HOUSE,{name:'算法小屋题单',items:house}],
  [MERGED,{name:'合并题单',items:merged}]
]);
const overlap=preset.length+lingcha.length+house.length-merged.length;
const hasDaily=()=>active===DAILY || active===MERGED;
const usesFirstPass=()=>active===TEA || active===HOUSE;
// Resolve estimates from the latest catalog, keeping saved CF ratings untouched.
const gymEstimates = new Map(preset.filter(p=>p.gym).map(p=>[p.key,p.rating]));
const solveRating = p => p.rating ?? gymEstimates.get(p.key);
let day = '', sort = 'day', ascending = false, filtered = [], problems = [];
let columns;
const calendarDays = new Map();
const firstPasses = new Map();
let solvesByDay = new Map(), busy = false, nextRequest = 0;
const storageKey = 'problem-list-trace:1:';
function notice(message='',error=false) {
  $('notice').hidden = !message;
  $('notice').className = error ? 'error' : '';
  $('notice').textContent = message;
}
function read(key,fallback) {
  try { return JSON.parse(localStorage.getItem(storageKey+key)) ?? fallback; }
  catch { notice('本机存储不可用，当前进度只能临时保留。',true); return fallback; }
}
function save(key,value) {
  try { localStorage.setItem(storageKey+key,JSON.stringify(value)); return true; }
  catch { notice('浏览器存储不可用或空间不足，最新改动暂未保存。',true); return false; }
}
const lists = read('lists',[]);
let compact = read('compact',false);
const pageSize = () => compact ? 100 : 20;
// Track a problem index so switching page sizes keeps the same problem in view.
let pageAnchor = 0;
let calendarMode = read('calendarMode','list');
let calendarYears = {};
let active = read('active',0);
let handle = read('handle','');
let historyData, manual;
function profileKey(name=handle) { return 'profile:'+name.toLowerCase(); }
function setHistory(data) {
  historyData=data;
  solvesByDay=Trace.acceptedByDay(data.solves,groupProblems);
  firstPasses.clear();
  // acceptedByDay orders solves chronologically and resolves group aliases.
  for (const [date,solves] of solvesByDay) {
    for (const {key,name} of solves) {
      if (!firstPasses.has(key)) firstPasses.set(key,{date,name});
    }
  }
}
function loadProfile() {
  const profile = read(profileKey(),{});
  setHistory(profile.history || Trace.emptyHistory());
  calendarYears={};
  day='';
  manual = new Set((profile.manual || []).map(canonical));
  $('handle').value = handle;
}
function saveProfile() {
  return save(profileKey(),{history:historyData,manual:[...manual]}) && save('handle',handle);
}
const drawLimit=500;
const unsavedDraws=new Map();
function drawHistory() {
  const list=lists[active-1];
  // Custom list indices shift when an earlier list is deleted.
  if (list && !list.drawId) {
    list.drawId=crypto.getRandomValues(new Uint32Array(4)).join('-');
    save('lists',lists);
  }
  const key='draws:'+(list?.drawId ?? active), account=profileKey();
  const records=unsavedDraws.get(key) ?? read(key,{});
  const saved=records[account];
  const keys=Array.isArray(saved?.keys)?saved.keys.slice(-drawLimit):[];
  // Resolve only keys that still exist, using the current list's links and progress.
  const drawKey=p=>active===HOUSE ? p.house[0].key : p.key;
  const byKey=new Map(problems.map(p=>[drawKey(p),p]));
  const draws=[];
  for (const key of keys) {
    const p=byKey.get(key);
    if (p && p!==draws.at(-1)) draws.push(p);
  }
  const intact=draws.length===keys.length;
  const index=intact && Number.isInteger(saved?.index) && draws[saved.index] ? saved.index : draws.length-1;
  const roundSize=intact && Number.isInteger(saved?.roundSize) && saved.roundSize>0 ? saved.roundSize : draws.length;
  function remember(position,size) {
    const start=Math.max(0,draws.length-drawLimit);
    const entry={keys:draws.slice(start).map(drawKey),index:Math.max(0,position-start),roundSize:Math.min(size,drawLimit)};
    const updated={...records,[account]:entry};
    if (save(key,updated)) unsavedDraws.delete(key);
    else unsavedDraws.set(key,updated);
  }
  return {draws,index,roundSize,remember};
}
const inputs = ['status','type','tag','month','section'];
const minRating=$('minRating'), maxRating=$('maxRating');
function select(id,label,values) {
  const el = $(id);
  el.replaceChildren(new Option(label,''));
  for (const v of values) el.add(new Option(v,v));
}
function openList(index) {
  active = catalogs.has(index) || lists[index-1] ? index : DAILY;
  save('active',active);
  const list = lists[active-1];
  const hasTea=active===TEA || active===MERGED;
  const hasHouse=active===HOUSE || active===MERGED;
  problems = list ? Trace.customProblems(list) : catalogs.get(active).items;
  columns={
    rating:!list || problems.some(p=>p.rating),
    tags:!list || problems.some(p=>p.tags.length),
    solution:!list || problems.some(p=>p.solution)
  };
  $('title').textContent = list?.name || catalogs.get(active).name;
  $('source').hidden = !hasDaily();
  $('lingSource').hidden = !hasTea;
  $('houseSource').hidden = !hasHouse;
  $('housePending').hidden = active!==HOUSE;
  $('query').placeholder=hasHouse?'题号、题名或标签':'搜索题号或算法标签';
  $('query').setAttribute('aria-label',$('query').placeholder);
  $('range').textContent = list ? '自定义题单 · 保存在本机' :
    active===TEA ? '按难度分册 · 册内按洛谷通过人数排序' :
    active===HOUSE ? HOUSE_CF.length+' 个分册 · 按比赛题序排列' :
    active===MERGED ? '已合并 '+count(overlap)+' 道重复题' :
    preset[0].day.replaceAll('-','.')+' – '+preset.at(-1).day.replaceAll('-','.');
  for(const [id,catalog] of catalogs) catalog.button.setAttribute('aria-pressed',id===active);
  const custom=$('customLists');
  custom.hidden=!lists.length;
  if(lists.length){
    const prompt=new Option('自定义题单 ('+lists.length+')','');
    prompt.disabled=true;
    custom.replaceChildren(prompt);
    lists.forEach((l,i)=>custom.add(new Option(l.name+' · '+count(l.keys.length)+' 题',i+1)));
    custom.value=list?String(active):'';
    custom.classList.toggle('selected',!!list);
  }
  $('calendarModes').hidden = !!list;
  $('customTitle').hidden = !list;
  $('tag').hidden=$('tagHeader').hidden=!columns.tags;
  $('ratingRange').hidden=!columns.rating;
  $('solutionHeader').hidden=!columns.solution;
  $('type').hidden=active===TEA || active===HOUSE;
  $('month').hidden=!hasDaily();
  $('section').hidden=!hasTea && !hasHouse;
  if(hasTea || hasHouse) {
    const el=$('section');
    el.replaceChildren(new Option(active===MERGED?'全部来源':'全部分册',''));
    if(active===MERGED) {
      for(const [value,label] of [['shared','多单共有'],['both','小羊与灵茶共有'],['daily','仅小羊肖恩'],['tea','仅灵茶山艾府'],['house','仅算法小屋'],['house-all','算法小屋全部分册']])
        el.add(new Option(label,value));
    }
    if (hasHouse) {
      for (const {id,name,rows} of HOUSE_CF)
        el.add(new Option(name+' · '+rows.length+' 题','house-'+id));
    }
    if (hasTea) {
      el.add(new Option('2400+ 热门题','hot'));
      for (const [id,rating,part] of LINGCHA.sections)
        el.add(new Option((rating?'CF'+rating:'热门')+' · 第 '+part+' 册',(rating?'':'hot-')+id));
    }
  }
  $('sortDate').parentElement.hidden=!!list;
  $('sortRating').parentElement.hidden=!columns.rating;
  const classes=document.querySelector('.problems').classList;
  classes.toggle('custom',!!list);
  classes.toggle('noRating',!columns.rating);
  classes.toggle('codesOnly',!columns.rating && !columns.solution);
  classes.toggle('plain',!columns.rating && !columns.solution && !columns.tags);
  classes.toggle('merged',active===MERGED);
  classes.toggle('house',active===HOUSE);
  select('tag','全部标签',[...new Set(problems.flatMap(p=>p.tags))].sort((a,b)=>a.localeCompare(b,'zh-CN')));
  select('month','全部月份',[...new Set(problems.flatMap(p=>p.dates.map(d=>d.slice(0,7))))].sort().reverse());
  sort='day'; ascending=active===TEA || active===HOUSE || !!list;
  clearFilters();
  update();
}
function updateCatalogProgress(classify,activeDone) {
  for(const {name,items,button,badge} of catalogs.values()) {
    // Only the open list has fresh row states. Classify the other lists against the same profile.
    const solved=items===problems ? activeDone :
      items.reduce((n,p)=>isPassed(classify(p)) ? n+1 : n,0);
    const passed=count(solved), total=count(items.length);
    badge.textContent=passed+'/'+total;
    button.setAttribute('aria-label',name+'，已通过 '+passed+' 题，共 '+total+' 题');
  }
}
function update() {
  const classify = Trace.classifier(historyData,manual,canonical);
  const stats = {done:0,tried:0,new:0,unknown:0};
  calendarDays.clear();
  const byPass=usesFirstPass();
  function addDay(date,p) {
    if (!calendarDays.has(date)) calendarDays.set(date,[]);
    calendarDays.get(date).push(p);
  }
  for (const p of problems) {
    p.state = classify(p);
    stats[progressState(p)]++;
    if (byPass) {
      const pass=firstPasses.get(p.key);
      if (pass) addDay(pass.date,p);
    } else for (const date of p.dates) addDay(date,p);
  }
  updateCatalogProgress(classify,stats.done);
  const percent = 100*stats.done/problems.length;
  $('percent').textContent = percent>0 && percent<0.1 ? '<0.1%' : +(percent.toFixed(1))+'%';
  $('total').textContent = '共 '+count(problems.length)+' 题';
  let offset=0;
  $('ring').style.background='conic-gradient('+Object.keys(stats).map(s=>{
    const start=offset;offset+=stats[s]*100/problems.length;
    return colors[s]+' '+start+'% '+offset+'%';
  }).join(',')+')';
  $('counts').innerHTML=Object.keys(stats).map(s=>'<button data-state="'+s+'"><span><i class="dot" style="--dot:'+colors[s]+'"></i>'+labels[s]+'</span><b>'+count(stats[s])+'</b></button>').join('');
  $('identity').textContent = (handle || '本地访客')+' · '+(historyData.synced?
    new Date(historyData.synced).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+' 更新':'尚未同步');
  drawCalendar();
  filter();
}
const ratingBands = [
  [0,'#b9bec9','#64748b'],[1200,'#77df82','#148454'],[1400,'#60d5bb','#05898d'],
  [1600,'#a2a5ff','#315ece'],[1900,'#ea83ef','#9647c7'],[2100,'#ffc176','#be6806'],[2400,'#ff797f','#d64053']
];
const band = rating => ratingBands.findLast(([lower])=>rating>=lower);
const unrated = 'repeating-linear-gradient(135deg,#d3dbea 0 3px,#f1f4f9 3px 5px)';
const swatch = (color,label) => '<i style="--cell:'+color+'" title="'+label+'" aria-label="'+label+'"></i>';
function ratingLegend() {
  return swatch(unrated,'暂无评分')+'暂无评分 <span>&lt;1200</span>'+ratingBands.map(([min,color],i)=>{
    const next=ratingBands[i+1];
    const range=!min?'低于 '+next[0]:next?min+'–'+(next[0]-1):min+'+';
    return swatch(color,range);
  }).join('')+'2400+';
}
function ratingCell(iso) {
  const solves=solvesByDay.get(iso);
  if (!solves) return {color:'#edf0f6'};
  const max=solves.reduce((v,p)=>Math.max(v,solveRating(p)||0),0);
  const estimated=max && !solves.some(p=>p.rating===max);
  const difficulty=max?'最高难度 '+max+(estimated?'（估）':''):'暂无评分';
  return {color:max?band(max)[1]:unrated, label:'通过 '+solves.length+' 题 · '+difficulty};
}
const palette = ['#e5e9f1','#dcd9ff','#b7affb','#8b7df4','#5848df'];
function progressLegend() {
  return '0 题'+palette.map((color,n)=>swatch(color,n===4?'4 题及以上':n+' 题')).join('')+'4+ 题';
}
function listCell(iso,synced) {
  const arr=calendarDays.get(iso);
  if (usesFirstPass()) {
    const n=arr?.length || 0;
    return {color:palette[Math.min(n,4)],label:n?'首次通过 '+n+' 题':''};
  }
  if (!arr) return {color:'#f6f7fb'};
  if (synced) {
    const ac=arr.filter(done).length;
    return {color:palette[Math.ceil(ac/arr.length*4)], label:'已通过 '+ac+' / '+arr.length};
  }
  const ratings=arr.map(p=>p.entries[iso].rating);
  const avg=ratings.reduce((v,r)=>v+r,0)/arr.length;
  return {color:palette[avg<1650?1:avg<1800?2:avg<1950?3:4],label:ratings.join(' / ')+' 分'};
}
// Remember the selected year independently for each undated catalog.
const calendarKey = () => active>0 || calendarMode==='cf' ? 'cf' : usesFirstPass() ? 'progress'+active : 'list';
function drawCalendar() {
  hideTip();
  const mode=calendarKey(), cf=mode==='cf', byPass=!cf && usesFirstPass();
  const synced = !!historyData.synced || manual.size>0;
  $('calendarTitle').textContent = synced || usesFirstPass() ? '题单进度':'题单难度';
  $('calendarTitle').setAttribute('aria-pressed',!cf);
  $('ratingView').setAttribute('aria-pressed',cf);
  const prompt=(cf || byPass) && (!historyData.synced || !Array.isArray(historyData.solves));
  $('calendarPrompt').hidden=!prompt;
  $('calScroll').hidden=$('year').hidden=$('legend').hidden=prompt;
  $('calendarNote').textContent=cf?'按通过日最高难度 · 北京时间':synced?'按出题日统计 · 点击查看':'按出题日平均难度 · 点击查看';
  if (byPass) $('calendarNote').textContent='按首次通过日统计 · 北京时间 · 点击筛选';
  if (!cf && active===MERGED) $('calendarNote').textContent='仅统计小羊肖恩题单的出题日 · 点击查看';
  if (prompt) {
    $('grid').innerHTML='';
    $('promptText').textContent=historyData.synced?'旧记录缺少通过时间，完整同步一次即可补齐。':
      byPass?'同步 Codeforces 账号后可查看这份题单每天首次通过的题目。':'同步 Codeforces 账号后可查看每天通过的题目。';
    $('fillCalendar').textContent=handle?'同步 '+handle:'填写用户名';
    return;
  }
  if (cf && !solvesByDay.size) $('calendarNote').textContent='暂无带日期的通过记录';
  if (byPass && !calendarDays.size) $('calendarNote').textContent='本题单暂无带日期的通过记录';
  const days=cf?solvesByDay:calendarDays;
  const years=[...new Set(Array.from(days.keys(),d=>d.slice(0,4)))].sort().reverse();
  if (!years.length) years.push(Trace.beijingDate(Date.now()/1000).slice(0,4));
  $('year').replaceChildren();
  for (const y of years) $('year').add(new Option(y+' 年',y));
  if (years.includes(calendarYears[mode])) $('year').value=calendarYears[mode];
  const year=Number($('year').value);
  $('legend').innerHTML=cf?ratingLegend():byPass?progressLegend():(synced?'未完成':'低难度')+
    palette.slice(synced?0:1).map(c=>'<i style="--cell:'+c+'"></i>').join('')+(synced?'全通过':'高难度');
  const start = Date.UTC(year,0,1),end=Date.UTC(year+1,0,1);
  const shift=(new Date(start).getUTCDay()+6)%7;
  const grid=$('grid');
  const col = i=>Math.floor((i+shift)/7)+2;
  grid.style.setProperty('--weeks',col((end-start)/86400000-1)-1);
  let html = ['一','三','五','日'].map((d,i)=>'<span class="weekday" style="grid-area:'+(i*2+2)+' / 1">'+d+'</span>').join('');
  let lastDate;
  for (let i=0;start+i*86400000<end;i++) {
    const date=new Date(start+i*86400000), iso=date.toISOString().slice(0,10);
    const pos=col(i);
    if (date.getUTCDate()===1) html+='<span class="month" style="grid-area:1 / '+pos+' / 2 / span 3">'+(date.getUTCMonth()+1)+'月</span>';
    const {color,label}=cf?ratingCell(iso):listCell(iso,synced);
    if (label) lastDate=iso;
    const style='grid-area:'+((i+shift)%7+2)+' / '+pos+';--cell:'+color;
    if (!label) html+='<span class="cell" style="'+style+'"></span>';
    else html+='<button class="cell" style="'+style+'" data-'+(cf?'solved':'day')+'="'+iso+'" aria-label="'+iso+' · '+label+'"></button>';
  }
  grid.innerHTML=html;
  // On a narrow screen, open near the latest entry instead of an empty December.
  const scroll=$('calScroll');
  const view=mode+year+lastDate;
  if (scroll.dataset.view!==view) {
    scroll.dataset.view=view;
    const last=grid.querySelector('[data-'+(cf?'solved':'day')+'="'+lastDate+'"]');
    scroll.scrollLeft=last?last.offsetLeft-scroll.clientWidth+52:0;
  }
}
function clearFilters() {
  // Leaving a section restores the newest-first order for dated problems.
  if(active===MERGED && sort==='day' && sectionOrder()) ascending=false;
  $('query').value=minRating.value=maxRating.value='';
  inputs.forEach(id=>$(id).value='');
  day='';
}
function matchesSection(p,value) {
  if (!value) return true;
  if (value==='shared') return !!((p.section && p.day) || (p.house && (p.section || p.day)));
  if (value==='both') return !!(p.section && p.day);
  if (value==='daily') return p.day && !p.section && !p.house;
  if (value==='tea') return p.section && !p.day && !p.house;
  if (value==='house') return p.house && !p.day && !p.section;
  if (value.startsWith('house-')) return !!p.visibleHouse?.length;
  if (value==='hot') return !!p.hot;
  return value.startsWith('hot-') ? p.hot?.id===Number(value.slice(4)) : p.section?.id===Number(value);
}
function sectionOrder() {
  const source=$('section').value;
  return active===TEA || active===HOUSE || (active===MERGED && !!source && source!=='daily' && source!=='shared');
}
function ratingBounds() {
  const min=minRating.value==='' ? null : Number(minRating.value);
  const max=maxRating.value==='' ? null : Number(maxRating.value);
  const invalid=field=>field.validity?.badInput ||
    (field.value!=='' && (!/^\d+$/.test(field.value) || !Number.isSafeInteger(Number(field.value))));
  const badMin=invalid(minRating), badMax=invalid(maxRating);
  const reversed=!badMin && !badMax && min!==null && max!==null && min>max;
  const error=badMin || badMax ? '难度请输入非负整数' : reversed ? '最低难度不能高于最高难度' : '';
  minRating.setAttribute('aria-invalid',badMin || reversed);
  maxRating.setAttribute('aria-invalid',badMax || reversed);
  $('ratingRange').classList.toggle('used',min!==null || max!==null);
  $('emptyMessage').textContent=error || '没有匹配的题目';
  return {min,max,error};
}
function filter() {
  const q=$('query').value.trim().toLowerCase().replace(/\s/g,'');
  const [state,type,tag,month,section]=inputs.map(id=>$(id).value);
  const {min,max,error}=ratingBounds();
  const bySection=sectionOrder(), hot=section.startsWith('hot');
  const byHouse=active===HOUSE || section.startsWith('house');
  const contestId=Number(section.match(/^house-(\d+)$/)?.[1]);
  const rank=p=>byHouse ? p.visibleHouse[0].rank : hot ? p.hot.rank : p.section.rank;
  const matchesQuery=text=>text.toLowerCase().replace(/\s/g,'').includes(q);
  const selectedDay=day && new Set(calendarDays.get(day));
  const publicationDay=hasDaily() && day;
  inputs.forEach(id=>$(id).classList.toggle('used',!!$(id).value));
  filtered=error ? [] : problems.filter(p=>{
    if (p.house) p.visibleHouse=contestId ? p.house.filter(slot=>slot.id===contestId) : p.house;
    if ((selectedDay && !selectedDay.has(p)) || !matchesSection(p,section)) return false;
    if (state && !(state==='done'?done(p):state==='todo'?!done(p):p.state===state)) return false;
    if ((type && (p.gym?'gym':'cf')!==type) || (tag && !p.tags.includes(tag))) return false;
    const date=publicationDay || (month ? p.dates.find(d=>d.startsWith(month)) : p.day);
    if (month && !date) return false;
    p.visibleDate=date;
    p.visibleRating=p.section || !p.day ? p.rating : p.entries?.[date]?.rating;
    return (min===null || p.visibleRating>=min) && (max===null || p.visibleRating<=max) &&
      (!q || [p.code,p.key,p.title||'',...p.tags].some(matchesQuery) ||
        p.visibleHouse?.some(slot=>[slot.key,'GYM'+slot.id+slot.index,slot.name].some(matchesQuery)));
  });
  if (active>0 && sort==='day') {
    if (!ascending) filtered.reverse();
  } else {
    const dir=ascending?1:-1;
    filtered.sort((a,b)=>{
      if (sort==='rating') {
        if (a.visibleRating==null || b.visibleRating==null)
          return Number(a.visibleRating==null)-Number(b.visibleRating==null);
        return dir*(a.visibleRating-b.visibleRating);
      }
      if (bySection) return dir*(rank(a)-rank(b));
      // Keep undated problems after the dated list in Luogu order in either direction.
      if (!a.visibleDate || !b.visibleDate) return Number(!a.visibleDate)-Number(!b.visibleDate);
      return dir*a.visibleDate.localeCompare(b.visibleDate)||a.visibleRating-b.visibleRating;
    });
  }
  $('selection').hidden=!day;
  $('clearDay').textContent=day+'  ×';
  $('grid').querySelector('.active')?.classList.remove('active');
  if(day) $('grid').querySelector('[data-day="'+day+'"]')?.classList.add('active');
  $('result').textContent=count(filtered.length);
  $('random').disabled=!filtered.length;
  $('orderDesc').textContent=active>0?'导入倒序':bySection?'分册倒序':'日期从新到旧';
  $('orderAsc').textContent=active>0?'导入顺序':bySection?'分册正序':'日期从旧到新';
  const orderLabel=bySection?'分册顺序':active===MERGED?'日期 / 分册':'出题日期';
  for (const [name,field,label] of [['sortRating','rating','难度'],['sortDate','day',orderLabel]]) {
    $(name).innerHTML=label+' '+(field===sort?(ascending?'↑':'↓'):icon('sort'));
  }
  pageAnchor=0;
  table();
}
function anchor(url,css,label) {
  return '<a href="'+escaped(url)+'" target="_blank" rel="noopener noreferrer" class="'+css+'">'+label+'</a>';
}
function problemMarkup(p,index) {
  const entry=p.entries?.[p.visibleDate];
  const code=anchor(p.url,'code',p.code+(compact?'':icon('external')));
  const badge=p.visibleRating?'<span class="badge" style="--tone:'+band(p.visibleRating)[2]+'">'+p.visibleRating+'</span>':'';
  const url=active>0?p.solution:entry?.solution || p.luogu;
  let solution=url?anchor(url,'solution',(compact?'':icon('book'))+'题解'):'<span class="noSolution" title="暂无题解">—</span>';
  const state=progressState(p), label=labels[p.state];
  if (compact) {
    return '<li data-state="'+state+'" title="'+label+'" aria-label="'+p.code+' '+label+'">'+
      code+badge+(url || active<=0 ? solution : '')+'</li>';
  }
  let source=p.visibleDate||'';
  if (p.section) {
    const hot=$('section').value.startsWith('hot'), part=hot?p.hot:p.section;
    const name=source?'灵茶':(hot?'热门':'CF'+p.rating)+' · 第 '+part.part+' 册';
    source+=(source?' · ':'')+anchor('https://www.luogu.com.cn/training/'+part.id+'#problems','sectionLink',name);
    if (entry?.solution) solution=anchor(entry.solution,'solution','小羊')+' · '+anchor(p.luogu,'solution','洛谷');
  }
  if (p.visibleHouse) {
    source+='<div class="houseLinks">'+p.visibleHouse.map(slot=>anchor(slot.url,'sectionLink',escaped(slot.name)+' · '+slot.index)).join('')+'</div>';
  }
  const title=p.title?'<span class="problemTitle">'+escaped(p.title)+'</span>':'';
  const action=p.state==='manual'?'撤销手动通过':p.state==='ac'?'已由 Codeforces 确认':'手动标为已通过';
  const details=(columns.rating?'<td class="ratingCol">'+(badge || '—')+'</td>':'')+
    (columns.tags?'<td class="tagCol">'+(p.tags.map(t=>'<button class="tag" data-tag="'+escaped(t)+'">'+escaped(t)+'</button>').join('')||'—')+'</td>':'')+
    (active>0?'':'<td class="date" title="'+p.dates.join(' / ')+'">'+source+'</td>')+
    (columns.solution?'<td class="solutionCol">'+solution+'</td>':'');
  return '<tr data-state="'+state+'"><td><button class="state" data-i="'+index+'" title="'+action+'" aria-label="'+p.code+' '+label+'，'+action+'">'+icon(done(p)?'ac':p.state)+label+'</button></td><td>'+code+title+'</td>'+details+'</tr>';
}
function table(){
  const size=pageSize(), n=filtered.length, pages=Math.ceil(n/size);
  const page=Math.floor(pageAnchor/size)+1, offset=(page-1)*size;
  $('compactMode').setAttribute('aria-pressed',compact);
  $('compactMode').title=compact?'切回详细列表':'每页显示 100 题';
  $('showTags').hidden=!columns.tags || compact;
  $('compactSort').hidden=!columns.rating || !compact;
  $('compactSort').value=sort+(ascending?'-asc':'-desc');
  $('detailList').hidden=compact;
  $('compactList').hidden=!compact || !n;
  const html=filtered.slice(offset,offset+size).map((p,i)=>problemMarkup(p,offset+i)).join('');
  $('rows').innerHTML=compact?'':html;
  $('compactList').innerHTML=compact?html:'';
  $('empty').hidden=n>0;
  $('interval').textContent=n?'第 '+count(offset+1)+' – '+count(Math.min(n,offset+size))+' 题，共 '+count(n)+' 题':'共 0 题';
  let nav='<button aria-label="上一页" data-page="'+(page-1)+'" '+(page===1?'disabled':'')+'>‹</button>';
  let last=0;
  for(let j=1;j<=pages;j++){
    if(j!==1 && j!==pages && Math.abs(j-page)>1)continue;
    if(last && last+1!==j)nav+='<span>…</span>';
    nav+='<button data-page="'+j+'" class="'+(page===j?'current':'')+'">'+j+'</button>';
    last=j;
  }
  $('pagination').innerHTML=n?nav+'<button aria-label="下一页" data-page="'+(page+1)+'" '+(page===pages?'disabled':'')+'>›</button>':'';
}

function dialog(title,html) {
  $('modalTitle').textContent=title;
  $('content').innerHTML=html;
  $('modal').showModal();
}
function closeDialog(){ $('modal').close(); }
function validHandle(value) {
  return /^[A-Za-z0-9_.-]{1,64}$/.test(value);
}
function acceptProfile(name,data) {
  if(handle.toLowerCase()!==name.toLowerCase()) {
    handle=name;
    loadProfile();
  }
  setHistory(data);
  notice();
  const saved=saveProfile();
  clearFilters();
  update();
  return saved;
}
async function request(url) {
  const delay=Math.max(0,nextRequest-Date.now());
  if(delay) await new Promise(resolve=>setTimeout(resolve,delay));
  nextRequest=Date.now()+2200;
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),25000);
  try {
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',cache:'no-store'});
    if(response.status===429)throw new Error('Codeforces 请求过于频繁，请稍后重试。');
    return await response.json();
  } catch(e) {
    if(e instanceof SyntaxError || e instanceof TypeError || e.name==='AbortError')
      throw new Error('未能读取 Codeforces。请检查网络，或点击“导入提交记录”使用官方 JSON。');
    throw e;
  } finally {clearTimeout(timer);}
}
async function syncProfile(name,forceFull=false) {
  if(busy)return;
  if(!validHandle(name)){notice('请输入有效的 Codeforces 用户名。',true);return;}
  busy=true;
  $('fillCalendar').disabled=$('sync').disabled=$('handle').disabled=$('offline').disabled=$('info').disabled=true;
  $('sync').classList.add('busy');
  $('sync').querySelector('span').textContent='同步中';
  try {
    const previous=forceFull ? null : name.toLowerCase()===handle.toLowerCase()
      ? historyData : read(profileKey(name),{})?.history;
    const data=await Trace.historyFor(name,request,(n,incremental)=>{
      const mode=incremental?'增量同步':'全量同步';
      notice('正在'+mode+' '+name+' 的公开提交，已读取 '+count(n)+' 条…');
    },1000,previous);
    if (acceptProfile(name,data)) {
      const added=data.checkpoint.added;
      const result=added===null?'全量同步完成':('增量同步完成，新增 '+count(added)+' 条提交');
      notice(name+' '+result+'。若有未公开的通过记录，可点击题目状态手动标记。');
    }
  } catch(err) {
    notice('同步失败，仍显示 '+(handle||'本地访客')+' 的记录。'+err.message,true);
  } finally {
    busy=false;
    $('fillCalendar').disabled=$('sync').disabled=$('handle').disabled=$('offline').disabled=$('info').disabled=false;
    $('sync').classList.remove('busy');
    $('sync').querySelector('span').textContent='同步进度';
  }
}
$('account').onsubmit=e=>{
  e.preventDefault();
  return syncProfile($('handle').value.trim());
};
$('offline').onclick=()=>{
  dialog('导入提交记录','<p>填写用户名后，打开官方接口并保存完整 JSON。仅导入自己的完整历史，分段文件会遗漏通过记录。导入将替换该账号的同步结果，保留手动标记。</p>'+
    '<input class="field" id="localName" placeholder="Codeforces 用户名" aria-label="导入记录的用户名" maxlength="64">'+
    '<p><a id="api" target="_blank" rel="noopener noreferrer">打开 Codeforces 官方记录 ↗</a></p>'+
    '<input type="file" id="file" accept=".json,application/json" aria-label="提交记录 JSON 文件"><textarea id="json" placeholder="也可以直接粘贴完整 JSON"></textarea>'+
    '<p id="jsonError" class="error"></p><button class="primary" id="apply">确认导入</button>');
  const name=$('localName');
  name.value=$('handle').value.trim();
  name.oninput=()=>{if(validHandle(name.value.trim())) $('api').href=Trace.api(name.value.trim());else $('api').removeAttribute('href');};
  name.oninput();
  $('api').onclick=()=>{if(!$('api').hasAttribute('href'))name.focus();};
  $('apply').onclick=async()=>{
    const user=name.value.trim();
    const error=$('jsonError');
    try{
      if(!validHandle(user))throw new Error('请先填写 Codeforces 用户名。');
      const file=$('file').files[0];
      const json=JSON.parse(file?await file.text():$('json').value);
      const data=Trace.unpack(json,user);
      if(!error.isConnected)return;
      if(!data.length)throw new Error('记录为空，已保留原进度。');
      acceptProfile(user,Trace.summarize(data));
      closeDialog();
    }catch(e){error.textContent=e instanceof SyntaxError?'请提供有效的 JSON。':e.message;}
  };
};
$('import').onclick=()=>{
  dialog('导入 Codeforces 题单',$('listImport').innerHTML);
  const name=$('name'), paste=$('paste'), preview=$('preview'), create=$('create');
  const picker=$('listFile'), choose=$('chooseListFile'), example=$('fillExample'), error=$('listFileError');
  const jsonExample=$('fillJsonExample');
  let parsed, reading=false, fileFormat, fileName='', suggestedName='';
  function validateName() {
    create.disabled=reading || !!parsed.error || !!parsed.errors.length || !parsed.items.length || !name.value.trim();
  }
  function refresh() {
    const hasText=!!paste.value.trim();
    if (!hasText) {
      fileFormat=undefined;
      fileName='';
    }
    parsed=Trace.parseList(paste.value,fileFormat);
    const {items,duplicates,errors,hint}=parsed;
    const json=parsed.format==='json', unit=json?'项':'行';
    const invalid=!!parsed.error || !!errors.length;
    if (!name.value.trim() || name.value===suggestedName) {
      suggestedName=parsed.name || fileName;
      name.value=suggestedName;
    }
    preview.textContent=parsed.error || (hasText ? (json?'JSON · ':'')+items.length+' 道题 · '+duplicates+' '+unit+'重复'+
      (errors.length?' · 请修正第 '+errors.slice(0,8).join('、')+(errors.length>8?' 等':'')+' '+unit+(hint?'（'+hint+'）':''):'') :
      '可粘贴 TXT 或 JSON，重复题只保留第一项。');
    preview.classList.toggle('error',invalid);
    paste.classList.toggle('json',json);
    paste.setAttribute('aria-invalid',invalid);
    example.disabled=jsonExample.disabled=reading || hasText;
    choose.disabled=reading;
    choose.textContent=reading?'读取中…':hasText?'追加 '+parsed.format.toUpperCase()+' 文件':'选择文件';
    picker.accept=hasText ? (json?'.json,application/json':'.txt,text/plain') : '.txt,.json,text/plain,application/json';
    validateName();
  }
  paste.oninput=e=>{
    if (e?.inputType==='insertFromPaste') fileFormat=undefined;
    error.hidden=true;
    refresh();
  };
  name.oninput=validateName;
  function fill(text) {
    fileName='赛前热身';
    paste.value=text;
    paste.oninput();
    paste.focus();
  }
  example.onclick=()=>fill(paste.placeholder);
  jsonExample.onclick=()=>fill('{\n  "name": "赛前热身",\n  "problems": [\n'+
    '    "CF1195D2",\n    {"id": "GYM105712E", "rating": 1600},\n'+
    '    {"id": "CF4A", "rating": 800, "tags": ["数学", "暴力枚举"], "solution": "https://www.luogu.com.cn/problem/solution/CF4A"}\n  ]\n}');
  choose.onclick=()=>picker.click();
  picker.onchange=async()=>{
    const file=picker.files[0];
    if(!file)return;
    picker.value='';
    reading=true;
    error.hidden=true;
    refresh();
    try {
      const format=file.name.match(/\.(txt|json)$/i)?.[1].toLowerCase();
      if(!format)throw new Error('请选择 .txt 或 .json 题单文件。');
      const text=await file.text();
      if(!paste.isConnected)return;
      if(!text.trim())throw new Error('文件为空，请填写题目后再导入。');
      if(/[\u0000\uFFFD]/.test(text))throw new Error('无法识别文件编码，请另存为 UTF-8 文本。');
      if(!paste.value.trim()) {
        fileName=file.name.replace(/\.[^.]+$/,'').slice(0,50);
        fileFormat=format;
        paste.value=text;
      } else if (format!==parsed.format) {
        throw new Error('请追加相同格式的文件，或清空题目清单后重新选择。');
      } else if (format==='json') {
        if (parsed.error) throw new Error('请先修正当前 JSON 再追加文件。');
        const extra=Trace.parseList(text,'json');
        if (extra.error) throw new Error(extra.error);
        const problems=[...parsed.rows,...extra.rows];
        paste.value=JSON.stringify(parsed.name?{name:parsed.name,problems}:problems,null,2);
      } else {
        paste.value+=(paste.value.endsWith('\n')?'':'\n')+text;
      }
    } catch(e) {
      error.textContent=e.name==='Error'?e.message:'文件读取失败，请重新选择或直接粘贴题目。';
      error.hidden=false;
    } finally {
      reading=false;
      refresh();
    }
  };
  create.onclick=()=>{
    if (create.disabled) return;
    const list=Trace.customList(name.value.trim(),parsed.items);
    if(!save('lists',[...lists,list])) {
      error.textContent='题单保存失败，请检查浏览器存储空间。';
      error.hidden=false;
      return;
    }
    lists.push(list);
    openList(lists.length);
    closeDialog();
  };
  refresh();
  name.focus();
};
$('info').onclick=()=>{
  dialog('使用说明','<p>输入 Codeforces 用户名，点击同步进度。本站只向 Codeforces 查询公开提交，账号之间的手动记录相互独立。点击题目状态可标记或撤销手动通过。</p>'+
  '<p>「随机一题」按账号和题单在本机保留最近 '+drawLimit+' 次抽题。关闭再打开或刷新后，仍可用「上一题」回看。「换一题」先沿历史前进，再按当前筛选条件抽题。</p>'+
  '<p>「缩略模式」每页展示 100 题。浅绿表示已通过，浅红表示尝试未过，白色表示未尝试或待确认。悬停可查看状态。再次点击「缩略模式」返回详细列表，可手动标记通过。</p>'+
  '<p>每个账号首次全量同步，之后只获取新增提交并复查近期评测。若较早的提交被重测或公开范围变化，可重新全量同步，手动标记会保留。'+
  (handle?'<br><button class="link" id="resync">重新全量同步 '+escaped(handle)+'</button>':'')+'</p>'+
  '<p>普通题和 Gym 使用相同规则。同步或导入成功后，没有匹配到提交记录的题目显示为「未尝试」。公开记录可能不完整，已通过的题目可手动补记。尚未同步或评测结果未确定时，未标记通过的题目显示为「待确认」。</p>'+
  '<p>「题单进度」在小羊肖恩和合并题单中按小羊肖恩的出题日统计。颜色在记录进度前表示平均难度，之后表示通过比例。点击格子筛选当天的题目。</p>'+
  '<p>灵茶山艾府和算法小屋按北京时间统计本题单每天首次通过的题数，紫色越深表示完成越多。悬停查看题目，点击日期筛选。重复提交不重复计数，跨场出现的题按各场题位统计。手动标记没有通过时间，只计入总进度。</p>'+
  '<p>「CF 通过难度」按北京时间统计整个账号每天公开通过的题目。同日同题只计一次，手动标记不计入。颜色表示当天最高难度。每题优先使用官方评分，缺少官方评分的 Gym 题采用 Daily CF Problems 最近一次收录时的估分。当天所有题都没有可用评分时显示斜纹。悬停或点击可查看评分和原题链接。</p>'+
  '<p>点击页面顶部的题单按钮即可切换，已导入的题单可在下方的「自定义题单」中选择。小羊肖恩题单来自 '+anchor(Trace.repository+'/tree/'+DAILY_CF.revision,'','Daily CF Problems ↗')+'，Gym 难度为估计值。灵茶山艾府题单来自 '+anchor('https://www.luogu.com.cn/training/465300','','洛谷 465300 ↗')+'，保留原分册顺序，热门题可在分册中筛选。</p>'+
  '<p>算法小屋题单来自 '+anchor(Trace.houseGroup+'/contests','','Codeforces 群组 ↗')+'。在「全部分册」中按中文专题筛选，点击分册名和字母可直接打开群组赛题。跨场重复的原题在各场分别列出，共享通过状态。没有对应 CF 原题的题目按群组比赛编号和题号统计。</p>'+
  '<p>合并题单按题号去重，重合题沿用灵茶分册难度，保留小羊出题日期、题解入口和算法小屋各场链接。按出题日统计时只计算有日期的题目。洛谷题解入口可能需要登录。</p>'+
  '<p>进度与自定义题单存在本机，清除浏览器数据会丢失。'+(handle?'切回访客可查看未登录时的标记。':'')+'</p>'+
  (handle?'<button class="outline" id="guest">切回访客</button>':'')+
  (active>0?' <button class="outline" id="remove">删除当前自定义题单</button>':''));
  if($('resync'))$('resync').onclick=()=>{
    closeDialog();$('handle').value=handle;
    return syncProfile(handle,true);
  };
  if($('guest'))$('guest').onclick=()=>{
    handle='';save('handle','');loadProfile();update();notice();closeDialog();
  };
  if($('remove'))$('remove').onclick=()=>{
    if(!confirm('删除该自定义题单？已通过记录仍会保留。'))return;
    const [removed]=lists.splice(active-1,1);
    if (save('lists',lists) && removed.drawId) {
      const key='draws:'+removed.drawId;
      unsavedDraws.delete(key);
      save(key,{});
    }
    openList(0);closeDialog();
  };
};
$('random').onclick=()=>{
  const pool=filtered.filter(p=>!done(p));
  const choices=pool.length?pool:filtered;
  if(!choices.length)return;
  dialog('随机一题',$('randomProblem').innerHTML);
  const previous=$('previousRandom'), reroll=$('reroll');
  const hint=filtered.length===1?' · 仅此一题':choices.length===1?' · 只剩一道未通过':'';
  const history=drawHistory();
  const {draws,remember}=history;
  let {index,roundSize}=history;
  const seen=new Set(roundSize?draws.slice(-roundSize):[]);
  let remaining=choices.filter(p=>!seen.has(p));
  // A new filter constrains the next pick, but previous draws remain accessible.
  if (index+1<draws.length && !choices.includes(draws[index+1])) index=draws.length-1;
  function show(i) {
    index=i;
    const p=draws[i];
    const latest=i===draws.length-1;
    const rating=p.visibleRating ?? p.rating;
    previous.disabled=i===0;
    reroll.disabled=latest && choices.length===1;
    $('randomCode').textContent=p.code;
    $('randomDetails').textContent=labels[p.state]+(rating?' · 难度 '+rating:'')+(latest?hint:'');
    $('randomLink').href=p.url;
    remember(index,roundSize);
  }
  function draw() {
    if (index+1<draws.length) return show(index+1);
    // Hold the previous round's last problem back until the first draw is over.
    const current=draws[index];
    const newRound=!remaining.length;
    if (newRound) {
      remaining=choices.filter(p=>p!==current);
      if (!remaining.length) return show(index);
      roundSize=0;
    }
    const [p]=remaining.splice(Math.floor(Math.random()*remaining.length),1);
    if (newRound && current && choices.includes(current)) remaining.push(current);
    draws.push(p);
    roundSize++;
    show(index+1);
  }
  previous.onclick=()=>{if (index>0) show(index-1);};
  reroll.onclick=draw;
  draw();
};
$('close').onclick=closeDialog;
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip();});
for(const [id,catalog] of catalogs){
  const button=document.createElement('button');
  button.textContent=catalog.name;
  catalog.badge=document.createElement('span');
  button.append(catalog.badge);
  button.onclick=()=>{if(active!==id)openList(id);};
  $('lists').append(button);
  catalog.button=button;
}
$('customLists').onchange=()=>openList(+$('customLists').value);
$('query').oninput=minRating.oninput=maxRating.oninput=filter;
for(const id of inputs) $(id).onchange=()=>{
  if(id==='month' && $('month').value)day='';
  if(id==='section' && sort==='day') ascending=sectionOrder();
  filter();
};
$('counts').onclick=e=>{
  const b=e.target.closest('[data-state]');
  if(b){clearFilters();$('status').value=b.dataset.state;filter();}
};
$('showTags').onclick=()=>{
  const hide=document.querySelector('table').classList.toggle('hideTags');
  $('showTags').querySelector('span').textContent=hide?'显示标签':'隐藏标签';
  $('showTags').setAttribute('aria-label',hide?'显示标签':'隐藏标签');
  $('showTags').setAttribute('aria-pressed',!hide);
};
$('showTags').setAttribute('aria-label','隐藏标签');
$('compactMode').onclick=()=>{
  compact=!compact;
  save('compact',compact);
  table();
};
$('compactSort').onchange=()=>{
  const [field,direction]=$('compactSort').value.split('-');
  sort=field;
  ascending=direction==='asc';
  filter();
};
$('reset').onclick=$('clearAll').onclick=()=>{clearFilters();filter();};
$('clearDay').onclick=()=>{day='';filter();};
function changeMode(mode) {
  if (calendarMode===mode) return;
  calendarMode=mode;
  save('calendarMode',mode);
  drawCalendar();
  if (day) {day='';filter();}
}
$('calendarTitle').onclick=()=>changeMode('list');
$('ratingView').onclick=()=>changeMode('cf');
$('fillCalendar').onclick=()=>{
  if (!handle) return $('handle').focus();
  $('handle').value=handle;
  return syncProfile(handle,true);
};
function solveLinks(iso) {
  return '<div class="solveList">'+solvesByDay.get(iso).map(p=>{
    const rating=solveRating(p);
    const color=rating?band(rating)[1]:unrated;
    const label=p.rating || (rating?rating+' · Daily CF 估分':'暂无评分');
    return anchor(p.url,'solve','<i style="--cell:'+color+'"></i><span>'+escaped(p.name)+' ('+label+')</span>');
  }).join('')+'</div>';
}
function progressLinks(iso) {
  return '<div class="solveList">'+calendarDays.get(iso).map(p=>{
    const name=p.title || firstPasses.get(p.key).name;
    const slot=p.house?.[0];
    const title=p.code+(name && name!==p.code?' · '+name:'')+(slot?'（'+slot.name+' · '+slot.index+'）':'');
    return anchor(p.url,'solve',escaped(title));
  }).join('')+'</div>';
}
$('grid').onclick=e=>{
  const {day:date,solved}=e.target.dataset;
  if(date){hideTip();const old=day;clearFilters();day=old===date?'':date;filter();}
  if(solved) {
    hideTip();
    dialog(solved+' · '+ratingCell(solved).label,solveLinks(solved));
  }
};
let tipTimer;
function hideTip() {
  clearTimeout(tipTimer);
  $('tip').hidden=true;
}
function leaveTip() {
  clearTimeout(tipTimer);
  tipTimer=setTimeout(hideTip,160);
}
function tip(e) {
  const el=e.target;
  const {day,solved}=el.dataset;
  if(!day && !solved)return;
  clearTimeout(tipTimer);
  const panel=$('tip');
  panel.classList.toggle('interactive',!!solved || usesFirstPass());
  if (solved) panel.innerHTML='<strong>'+solved+' · '+ratingCell(solved).label+'</strong>'+solveLinks(solved);
  else if (usesFirstPass()) panel.innerHTML='<strong>'+escaped(el.getAttribute('aria-label'))+'</strong>'+progressLinks(day);
  else panel.textContent=el.getAttribute('aria-label');
  panel.hidden=false;
  panel.scrollTop=0;
  const box=el.getBoundingClientRect();
  const {width,height}=panel.getBoundingClientRect();
  const left=box.left+(box.width-width)/2;
  panel.style.left=Math.max(8,Math.min(innerWidth-width-8,left))+'px';
  panel.style.top=(box.top>=height+10?box.top-height-2:box.bottom+2)+'px';
}
$('grid').onmouseover=$('grid').onfocusin=tip;
$('grid').onmouseout=$('grid').onfocusout=$('tip').onmouseleave=$('tip').onfocusout=leaveTip;
$('tip').onmouseenter=$('tip').onfocusin=()=>clearTimeout(tipTimer);
document.addEventListener('scroll',e=>{if(e.target!==$('tip'))hideTip();},true);
window.addEventListener('resize',hideTip);
$('year').onchange=()=>{
  calendarYears[calendarKey()]=$('year').value;
  drawCalendar();
  if (day) {day='';filter();}
};
$('pagination').onclick=e=>{
  const b=e.target.closest('[data-page]');
  if(!b || b.disabled)return;
  pageAnchor=(Number(b.dataset.page)-1)*pageSize();table();
  document.querySelector('.problems').scrollIntoView({block:'start'});
};
for(const [id,field] of [['sortDate','day'],['sortRating','rating']]){
  $(id).onclick=()=>{ascending=sort===field?!ascending:field==='rating'||sectionOrder();sort=field;filter();};
}
$('rows').onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.tag){$('tag').value=b.dataset.tag;filter();return;}
  const p=filtered[+b.dataset.i];
  if(!p || p.state==='ac')return;
  const key=canonical(p.key);
  if(manual.has(key))manual.delete(key);else manual.add(key);
  const previous=pageAnchor;
  saveProfile();
  update();
  pageAnchor=Math.min(previous,Math.max(0,filtered.length-1));table();
};
loadProfile();
openList(active);
