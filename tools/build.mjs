import {build} from 'esbuild';
import path from 'node:path';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
if(!fs.existsSync('src/main.js')) throw new Error('Run in the folder containing index.html and src.');
const bundle=await build({
  absWorkingDir:process.cwd(),entryPoints:['./src/main.js'],bundle:true,write:false,minify:true,
  target:['es2021'],format:'iife',legalComments:'inline',
  alias:{three:path.resolve('vendor/three.module.min.js')}
});
let html=fs.readFileSync('index.html','utf-8');
html=html.replace(/<script type="importmap">.*?<\/script>/,'');
let code=bundle.outputFiles[0].text.replaceAll('</script','<\\/script');
let filemap={};
const cache=path.resolve(process.env.MILL_CACHE||'./.cache');
fs.mkdirSync(cache,{recursive:true});
for(let f of fs.readdirSync('assets',{recursive:true})){
 const url='assets/'+f.replaceAll('\\','/');
 if(!fs.statSync(url).isFile())continue;
 let src=url;
 let ext=path.extname(f);
 if(ext==='.png'||ext==='.jpg'){
   src=cache+'/'+f.replaceAll('\\','_')+'.webp';
   if(!fs.existsSync(src)||fs.statSync(src).mtimeMs<fs.statSync(url).mtimeMs){
    execFileSync('ffmpeg',['-loglevel','error','-y','-i',url,'-c:v','libwebp','-quality',ext==='.png'?'95':'91','-compression_level','3',src],{windowsHide:true});
   }
 }
 const mime=ext==='.mp3'?'audio/mpeg':src.endsWith('webp')?'image/webp':'application/octet-stream';
 filemap[url]=[mime,fs.readFileSync(src).toString('base64')];
}
const script=`
/* ${fs.readFileSync("vendor/three-LICENSE","utf-8")} */
(()=>{
 const files=${JSON.stringify(filemap)};
 const urls={};
 window.resolvePackedFile=function(url){
  if(urls[url])return urls[url];
  const packed=files[url];if(!packed)return url;
  let data;
  if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(packed[1]);
  else {
   const bin=atob(packed[1]);data=new Uint8Array(bin.length);
   for(let i=0;i<bin.length;i++)data[i]=bin.charCodeAt(i);
  }
  delete files[url];
  return urls[url]=URL.createObjectURL(new Blob([data],{type:packed[0]}));
 };
})();
${code}
`;
html=html.replace('<script type="module" src="./src/main.js"></script>',()=>'<script>'+script+'</script>');
fs.writeFileSync('Mill 04.html',html);
console.log('Packed',Object.keys(filemap).length,'files in',Math.round(html.length/1048576*10)/10,'MiB.');
