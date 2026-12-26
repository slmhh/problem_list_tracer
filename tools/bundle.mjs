import { readFileSync,writeFileSync } from 'node:fs';
const file=name=>new URL('../'+name,import.meta.url);
const read=name=>readFileSync(file(name),'utf8');
const scripts=[];
const html=read('index.html')
  .replace(/^[ \t]*<script defer src="([\w.-]+\.js)"><\/script>\r?\n/gm,(_,name)=>{
    scripts.push('<script>\n'+read(name).replace(/<\/script/gi,'<\\/script')+'\n</script>');
    return '';
  })
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
  .replace('</body>',()=>scripts.join('\n')+'\n</body>');
writeFileSync(file('CF-Tracker.html'),html);
