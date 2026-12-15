import fs from 'node:fs';
const get=f=>fs.readFileSync(f,'utf-8');
const audio=['models','effects','space','processor'].map(f=>get('src/'+f+'.js')).join('\n')
fs.writeFileSync('docs/engine.js',audio)
if(!fs.existsSync('docs/app.js'))process.exit()
const inline=f=>'data:'+(f.endsWith('.ttf')?'font/ttf':'image/webp')+';base64,'+fs.readFileSync('docs/'+f).toString('base64')
let css=get('docs/style.css').replace(/url\(["']?([\w.-]+)["']?\)/g,(a,f)=>'url('+inline(f)+')')
let page=get('docs/index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
 .replace('<script src="engine.js"></script>',()=>'<script id="engine-source">'+audio+'</script>')
 .replace('<script src="patches.js"></script>',()=>'<script>'+get('docs/patches.js')+'</script>')
 .replace('<script src="app.js"></script>',()=>'<script>'+get('docs/app.js')+'</script>')
 .replace('</html>',()=>'<!--\n'+['interface','display','mono'].map(n=>get('docs/'+n+'-OFL.txt')).join('\n')+'\n-->\n</html>')
fs.writeFileSync('docs/Vitreous.html',page)
