from playwright.sync_api import sync_playwright
import http.server,threading,os
class Export(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/favicon.ico':
   self.send_response(204)
   self.end_headers()
   return
  super().do_GET()
 def do_POST(self):
  if self.path != '/bake':
   return self.send_error(404)
  with open('.cache/geometry.bin','wb') as dest:
   dest.write(self.rfile.read(int(self.headers['Content-Length'])))
  self.send_response(200)
  self.end_headers()
 def log_message(self,*args): pass
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
Path('.cache').mkdir(exist_ok=True)
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Export)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page()
 p.on('pageerror',lambda e: print(e))
 p.on('console',lambda m: print(m.text[:200]))
 # The bake only needs geometry and material values, so omit the texture downloads.
 p.route('**/assets/**',lambda route: route.fulfill(status=204))
 p.goto('http://127.0.0.1:'+str(server.server_port)+'/src/')
 p.set_content('<link rel="icon" href="data:,"><base href="/"><script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script>')
 print(p.evaluate("""async () => {
  const T=await import('three'),scene=new T.Scene();
  const {build}=await import('/src/building.js');
  build(scene);
  const output=[];
  scene.updateMatrixWorld();
  let count=0;
  scene.traverse(o=>{
   if(!o.isMesh||o.material.transparent||o.userData.noBake||o.userData.apparition)return;
   const g=o.geometry,m=o.material,pp=g.attributes.position,ii=g.index,c=g.attributes.color,pt=new T.Vector3();
   let n=ii?ii.count:pp.count;
   let buf=new Float32Array(n*4);
   let albedo=m.map?.24:1;
   if(['Factory floor','Kiln brick'].includes(m.name))albedo=.16;
   if(m.name=='Lime wash')albedo=.45;
   if(m.name=='Render')albedo=.28;
   for(let j=0,k=0;j<n;j+=3){
    let index=ii?ii.getX(j):j;
    for(let i=0;i<3;i++) {
     pt.fromBufferAttribute(pp,ii?ii.getX(j+i):j+i).applyMatrix4(o.matrixWorld);
     buf[k++]=pt.x;buf[k++]=pt.y;buf[k++]=pt.z;
    }
    for(let i=0;i<3;i++)buf[k++]=Math.max(.03,Math.min(.75,(m.color?.getComponent?m.color.getComponent(i):m.color.toArray()[i])*albedo*(c?c.getComponent(index,i):1)));
   }
   output.push(buf);count+=n/3;
  });
  await fetch('/bake',{method:'POST',body:new Blob(output)});
  return count;
 }"""))
 b.close()
server.shutdown()
