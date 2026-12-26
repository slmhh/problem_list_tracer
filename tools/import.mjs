/** Rebuild the offline catalog from a local checkout. No API token required. */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const args=process.argv.slice(2);
const [root,output=fileURLToPath(new URL('../daily.js',import.meta.url))]=args.filter(arg=>arg!=='--update');
if (!root) throw new Error('Usage: node tools/import.mjs <Daily_CF_Problems directory> [output.js] [--update]');
// The baseline is our own generated file. Upstream files are read only as Markdown.
const previous=args.includes('--update') ? runInNewContext(readFileSync(output,'utf8')+'\nDAILY_CF') : null;
const dirs = path => readdirSync(path,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name).sort();
const sourceTags=readdirSync(join(root,'categories')).filter(n=>n.endsWith('.md')).sort().map(n=>n.slice(0,-3));
if (!sourceTags.length) throw new Error('Empty categories');
const tags=[...new Set([...(previous?.tags || []),...sourceTags])];
const categories=new Map();
const rows=[];
let revision='local';
try {
  revision=execFileSync('git',['-C',resolve(root),'rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
} catch { /* An extracted source archive has no Git metadata. */ }
const pattern=/https?:\/\/codeforces\.com\/(?:problemset\/problem\/(\d+)\/|(?:contest|gym)\/(\d+)\/problem\/)([\w.]+)/i;
function parse(line) {
  const match=line.match(pattern);
  if (!match) return null;
  const id=Number(match[1]||match[2]), index=match[3].toUpperCase();
  const rating=Number(line.match(/^\|\s*\*?(\d+)/)?.[1]);
  return {id,index,rating,key:id+'/'+index};
}
sourceTags.forEach(tag=>{
  if (!/^[A-Za-z0-9_-]+$/.test(tag)) throw new Error('Invalid category filename: '+tag);
  const i=tags.indexOf(tag);
  const lines=readFileSync(join(root,'categories',tag+'.md'),'utf8').split(/\r?\n/);
  for (const line of lines) {
    const p=parse(line);
    if (!p) continue;
    const d=line.match(/daily_problems\/(\d{4})\/\d{2}\/(\d{4})/);
    if (!categories.has(p.key))categories.set(p.key,[]);
    categories.get(p.key).push({tag:i,date:d?d[1]+d[2]:'',solution:line.match(/\/solution\/([\w.-]+)\.md/)?.[1]});
  }
});
const daily=join(root,'daily_problems');
for (const year of dirs(daily).filter(n=>/^\d{4}$/.test(n))) {
  for (const month of dirs(join(daily,year)).filter(n=>/^\d{2}$/.test(n))) {
    for (const day of dirs(join(daily,year,month)).filter(n=>/^\d{4}$/.test(n))) {
      const path=join(daily,year,month,day);
      const file=join(path,'problems.md');
      if (!existsSync(file))continue;
      const iso=year+'-'+month+'-'+day.slice(2);
      if (!day.startsWith(month) || new Date(iso).toISOString().slice(0,10)!==iso)
        throw new Error('Invalid date in '+file);
      const before=rows.length;
      const lines=readFileSync(file,'utf8').split(/\r?\n/);
      for (const line of lines) {
        const p=parse(line);
        if (!p) {
          if (/^\|\s*\*?\d+/.test(line))throw new Error('Unrecognized problem in '+file+': '+line);
          continue;
        }
        if(!Number.isSafeInteger(p.rating) || p.rating<=0)throw new Error('Missing difficulty in '+file);
        if(!Number.isSafeInteger(p.id) || p.id<=0 || !/^[A-Z0-9]+(?:\.[A-Z0-9]+)*$/.test(p.index))
          throw new Error('Invalid problem in '+file);
        const date=year+day;
        const matches=categories.get(p.key)||[];
        const exact=matches.filter(m=>m.date===date);
        const records=exact.length?exact:matches;
        const indexes=[...new Set(records.map(m=>m.tag))].sort((a,b)=>a-b);
        const row=[date,p.id,p.index,p.rating,indexes];
        const normal='cf'+p.id+p.index.toLowerCase();
        const solutions=join(path,'solution');
        const available=name=>name && /^[a-z0-9_.-]+$/i.test(name) && existsSync(join(solutions,name+'.md'));
        if(!available(normal)) {
          const alternative=records.map(m=>m.solution).find(available);
          if(alternative)row.push(alternative);
          else {row.push(null);console.warn('No editorial',date,p.key);}
        }
        rows.push(row);
      }
      if(rows.length===before)throw new Error('No Codeforces links found in '+file);
    }
  }
}
if(!rows.length)throw new Error('Empty catalog');
const rowKey=([date,id,index])=>date+'/'+id+'/'+index;
const byKey=new Map(rows.map(row=>[rowKey(row),row]));
if (byKey.size!==rows.length) throw new Error('Duplicate problem on the same date');
if (previous) {
  for (const old of previous.rows) {
    const row=byKey.get(rowKey(old));
    if (!row) throw new Error('Missing existing entry, check upstream before rebuilding: '+rowKey(old));
    // Retain curated ratings and links, but allow late tags and editorials.
    row[3]=old[3];
    row[4]=[...new Set([...old[4],...row[4]])].sort((a,b)=>a-b);
    if (old[5]!==null) row.splice(5,1,...old.slice(5));
  }
}
rows.sort((a,b)=>a[0].localeCompare(b[0])||a[3]-b[3]||a[1]-b[1]||a[2].localeCompare(b[2]));
// Unrelated submissions also move upstream HEAD. Keep the previous revision on a no-op.
if (previous && JSON.stringify([tags,rows])===JSON.stringify([previous.tags,previous.rows])) {
  console.log('Catalog unchanged. Keeping revision '+previous.revision);
  process.exit(0);
}
const text=[
  '// Generated by tools/import.mjs from Yawn-Sean/Daily_CF_Problems. Do not edit.',
  'const DAILY_CF = {','  revision: '+JSON.stringify(revision)+',',
  '  tags: '+JSON.stringify(tags)+',','  rows: [',
  rows.map(row=>'    '+JSON.stringify(row)).join(',\n'),'  ]','};',''
].join('\n');
writeFileSync(output,text);
console.log(rows.length+' entries, '+new Set(rows.map(r=>r[1]+'/'+r[2])).size+' problems, latest '+rows.at(-1)[0]);
