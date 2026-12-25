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
  function parseList(str) {
    const items = new Map(), errors = [];
    let duplicates = 0;
    str.split(/\r?\n/).forEach((raw,i) => {
      const line = raw.trim();
      if (!line) return;
      const link = line.match(/https?:\/\/(?:www\.)?codeforces\.com\/(?:problemset\/problem\/(\d+)\/|(?:contest|gym)\/(\d+)\/problem\/)([a-z0-9.]+)(?=$|[?#/)\s])/i);
      const code = line.match(/^(?:cf|gym)?\s*(\d+)\s*[-/]?\s*([a-z]+\d*)$/i);
      const id = Number(link ? link[1] || link[2] : code?.[1]);
      const idx = (link?.[3] || code?.[2] || '').toUpperCase();
      if (!Number.isSafeInteger(id) || id<=0 || !/^[A-Z0-9]+(?:\.[A-Z0-9]+)*$/.test(idx)) {
        errors.push(i+1); return;
      }
      const p = problem(id,idx);
      if (items.has(p.key)) duplicates++;
      items.set(p.key,p);
    });
    return {items:[...items.values()],errors,duplicates};
  }
  const emptyHistory = () => ({passed:[],attempted:[],pending:[],synced:0});
  function summarize(submissions) {
    const passed = new Set(), attempted = new Set(), pending = new Set();
    for (const s of submissions) {
      const id = s.problem?.contestId ?? s.contestId, idx = s.problem?.index;
      if (!Number.isInteger(id) || !idx) continue;
      const k = key(id,idx);
      if (s.verdict==='OK') passed.add(k);
      else if (!s.verdict || ['TESTING','SUBMITTED','SKIPPED','FAILED'].includes(s.verdict)) pending.add(k);
      else attempted.add(k);
    }
    return {passed:[...passed],attempted:[...attempted],pending:[...pending],synced:Date.now()};
  }
  function classifier(history, manual) {
    const ac = new Set(history.passed), tried = new Set(history.attempted), pending = new Set(history.pending);
    return p => {
      if (ac.has(p.key)) return 'ac';
      if (manual.has(p.key)) return 'manual';
      if (!history.synced || pending.has(p.key)) return 'unknown';
      if (tried.has(p.key)) return 'tried';
      // Anonymous user.status may omit Gym submissions.
      return p.gym ? 'unknown' : 'new';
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
  async function historyFor(handle, request, progress, pageSize=1000) {
    const all = new Map();
    for (let from=1;;from+=pageSize) {
      progress(all.size);
      const response = await request(api(handle)+'&from='+from+'&count='+pageSize);
      const batch = unpack(response,handle);
      const previous = all.size;
      for (const s of batch) {
        if (!Number.isSafeInteger(s.id)) throw new Error('提交记录缺少编号。');
        all.set(s.id,s);
      }
      if (batch.length < pageSize) return summarize(all.values());
      if (all.size===previous) throw new Error('分页没有返回新记录，已保留上次结果。');
    }
  }
  return {repository,number,problem,preset,parseList,emptyHistory,summarize,classifier,api,unpack,historyFor};
})();
if (typeof module !== 'undefined') module.exports = Trace;
