import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const file=name=>new URL('../'+name,import.meta.url);
const read=name=>readFileSync(file(name),'utf8');
// Build both editions from the same unversioned local asset references.
const index=read('index.html');
const template=index.replace(/((?:src|href)="[\w.-]+\.(?:js|css))\?v=[a-f0-9]+"/g,'$1"');
const online=template.replace(/(src|href)="([\w.-]+\.(?:js|css))"/g,(_,attr,name)=>{
  const version=createHash('sha256').update(read(name).replaceAll('\r\n','\n')).digest('hex').slice(0,12);
  return attr+'="'+name+'?v='+version+'"';
});
const scripts=[];
const html=template
  .replace(/^[ \t]*<script defer src="([\w.-]+\.js)"><\/script>\r?\n/gm,(_,name)=>{
    scripts.push('<script>\n'+read(name).replace(/<\/script/gi,'<\\/script')+'\n</script>');
    return '';
  })
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
  .replace(/href="(problem-list-template\.(txt|json))"/g,(_,name,ext)=>{
    const type=ext==='json'?'application/json':'text/plain';
    return 'href="data:'+type+';charset=utf-8,'+encodeURIComponent(read(name))+'"';
  })
  .replace('</body>',()=>scripts.join('\n')+'\n</body>');
if (online!==index) writeFileSync(file('index.html'),online);
writeFileSync(file('CF-Tracker.html'),html);
