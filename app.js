'use strict';
const $ = id => document.getElementById(id);
const paths = {
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.1',
  chevron:'m6 9 6 6 6-6', external:'M14 4h6v6m0-6L10 14m0-10H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  github:'M9 22v-3c-4 .8-4-2-6-2m12 5v-4a3.4 3.4 0 0 0-1-2.5c3.5-.4 7-1.7 7-7a5.6 5.6 0 0 0-1.5-4A5 5 0 0 0 19 1s-1.5-.4-4 1.3a14 14 0 0 0-6 0C6.5.6 5 1 5 1a5 5 0 0 0-.5 3.5A5.6 5.6 0 0 0 3 8.5c0 5.3 3.5 6.6 7 7A3.4 3.4 0 0 0 9 18',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2c0-6 16-6 16 0v2',
  sync:'M21 4v6h-6M3 20v-6h6M4 9a8 8 0 0 1 14-3l3 4M3 14l3 4a8 8 0 0 0 14-3',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  list:'M9 6h12M9 12h12M9 18h12M2 5l1.5 1.5L6 4m-4 7 1.5 1.5L6 10m-4 7 1.5 1.5L6 16',
  eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
  sort:'M8 20V4M4 8l4-4 4 4m4-4v16m-4-4 4 4 4-4',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14', x:'M6 6l12 12M6 18 18 6',
  unknown:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9.5 9a2.5 2.5 0 1 1 4 2c-1.5 1-1.5 1.5-1.5 2.5m0 3v.1',
  ac:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-14 0 3 3 5-6',
  tried:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v5l3 2',
  new:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0'
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const escaped = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const count = Trace.number;
const labels = {done:'已通过',ac:'已通过',manual:'手动通过',tried:'尝试未过',new:'未尝试',unknown:'待确认'};
const colors = {done:'#5a4ae6',tried:'#eba750',new:'#94a4bd',unknown:'#e5e9f2'};
const done = p => ['ac','manual'].includes(p.state);
const progressState = p => done(p) ? 'done' : p.state;
const preset = Trace.preset(DAILY_CF);
const pageSize = 20;
let page = 1, day = '', sort = 'day', ascending = false, filtered = [], problems = [];
let calendarDays = new Map(), busy = false, nextRequest = 0;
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
let active = read('active',0);
let handle = read('handle','');
let historyData, manual;
function profileKey(name=handle) { return 'profile:'+name.toLowerCase(); }
function loadProfile() {
  const profile = read(profileKey(),{});
  historyData = profile.history || Trace.emptyHistory();
  manual = new Set(profile.manual || []);
  $('handle').value = handle;
}
function saveProfile() {
  return save(profileKey(),{history:historyData,manual:[...manual]}) && save('handle',handle);
}
const inputs = ['status','type','rating','tag','month'];
function select(id,label,values) {
  const el = $(id);
  el.replaceChildren(new Option(label,''));
  for (const v of values) el.add(new Option(v,v));
}
function openList(index) {
  active = lists[index-1] ? index : 0;
  save('active',active);
  const list = lists[active-1];
  problems = list ? list.keys.map(k=>Trace.problem(...k.split('/'))) : preset;
  $('title').textContent = list?.name || 'Daily CF Problems';
  $('source').hidden = !!active;
  $('range').textContent = active ? '自定义题单 · 保存在本机' :
      preset[0].day.replaceAll('-','.')+' – '+preset.at(-1).day.replaceAll('-','.');
  $('lists').innerHTML = ['Daily CF Problems',...lists.map(l=>l.name)].map((title,i)=>
    '<button data-list="'+i+'" class="'+(active===i?'selected':'')+'"><span>'+escaped(title)+'</span>'+count(i?lists[i-1].keys.length:preset.length)+'</button>').join('');
  document.querySelector('.summary').classList.toggle('custom',!!active);
  $('calendar').hidden = !!active;
  for (const id of ['tag','rating','month','showTags']) $(id).hidden = !!active;
  $('sortDate').disabled = !!active;
  $('sortRating').disabled = !!active;
  $('sortDate').parentElement.hidden = !!active;
  $('sortRating').parentElement.hidden = !!active;
  document.querySelector('.problems').classList.toggle('custom',!!active);
  select('rating','全部难度',[...new Set(problems.map(p=>p.rating).filter(Boolean))].sort((a,b)=>a-b));
  select('tag','全部标签',[...new Set(problems.flatMap(p=>p.tags))].sort((a,b)=>a.localeCompare(b,'zh-CN')));
  select('month','全部月份',[...new Set(problems.flatMap(p=>p.dates.map(d=>d.slice(0,7))))].sort().reverse());
  sort='day'; ascending=false;
  clearFilters();
  update();
}
function update() {
  const classify = Trace.classifier(historyData,manual);
  const stats = {done:0,tried:0,new:0,unknown:0};
  calendarDays.clear();
  for (const p of problems) {
    p.state = classify(p);
    stats[progressState(p)]++;
    for (const date of p.dates) {
      if (!calendarDays.has(date)) calendarDays.set(date,[]);
      calendarDays.get(date).push(p);
    }
  }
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
  if (!active) drawCalendar();
  filter();
}
function drawCalendar() {
  const year = Number($('year').value);
  const synced = !!historyData.synced || manual.size>0;
  const palette = ['#edf0f6','#dcd9ff','#b7affb','#8b7df4','#5848df'];
  const start = Date.UTC(year,0,1),end=Date.UTC(year+1,0,1);
  const shift=(new Date(start).getUTCDay()+6)%7;
  const grid=$('grid');
  const col = i=>Math.floor((i+shift)/7)+2;
  grid.style.setProperty('--weeks',col((end-start)/86400000-1)-1);
  $('calendarTitle').textContent = synced?'每日完成情况':'每日题单';
  $('calendarNote').textContent = synced?'按出题日统计 · 点击查看':'点击日期查看题目';
  $('legend').innerHTML=(synced?'未完成':'低难度')+palette.slice(1).map(c=>'<i style="--cell:'+c+'"></i>').join('')+(synced?'全通过':'高难度');
  let html = ['一','三','五','日'].map((d,i)=>'<span style="grid-area:'+(i*2+2)+' / 1">'+d+'</span>').join('');
  for (let i=0;start+i*86400000<end;i++) {
    const date=new Date(start+i*86400000), iso=date.toISOString().slice(0,10);
    const pos=col(i);
    if (date.getDate()===1) html+='<span class="month" style="grid-area:1 / '+pos+' / 2 / span 3">'+(date.getMonth()+1)+'月</span>';
    const arr=calendarDays.get(iso)||[], ac=arr.filter(done).length;
    const avg=arr.reduce((v,p)=>v+p.entries[iso].rating,0)/arr.length;
    const shade=!arr.length?0:synced?(ac===0?1:ac===arr.length?4:3):(avg<1650?1:avg<1800?2:avg<1950?3:4);
    const tooltip=iso+'  ·  '+(synced?'已通过 '+ac+' / '+arr.length:arr.map(p=>p.entries[iso].rating).join(' / ')+' 分');
    html+='<button class="cell '+(day===iso?'active':'')+'" style="grid-area:'+((i+shift)%7+2)+' / '+pos+';--cell:'+palette[shade]+'" '+(arr.length?'data-day="'+iso+'" aria-label="'+tooltip+'"':'disabled aria-label="无题目"')+'></button>';
  }
  grid.innerHTML=html;
}
function clearFilters() {
  $('query').value='';
  inputs.forEach(id=>$(id).value='');
  day=''; page=1;
}
function filter() {
  const q=$('query').value.trim().toLowerCase().replace(/\s/g,'');
  const [state,type,rating,tag,month]=inputs.map(id=>$(id).value);
  inputs.forEach(id=>$(id).classList.toggle('used',!!$(id).value));
  filtered=problems.filter(p=>
    (!day || p.dates.includes(day)) &&
    (!state || (state==='done'?done(p):state==='todo'?!done(p):p.state===state)) &&
    (!type || (p.gym?'gym':'cf')===type) &&
    (!rating || p.entries[day||p.day]?.rating===Number(rating)) &&
    (!tag || p.tags.includes(tag)) &&
    (!month || p.dates.some(d=>d.startsWith(month))) &&
    (!q || [p.code,p.key,...p.tags].some(t=>t.toLowerCase().includes(q)))
  );
  if (!active) {
    for (const p of filtered) p.visibleDate=day || (month && p.dates.find(d=>d.startsWith(month))) || p.day;
    filtered.sort((a,b)=> (ascending?1:-1)*(sort==='day'?a.visibleDate.localeCompare(b.visibleDate):a.entries[a.visibleDate].rating-b.entries[b.visibleDate].rating)||a.rating-b.rating);
  }
  $('selection').hidden=!day;
  $('clearDay').textContent=day+'  ×';
  $('grid').querySelector('.active')?.classList.remove('active');
  if(day) $('grid').querySelector('[data-day="'+day+'"]')?.classList.add('active');
  $('result').textContent=count(filtered.length);
  $('random').disabled=!filtered.length;
  for (const [name,field,label] of [['sortRating','rating','难度'],['sortDate','day','出题日期']]) {
    $(name).innerHTML=label+' '+(field===sort?(ascending?'↑':'↓'):icon('sort'));
  }
  page=1;
  table();
}
function anchor(url,css,label) {
  return '<a href="'+escaped(url)+'" target="_blank" rel="noopener noreferrer" class="'+css+'">'+label+'</a>';
}
function table(){
  const n=filtered.length, pages=Math.ceil(n/pageSize), offset=(page-1)*pageSize;
  $('rows').innerHTML=filtered.slice(offset,offset+pageSize).map((p,i)=>{
    const entry=p.entries?.[p.visibleDate];
    const tone=p.rating<1200?'#64748b':p.rating<1400?'#148454':p.rating<1600?'#05898d':p.rating<1900?'#315ece':p.rating<2100?'#9647c7':p.rating<2400?'#be6806':'#d64053';
    const action=p.state==='manual'?'撤销手动通过':p.state==='ac'?'已由 Codeforces 确认':'手动标为已通过';
    const details=active?'':'<td><span class="badge" style="--tone:'+tone+'">'+entry.rating+'</span></td>'+
      '<td class="tagCol">'+(p.tags.map(t=>'<button class="tag" data-tag="'+escaped(t)+'">'+escaped(t)+'</button>').join('')||'—')+'</td>'+
      '<td class="date" title="'+p.dates.join(' / ')+'">'+p.visibleDate+'</td>'+
      '<td>'+(entry.solution?anchor(entry.solution,'solution',icon('book')+'题解'):'—')+'</td>';
    return '<tr data-state="'+progressState(p)+'"><td><button class="state" data-i="'+(offset+i)+'" title="'+action+'" aria-label="'+p.code+' '+labels[p.state]+'，'+action+'">'+icon(done(p)?'ac':p.state)+labels[p.state]+'</button></td><td>'+anchor(p.url,'code',p.code+icon('external'))+'</td>'+details+'</tr>';
  }).join('');
  $('empty').hidden=n>0;
  $('interval').textContent=n?'第 '+count(offset+1)+' – '+count(Math.min(n,offset+pageSize))+' 题，共 '+count(n)+' 题':'共 0 题';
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
  historyData=data;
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
  $('sync').disabled=$('handle').disabled=$('offline').disabled=$('info').disabled=true;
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
    $('sync').disabled=$('handle').disabled=$('offline').disabled=$('info').disabled=false;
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
  dialog('导入 Codeforces 题单','<p>每行一个题号或原题链接，支持普通题库和 Gym。新题单只保存在当前浏览器中。</p>'+
    '<input id="name" class="field" placeholder="题单名称" maxlength="50" aria-label="题单名称">'+
    '<textarea id="paste" placeholder="CF4A\nhttps://codeforces.com/contest/687/problem/A\nGYM105712E"></textarea>'+
    '<p id="preview"></p><button id="create" class="primary" disabled>创建题单</button>');
  let parsed;
  $('paste').oninput=$('name').oninput=()=>{
    parsed=Trace.parseList($('paste').value);
    $('preview').textContent=parsed.items.length+' 道题 · '+parsed.duplicates+' 行重复'+(parsed.errors.length?' · 请修正第 '+parsed.errors.slice(0,8).join('、')+' 行':'');
    $('create').disabled=!!parsed.errors.length || !parsed.items.length || !$('name').value.trim();
  };
  $('create').onclick=()=>{
    lists.push({name:$('name').value.trim(),keys:parsed.items.map(p=>p.key)});
    save('lists',lists);
    openList(lists.length);
    closeDialog();
  };
  $('name').focus();
};
$('info').onclick=()=>{
  dialog('使用说明','<p>输入 Codeforces 用户名，点击同步进度。本站只向 Codeforces 查询公开提交，账号之间的手动记录相互独立。点击题目状态可标记或撤销手动通过。</p>'+
  '<p>每个账号首次全量同步，之后只获取新增提交并复查近期评测。若较早的提交被重测或公开范围变化，可重新全量同步，手动标记会保留。'+
  (handle?'<br><button class="link" id="resync">重新全量同步 '+escaped(handle)+'</button>':'')+'</p>'+
  '<p>普通题和 Gym 使用相同规则。同步或导入成功后，没有匹配到提交记录的题目显示为「未尝试」。公开记录可能不完整，已通过的题目可手动补记。尚未同步或评测结果未确定时，未标记通过的题目显示为「待确认」。</p>'+
  '<p>进度按唯一题号计算。日历按题单发布日期展示，颜色在同步前表示平均难度，同步后表示通过比例。</p>'+
  '<p>预设题单来自 '+anchor(Trace.repository+'/tree/'+DAILY_CF.revision,'','Yawn-Sean / Daily_CF_Problems ↗')+'。难度和标签沿用原仓库，Gym 难度为估计值。点击标题可以切换题单。</p>'+
  '<p>进度与自定义题单存在本机，清除浏览器数据会丢失。'+(handle?'切回访客可查看未登录时的标记。':'')+'</p>'+
  (handle?'<button class="outline" id="guest">切回访客</button>':'')+
  (active?' <button class="outline" id="remove">删除当前自定义题单</button>':''));
  if($('resync'))$('resync').onclick=()=>{
    closeDialog();$('handle').value=handle;
    return syncProfile(handle,true);
  };
  if($('guest'))$('guest').onclick=()=>{
    handle='';save('handle','');loadProfile();update();notice();closeDialog();
  };
  if($('remove'))$('remove').onclick=()=>{
    if(!confirm('删除该自定义题单？已通过记录仍会保留。'))return;
    lists.splice(active-1,1);save('lists',lists);openList(0);closeDialog();
  };
};
$('random').onclick=()=>{
  const pool=filtered.filter(p=>!done(p));
  const choices=pool.length?pool:filtered;
  if(!choices.length)return;
  const p=choices[Math.floor(Math.random()*choices.length)];
  dialog('随机一题','<h3>'+p.code+'</h3><p>'+labels[p.state]+(p.rating?' · 难度 '+p.rating:'')+'</p>'+
    anchor(p.url,'primary','去 Codeforces 做题 '+icon('external')));
};
$('close').onclick=closeDialog;
$('chooser').onclick=()=>{
  $('lists').hidden=!$('lists').hidden;
  $('chooser').setAttribute('aria-expanded',!$('lists').hidden);
};
function closeMenu() { $('lists').hidden=true;$('chooser').setAttribute('aria-expanded','false'); }
document.addEventListener('click',e=>{if(!e.target.closest('.headline'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
$('lists').onclick=e=>{
  const b=e.target.closest('[data-list]');
  if(b){openList(+b.dataset.list);closeMenu();}
};
$('query').oninput=filter;
for(const id of inputs) $(id).onchange=()=>{
  if(id==='month' && $('month').value)day='';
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
$('reset').onclick=$('clearAll').onclick=()=>{clearFilters();filter();};
$('clearDay').onclick=()=>{day='';filter();};
$('grid').onclick=e=>{
  const date=e.target.dataset.day;
  if(date){const old=day;clearFilters();day=old===date?'':date;filter();}
};
function tip(e) {
  const el=e.target;
  if(!el.dataset.day)return;
  const box=el.getBoundingClientRect();
  $('tip').textContent=el.getAttribute('aria-label');
  $('tip').style.top=(box.top-7)+'px';
  $('tip').style.left=Math.max(113,Math.min(innerWidth-113,box.left+box.width/2))+'px';
  $('tip').hidden=false;
}
$('grid').onmouseover=$('grid').onfocusin=tip;
$('grid').onmouseout=$('grid').onfocusout=()=>{$('tip').hidden=true;};
$('year').onchange=()=>{day='';drawCalendar();filter();};
$('pagination').onclick=e=>{
  const b=e.target.closest('[data-page]');
  if(!b || b.disabled)return;
  page=Number(b.dataset.page);table();
  document.querySelector('.problems').scrollIntoView({block:'start'});
};
for(const [id,field] of [['sortDate','day'],['sortRating','rating']]){
  $(id).onclick=()=>{ascending=sort===field?!ascending:field==='rating';sort=field;filter();};
}
$('rows').onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.tag){$('tag').value=b.dataset.tag;filter();return;}
  const p=filtered[+b.dataset.i];
  if(!p || p.state==='ac')return;
  if(manual.has(p.key))manual.delete(p.key);else manual.add(p.key);
  const previous=page;
  saveProfile();
  update();
  page=Math.min(previous,Math.ceil(filtered.length/pageSize)||1);table();
};
loadProfile();
for(const year of [...new Set(preset.flatMap(p=>p.dates.map(d=>d.slice(0,4))))].sort().reverse()){
  $('year').add(new Option(year+' 年',year));
}
openList(active);
$('calScroll').scrollLeft=$('calScroll').scrollWidth;
