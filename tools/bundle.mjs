import { readFileSync,writeFileSync } from 'node:fs';
const file=name=>new URL('../'+name,import.meta.url);
const read=name=>readFileSync(file(name),'utf8');
const html=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'\n</style>')
  .replace(/<script defer src="[\w.]+"><\/script>/g,'')
  .replace('</body>',()=>['daily.js','core.js','app.js'].map(name=>'<script>\n'+read(name).replace(/<\/script/gi,'<\\/script')+'\n</script>').join('\n')+'\n</body>');
writeFileSync(file('CF-Tracker.html'),html);
