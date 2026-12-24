const BASE=new URL('./',self.location).pathname,FILES='exelib-files',index=new Map
const norm=p=>{try{return decodeURIComponent(p).split('/').map(encodeURIComponent).join('/')}catch{return p}}
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('message',e=>{if(e.data?.drop)index.delete(e.data.drop)})
const names=async id=>{
if(!index.has(id)){
const m=new Map,p=BASE+'run/'+id+'/'
for(const r of await(await caches.open(FILES)).keys()){const u=new URL(r.url).pathname;if(u.startsWith(p))m.set(decodeURIComponent(u).toLowerCase(),u)}
index.set(id,m)
}
return index.get(id)
}
async function serve(req,path){
const c=await caches.open(FILES),p=norm(path)
let r=await c.match(p)
if(!r&&p.endsWith('/'))r=await c.match(p+'index.html')
if(!r){
const m=await names(p.slice(BASE.length+4).split('/')[0]),k=decodeURIComponent(p).toLowerCase(),u=m.get(k)||m.get(k+'.html')
r=u&&await c.match(u)
}
if(!r)return new Response('Not found',{status:404})
return part(req,r)
}
async function part(req,r){
const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range')||'')
if(!m||!m[1]&&!m[2])return r
const b=await r.blob(),n=b.size,s=m[1]?+m[1]:Math.max(0,n-+m[2]),e=m[1]&&m[2]?Math.min(+m[2],n-1):n-1
if(s>=n||s>e)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${n}`}})
return new Response(b.slice(s,e+1),{status:206,headers:{'Content-Type':r.headers.get('Content-Type'),'Content-Range':`bytes ${s}-${e}/${n}`,'Content-Length':String(e-s+1),'Accept-Ranges':'bytes'}})
}
async function stray(e,p){
const c=e.clientId&&await self.clients.get(e.clientId),u=c?new URL(c.url.replace(/^blob:/,'')).pathname:'',at=BASE+'run/'
if(!u.startsWith(at))return fetch(e.request)
const root=at+u.slice(at.length).split('/')[0]+'/',tail=p.startsWith(BASE)?p.slice(BASE.length):p.slice(1),page=u.slice(root.length)
const dirs=page.split('/').slice(0,-1)
for(let n=dirs.length;n>=0;n--){
const r=await serve(e.request,root+dirs.slice(0,n).map(d=>d+'/').join('')+tail)
if(r.status!=404)return r
}
return fetch(e.request)
}
self.addEventListener('fetch',e=>{
const q=e.request,u=new URL(q.url),p=u.pathname
if(u.origin!=self.location.origin||q.method!='GET')return
if(p.startsWith(BASE+'run/'))return e.respondWith(serve(q,p))
if(q.mode!='navigate')e.respondWith(stray(e,p))
})
