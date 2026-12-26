// Export only public problem identifiers in the order shown by Luogu training 465300.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [partsFile,metadataFile]=process.argv.slice(2);
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const parts=read(partsFile), metadata=read(metadataFile);
const cf=new Map((metadata.result?.problems||metadata).map(p=>['CF'+p.contestId+p.index,p.tags]));
const labels={
  '*special':'特殊题','2-sat':'2-SAT','binary search':'二分',bitmasks:'位运算','brute force':'暴力枚举',
  'chinese remainder theorem':'中国剩余定理',combinatorics:'组合数学',communication:'通信',
  'constructive algorithms':'构造','data structures':'数据结构','dfs and similar':'深度优先搜索',
  'divide and conquer':'分治',dp:'动态规划',dsu:'并查集','expression parsing':'表达式解析',
  fft:'FFT',flows:'网络流',games:'博弈论',geometry:'计算几何','graph matchings':'图匹配',
  graphs:'图论',greedy:'贪心',hashing:'哈希',implementation:'模拟',interactive:'交互',
  math:'数学',matrices:'矩阵','meet-in-the-middle':'折半搜索','number theory':'数论',
  probabilities:'概率',schedules:'调度','shortest paths':'最短路',sortings:'排序',
  'string suffix structures':'后缀结构',strings:'字符串','ternary search':'三分',trees:'树','two pointers':'双指针'
};
const tags=Object.values(labels);
const seen=new Map(), hot=new Set(), ids=new Set(), counts=new Map();
const sections=parts.map(([id,rating,part,codes])=>{
  assert(Number.isSafeInteger(id) && id>0 && !ids.has(id));
  ids.add(id);
  assert(rating===0 || (rating>=800 && rating<=3500 && rating%100===0));
  assert.equal(part,(counts.get(rating)||0)+1);
  counts.set(rating,part);
  assert(codes.length>0);
  const rows=codes.map(code=>{
    assert.match(code,/^CF[1-9]\d*[A-Z]\d*$/);
    if(!rating) {
      assert(seen.get(code)>=2400 && !hot.has(code),code);
      hot.add(code);
      return [code.slice(2)];
    }
    assert(!seen.has(code),code);
    seen.set(code,rating);
    const indexes=(cf.get(code)||[]).map(tag=>{
      const i=tags.indexOf(labels[tag]);
      assert(i>=0,'Unknown tag: '+tag);
      return i;
    });
    return [code.slice(2),...indexes];
  });
  return JSON.stringify([id,rating,part,rows]);
});
assert(counts.size===29 && ids.size>=207 && seen.size>=8715 && hot.size>=1000);
const out='// https://www.luogu.com.cn/training/465300 · [training ID, rating (0 = popular), part, [code, ...tag IDs][]]\n'+
  'const LINGCHA = {tags:'+JSON.stringify(tags)+',sections:[\n'+sections.join(',\n')+'\n]};\n';
writeFileSync(new URL('../lingcha.js',import.meta.url),out);
console.log(seen.size+' problems, '+hot.size+' popular, '+ids.size+' sections');
