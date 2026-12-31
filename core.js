/* The same helpers run in the browser and in the offline test suite. */
const Trace = (() => {
  const topics = {
    DP:'动态规划', binary_search:'二分', bitmask:'位运算', brain_teaser:'思维',
    brute_force:'暴力枚举', constructive:'构造', counting:'计数', data_structures:'数据结构',
    games:'博弈论', geometry:'计算几何', graph:'图论', greedy:'贪心', matrix:'矩阵',
    number_theory:'数论', probabilities:'概率', random:'随机化', shortest_path:'最短路',
    sortings:'排序', strings:'字符串', trees:'树', two_pointers:'双指针'
  };
  const repository = 'https://github.com/Yawn-Sean/Daily_CF_Problems';
  const number = id => new Intl.NumberFormat('en-US').format(id);
  const date = d => d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6);
  const key = (id, idx) => Number(id)+'/'+idx.toUpperCase();
  function problem(id, idx) {
    const gym = Number(id) >= 100000;
    const url = 'https://codeforces.com/' + (gym ? 'gym/'+id+'/problem/' : 'problemset/problem/'+id+'/') + idx;
    return {key:key(id,idx), code:(gym?'GYM':'CF')+id+idx, url, gym, tags:[], dates:[]};
  }
  function preset(data) {
    const byKey = new Map();
    for (const [day,id,idx,rating,tags,solution] of data.rows) {
      const p = problem(id,idx);
      const existing = byKey.get(p.key);
      const folder = [day.slice(0,4),day.slice(4,6),day.slice(4)].join('/');
      const file = solution || 'cf'+id+idx.toLowerCase();
      p.rating = rating;
      p.tags = [...new Set([...(existing?.tags || []), ...tags.map(i=>topics[data.tags[i]] || data.tags[i])])];
      p.dates = [...(existing?.dates || []),date(day)];
      p.day = date(day);
      p.solution = solution===null ? null : repository+'/blob/main/daily_problems/'+folder+'/solution/'+file+'.md';
      p.entries = {...existing?.entries,[p.day]:{solution:p.solution,rating}};
      byKey.set(p.key,p);
    }
    return [...byKey.values()];
  }
  function lingcha(data) {
    const byKey=new Map();
    let popularRank=0;
    for (const [id,rating,part,rows] of data.sections) {
      for (const [code,...tags] of rows) {
        const [,contest,index]=code.match(/^(\d+)([A-Z]\d*)$/);
        if (!rating) {
          // The popular sections are a second ordering of existing problems.
          byKey.get(key(contest,index)).hot={id,part,rank:popularRank++};
          continue;
        }
        const p=problem(contest,index);
        p.section={id,part,rank:byKey.size};
        p.rating=rating;
        p.tags=tags.map(i=>data.tags[i]);
        p.luogu='https://www.luogu.com.cn/problem/solution/'+p.code;
        byKey.set(p.key,p);
      }
    }
    return [...byKey.values()];
  }
  const houseGroup='https://codeforces.com/group/5YbeUSYxuA';
  function house(sections) {
    const items=[];
    for (const {id,name,rows} of sections) {
      for (const [index,title,code,rating] of rows) {
        const url=houseGroup+'/contest/'+id+'/problem/'+index;
        const slot={key:key(id,index),id,index,name,url,rank:items.length};
        // A group letter is not a public Gym URL. Keep it as the fallback identity.
        const p=code ? problem(...code.match(/^(\d+)([A-Z]\d*)$/).slice(1)) : {...problem(id,index),url};
        p.house=[slot];
        p.title=title;
        p.rating=rating;
        p.tags=[name.split('（')[0]];
        if (code) p.luogu='https://www.luogu.com.cn/problem/solution/'+p.code;
        items.push(p);
      }
    }
    return items;
  }
  function mergePresets(daily,tea,houseItems=[]) {
    const result=new Map(daily.map(p=>[p.key,p]));
    for (const p of tea) {
      const d=result.get(p.key);
      // Retain all dated editorials and the rating of each original appearance.
      result.set(p.key,d ? {...d,section:p.section,hot:p.hot,luogu:p.luogu,rating:p.rating,
        tags:[...new Set([...d.tags,...p.tags])]} : p);
    }
    for (const p of houseItems) {
      const existing=result.get(p.key);
      // The same original may belong to several independently ordered mashups.
      result.set(p.key,existing ? {...p,...existing,house:[...(existing.house || []),...p.house],
        tags:[...new Set([...existing.tags,...p.tags])]} : p);
    }
    return [...result.values()];
  }
  function solutionUrl(value) {
    if (typeof value!=='string' || !/^https?:\/\/[^/\\?#]/i.test(value) || /[\s\\\x00-\x1f]/.test(value)) return;
    try {
      const url=new URL(value);
      if (!url.username && !url.password) return url.href;
    } catch { return; }
  }
  function listFormat(str) {
    // A Markdown problem link can also start with a square bracket.
    const start=str.trimStart();
    if (/^\[[^\[\]\r\n]*\]\(\s*https?:\/\//i.test(start)) return 'txt';
    return start.startsWith('{') || start.startsWith('[') ? 'json' : 'txt';
  }
  function parseList(str,format=listFormat(str)) {
    const items = new Map(), errors = [];
    const result={format,items:[],errors,duplicates:0,hint:'',name:''};
    const json=format==='json';
    function reject(position,reason='') {
      if (!errors.length) result.hint=reason;
      errors.push(position);
    }
    function add(position,ref,rating,tags,solution) {
      const invalid=reason=>reject(position,reason);
      if (typeof ref!=='string') return invalid('请用 id 填写题号或原题链接');
      ref=ref.trim();
      if (/https?:\/\/.*https?:\/\//i.test(ref)) return invalid(json?'每项只填一道题':'每行只填一道题');
      const link = ref.match(/https?:\/\/(?:www\.)?codeforces\.com\/(?:problemset\/problem\/(\d+)\/|(?:contest|gym)\/(\d+)\/problem\/)([a-z0-9.]+)(?=$|[?#/)\s])/i);
      const code = ref.match(/^(?:cf|gym)?\s*(\d+)\s*[-/]?\s*([a-z]+\d*)$/i);
      const id = Number(link ? link[1] || link[2] : code?.[1]);
      const idx = (link?.[3] || code?.[2] || '').toUpperCase();
      if (!Number.isSafeInteger(id) || id<=0 || !/^[A-Z0-9]+(?:\.[A-Z0-9]+)*$/.test(idx)) {
        return invalid(json?'请检查题号或原题链接':'');
      }
      const p = problem(id,idx);
      if (rating!=null && rating!=='') {
        if (!(typeof rating==='number' || (typeof rating==='string' && /^\d+$/.test(rating))) ||
            !Number.isSafeInteger(Number(rating)) || Number(rating)<=0)
          return invalid('难度请填正整数');
        p.rating=Number(rating);
      }
      if (tags!=null) {
        if (typeof tags==='string') tags=tags.split(/[,，、]/);
        if (!Array.isArray(tags) || tags.some(t=>typeof t!=='string')) return invalid('标签请填字符串数组或逗号分隔的文字');
        p.tags=[...new Set(tags.map(t=>t.trim()).filter(Boolean))];
      }
      if (solution!=null && solution!=='') {
        p.solution=solutionUrl(typeof solution==='string'?solution.trim():solution);
        if (!p.solution) return invalid('题解请填完整的 HTTP 或 HTTPS 链接');
      }
      if (items.has(p.key)) result.duplicates++;
      else items.set(p.key,p);
    }
    if (json) {
      let data;
      try { data=JSON.parse(str.replace(/^\uFEFF/,'')); }
      catch (e) {
        const line=e.message.match(/line (\d+) column (\d+)/);
        result.error='JSON 格式有误'+(line?'（第 '+line[1]+' 行，第 '+line[2]+' 列）':'')+'，请检查双引号、逗号和括号。';
        return result;
      }
      const rows=Array.isArray(data) ? data : data?.problems;
      if (!Array.isArray(rows) || !rows.length) {
        result.error='请填写非空题目数组，或在 problems 中列出题目。';
        return result;
      }
      if (data.name!=null && (typeof data.name!=='string' || data.name.trim().length>50)) {
        result.error='题单名称 name 请填写不超过 50 个字符的文字。';
        return result;
      }
      result.name=data.name?.trim() || '';
      // Keep the original entries for appending another JSON file before saving.
      result.rows=rows;
      rows.forEach((row,i)=>{
        if (typeof row==='string') add(i+1,row);
        else add(i+1,row?.id ?? row?.code ?? row?.url,row?.rating,row?.tags,row?.solution);
      });
    } else {
      str.split(/\r\n?|\n/).forEach((raw,i)=>{
        const line=raw.trim();
        if (!line || line.startsWith('#')) return;
        const fields=line.split(/[|｜]/).map(s=>s.trim());
        if (fields.length>4) return reject(i+1,'每行最多四列');
        add(i+1,...fields);
      });
    }
    result.items=[...items.values()];
    return result;
  }
  // Keep the original keys-only format when no optional fields were supplied.
  function customList(name,items) {
    const list={name,keys:items.map(p=>p.key)};
    for (const {key,rating,tags,solution} of items) {
      if (!rating && !tags.length && !solution) continue;
      const details={};
      if (rating) details.rating=rating;
      if (tags.length) details.tags=tags;
      if (solution) details.solution=solution;
      (list.details??={})[key]=details;
    }
    return list;
  }
  function customProblems(list) {
    return list.keys.map(key=>{
      const p=problem(...key.split('/'));
      const meta=list.details?.[key];
      if (Number.isSafeInteger(meta?.rating) && meta.rating>0) p.rating=meta.rating;
      if (Array.isArray(meta?.tags)) p.tags=meta.tags.filter(t=>typeof t==='string');
      if (meta?.solution) p.solution=solutionUrl(meta.solution);
      return p;
    });
  }
  const emptyHistory = () => ({passed:[],attempted:[],pending:[],solves:[],synced:0});
  function summarize(submissions, base=emptyHistory()) {
    const passed = new Set(base.passed), attempted = new Set(base.attempted), pending = new Set(base.pending);
    const solves = [...(base.solves || [])];
    for (const s of submissions) {
      const id = s.problem?.contestId ?? s.contestId, idx = s.problem?.index;
      if (!Number.isSafeInteger(id) || id<=0 || typeof idx!=='string' || !/^[a-z0-9]+(?:\.[a-z0-9]+)*$/i.test(idx)) continue;
      const k = key(id,idx);
      if (s.verdict==='OK') {
        passed.add(k);
        const {creationTimeSeconds:time,problem:{name,rating}}=s;
        if (Number.isSafeInteger(time) && time>0 && time<lastTimestamp) {
          solves.push([time,k,typeof name==='string'?name:'',Number.isInteger(rating)&&rating>0?rating:null]);
        }
      }
      else if (!s.verdict || ['TESTING','SUBMITTED','SKIPPED','FAILED'].includes(s.verdict)) pending.add(k);
      else attempted.add(k);
    }
    return {passed:[...passed],attempted:[...attempted],pending:[...pending],solves,synced:Date.now()};
  }
  // Use the same calendar date in every browser, including around midnight.
  const beijingOffset = 8*3600;
  const lastTimestamp = Date.UTC(10000,0,1)/1000-beijingOffset;
  const beijingDate = seconds => new Date((seconds+beijingOffset)*1000).toISOString().slice(0,10);
  function acceptedByDay(solves=[],groupProblems=new Map()) {
    const days=new Map();
    const seen=new Map();
    for (const [time,k,name,rating] of [...solves].sort((a,b)=>a[0]-b[0])) {
      const date=beijingDate(time);
      const original=groupProblems.get(k);
      const entry=date+'/'+(original?.key || k);
      const earlier=seen.get(entry);
      if (earlier) {
        // A later sync can supply the rating missing from a contest-day AC.
        if (rating) earlier.rating=rating;
        continue;
      }
      if (!days.has(date)) days.set(date,[]);
      const p=original || problem(...k.split('/'));
      const solve={key:p.key,code:p.code,url:p.url,name:name||p.title||p.code,rating:rating ?? original?.rating ?? null};
      seen.set(entry,solve);
      days.get(date).push(solve);
    }
    return days;
  }
  function classifier(history, manual,canonical=k=>k) {
    const keys=(values=[])=>new Set(values.map(canonical));
    const ac=keys(history.passed), tried=keys(history.attempted), pending=keys(history.pending);
    return p => {
      const k=canonical(p.key);
      if (ac.has(k)) return 'ac';
      if (manual.has(k)) return 'manual';
      if (!history.synced || pending.has(k)) return 'unknown';
      if (tried.has(k)) return 'tried';
      return 'new';
    };
  }
  function api(handle) {
    return 'https://codeforces.com/api/user.status?handle='+encodeURIComponent(handle);
  }
  function unpack(body, handle) {
    if (body?.status !== 'OK' || !Array.isArray(body.result)) {
      throw new Error(String(body?.comment || '无法识别提交记录，请提供 user.status 的完整 JSON。').slice(0,180));
    }
    for (const sub of body.result) {
      const members = sub?.author?.members;
      if (!sub?.problem?.index || !Array.isArray(members) ||
          !members.some(m=>m.handle?.toLowerCase()===handle.toLowerCase())) {
        throw new Error('提交记录与当前用户名不匹配，或文件内容不完整。');
      }
    }
    return body.result;
  }
  const groups = ['passed','attempted','pending'];
  function canResume(history, handle) {
    const cp = history?.checkpoint;
    return !!history?.synced && cp?.handle===handle.toLowerCase() &&
      Array.isArray(history.solves) && Number.isSafeInteger(cp.recentSolves) &&
      cp.recentSolves>=0 && cp.recentSolves<=history.solves.length &&
      Number.isSafeInteger(cp.newest) && Number.isSafeInteger(cp.anchor) &&
      cp.newest>=cp.anchor && (cp.anchor>0 || cp.newest===0) &&
      groups.every(g=>Array.isArray(history[g]) && Array.isArray(cp.recentOnly?.[g]));
  }
  function snapshot(handle, rows, previous) {
    // Replay the recent window on every sync. A live verdict must stay in it
    // even if newer submissions push it beyond the usual window.
    let size = Math.min(20,rows.length);
    for (let i=size;i<rows.length;i++) {
      const verdict = rows[i].verdict;
      if (!verdict || verdict==='TESTING' || verdict==='SUBMITTED') size=i+1;
    }
    const base = emptyHistory();
    if (previous) {
      // Replace the replayed ACs, including any whose verdict has changed.
      base.solves=previous.solves.slice(previous.checkpoint.recentSolves);
      for (const g of groups) {
        const replay = new Set(previous.checkpoint.recentOnly[g]);
        base[g] = previous[g].filter(k=>!replay.has(k));
      }
    }
    const history = summarize(rows.slice(size),base);
    const recent = summarize(rows.slice(0,size));
    history.solves=recent.solves.concat(history.solves);
    const recentOnly = {};
    for (const g of groups) {
      // Keep older evidence for the same problem if a recent verdict changes.
      const older = new Set(history[g]);
      recentOnly[g] = recent[g].filter(k=>!older.has(k));
      history[g] = recentOnly[g].concat(history[g]);
    }
    history.checkpoint = {
      handle:handle.toLowerCase(), newest:rows[0]?.id ?? 0, anchor:rows[size-1]?.id ?? 0,
      recentOnly, recentSolves:recent.solves.length,
      added:previous ? rows.filter(s=>s.id>previous.checkpoint.newest).length : null
    };
    return history;
  }
  async function historyFor(handle, request, progress, pageSize=1000, previous=null) {
    if (!canResume(previous,handle)) previous=null;
    const cp = previous?.checkpoint;
    const probeSize = Math.min(50,pageSize);
    const all = new Map();
    let from=1, lastId=Infinity;
    for (;;) {
      // If the first page just missed the end of the review window, another
      // small request usually suffices. Use full pages for a large backlog.
      const smallPage = previous && (from===1 || (from===probeSize+1 && all.has(cp.newest)));
      const limit = smallPage ? probeSize : pageSize;
      progress(all.size,!!previous);
      const response = await request(api(handle)+'&from='+from+'&count='+limit);
      const batch = unpack(response,handle);
      const before = all.size;
      for (const s of batch) {
        if (!Number.isSafeInteger(s.id) || s.id<=0) throw new Error('提交记录缺少编号。');
        if (all.has(s.id)) continue;
        if (s.id>=lastId) throw new Error('提交记录顺序异常，请稍后重试。');
        lastId=s.id;
        all.set(s.id,s);
        if (previous && s.id===cp.anchor && all.has(cp.newest)) {
          return snapshot(handle,[...all.values()],previous);
        }
      }
      // A missing checkpoint (e.g. a removed submission) requires a full rebuild.
      if (previous && cp.anchor && lastId<=cp.anchor) previous=null;
      if (batch.length && all.size===before) throw new Error('分页没有返回新记录，已保留上次结果。');
      if (batch.length < limit) {
        if (!all.size && cp?.newest) throw new Error('返回的提交记录为空，已保留原进度。');
        return snapshot(handle,[...all.values()],cp?.newest===0 ? previous : null);
      }
      from+=limit;
    }
  }
  return {repository,number,problem,preset,lingcha,houseGroup,house,mergePresets,parseList,customList,customProblems,emptyHistory,summarize,beijingDate,acceptedByDay,classifier,api,unpack,historyFor};
})();
if (typeof module !== 'undefined') module.exports = Trace;
