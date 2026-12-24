import{analyze,zip,mime,Nope,clean}from'./core.js'
const $=i=>document.getElementById(i),HOME=new URL('./',location.href).href,FILES='exelib-files'
const enc=p=>p.split('/').map(encodeURIComponent).join('/')
const mb=n=>n>=1e9?(n/1e9).toFixed(1)+' GB':n>=1e6?Math.round(n/1e6)+' MB':Math.max(1,Math.round(n/1e3))+' KB'
let db,apps=[],hosted=[],live=null,working=false
const tx=(m,f)=>new Promise((ok,no)=>{const r=f(db.transaction('apps',m).objectStore('apps'));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const openDb=()=>new Promise((ok,no)=>{const r=indexedDB.open('exelib',1);r.onupgradeneeded=()=>r.result.createObjectStore('apps',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const say=(t,f)=>{$('busy').hidden=!t;if(!t)return;$('what').textContent=t;$('fill').className=f==null?'idle':'';$('fill').style.width=f==null?'':f*100+'%'}
const fail=e=>{
console.error(e)
$('why').textContent=e instanceof Nope?e.message:e?.name=='QuotaExceededError'?'The browser is out of storage for this site. Remove a program and try again.':'That didn\'t work: '+(e?.message||e)
$('fault').hidden=false
}
async function pull(url,text){
const r=await fetch(url)
if(!r.ok)throw Error(`${new URL(url,HOME).pathname.split('/').pop()} returned ${r.status}`)
const n=+r.headers.get('content-length')||0,rd=r.body.getReader(),parts=[]
let got=0
for(;;){
const{done,value}=await rd.read()
if(done)break
parts.push(value);got+=value.length
say(`${text} ${mb(got)}${n>=got?' of '+mb(n):''}`,n?Math.min(1,got/n):null)
}
return new Blob(parts)
}
const extract=(blob,slim)=>new Promise((ok,no)=>{
const w=new Worker('unpack.js')
w.onmessage=({data})=>{w.terminate();if(data.error)return no(new Nope(data.error));ok(new Map(data.out.map(([k,b])=>[clean(k),b]).filter(x=>x[0]).map(([k,b])=>[k,{size:b.size,get:async()=>b}])))}
w.onerror=e=>{w.terminate();no(Error(e.message||'the unpacker crashed'))}
w.postMessage({blob,slim})
})
let brm
async function brotli(a){
brm??=import('./vendor/brotli_dec_wasm.js').then(async m=>(await m.default({module_or_path:new URL('vendor/brotli_dec_wasm_bg.wasm',HOME)}),m))
return(await brm).decompress(a)
}
async function add(files,name,over={}){
if(!files.size)return null
say('Reading '+(name||'files'))
const r=await analyze(files,{name,extract,brotli,say}),id=over.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)
const c=await caches.open(FILES),put=(p,b)=>c.put(`${HOME}run/${id}/${enc(p)}`,new Response(b,{headers:{'Content-Type':mime(p),'Content-Length':String(b.size),'Accept-Ranges':'bytes'}}))
const app={id,name:over.name||r.name||'Untitled',entry:r.entry,icon:r.icon||null,added:Date.now(),size:0,src:over.src||''}
try{
let n=0
const q=[...r.files]
await Promise.all(Array.from({length:6},async()=>{for(let x;x=q.pop();){const b=await x[1].get();await put(x[0],b);app.size+=b.size;say('Adding '+app.name,++n/r.files.size)}}))
await tx('readwrite',s=>s.put(app))
}catch(e){await wipe(id);throw e}
navigator.serviceWorker.controller?.postMessage({drop:id})
apps=apps.filter(a=>a.id!=id).concat(app)
draw()
return app
}
async function wipe(id){
const c=await caches.open(FILES),p=`${HOME}run/${id}/`
for(const r of await c.keys())if(r.url.startsWith(p))await c.delete(r)
}
async function remove(a){
await tx('readwrite',s=>s.delete(a.id))
await wipe(a.id)
apps=apps.filter(x=>x!=a)
draw()
}
async function job(f){
if(working)return
working=true
$('fault').hidden=true
try{return await f()}catch(e){fail(e)}finally{working=false;say()}
}
const frame=()=>$('stage').firstElementChild
function mount(a){
const f=document.createElement('iframe')
f.allow='autoplay *;fullscreen *;gamepad *;xr-spatial-tracking *;clipboard-read *;clipboard-write *;microphone *;camera *;accelerometer *;gyroscope *;screen-wake-lock *'
f.title=a.name
f.src=`run/${a.id}/${enc(a.entry)}`
f.onload=()=>f.contentWindow?.focus()
$('stage').replaceChildren(f)
}
function play(a){
live=a
$('title').textContent=a.name
$('player').hidden=false
document.title=a.name+' - ExeLib'
mount(a)
}
function stop(){
if(document.fullscreenElement)document.exitFullscreen()
$('stage').replaceChildren()
$('player').hidden=true
document.title='ExeLib'
live=null
}
function tile(a,go,meta,more){
const li=document.createElement('li'),b=document.createElement('button'),face=document.createElement('span'),n=document.createElement('span'),m=document.createElement('span')
b.className='go';face.className='face';n.className='name';m.className='meta'
if(a.icon){
const i=new Image,u=typeof a.icon=='string'?a.icon:URL.createObjectURL(a.icon)
i.alt=''
i.onload=()=>{if(i.naturalWidth&&i.naturalWidth<=48)i.className='small';if(u!=a.icon)URL.revokeObjectURL(u)}
i.onerror=()=>face.replaceChildren(a.name[0].toUpperCase())
i.src=u
face.append(i)
}else face.textContent=a.name[0]?.toUpperCase()||'?'
n.textContent=n.title=a.name;m.textContent=meta
b.append(face,n,m)
b.onclick=go
li.append(b)
if(more){
const x=document.createElement('button')
x.className='more'
x.setAttribute('aria-label','Options for '+a.name)
x.innerHTML='<svg viewBox="0 0 18 18"><circle cx="3" cy="9" r="1.8"/><circle cx="9" cy="9" r="1.8"/><circle cx="15" cy="9" r="1.8"/></svg>'
x.onclick=more
li.append(x)
}
return li
}
function draw(){
const out=[...apps].sort((a,b)=>b.added-a.added).map(a=>tile(a,()=>play(a),mb(a.size),()=>edit(a)))
for(const h of hosted)if(!apps.some(a=>a.src==h.src))out.push(tile(h,()=>host(h),'Not opened yet'))
$('shelf').replaceChildren(...out)
document.body.classList.toggle('bare',!out.length)
}
async function host(h){
const a=apps.find(a=>a.src==h.src)||await job(async()=>{
const n=decodeURIComponent(h.src.split('/').pop()),b=await pull(h.src,'Downloading '+h.name+'.')
return add(new Map([[n,{size:b.size,get:async()=>b}]]),h.name,{src:h.src,name:h.name})
})
if(a)play(a)
}
async function pack(a){
const c=await caches.open(FILES),p=`${HOME}run/${a.id}/`,j={name:a.name,entry:a.entry},files=new Map
for(const r of await c.keys())if(r.url.startsWith(p))files.set(decodeURIComponent(r.url.slice(p.length)),{get:async()=>(await c.match(r)).blob()})
if(a.icon){j.icon='ggexe-icon';files.set(j.icon,{get:async()=>a.icon})}
const t=new Blob([JSON.stringify(j)])
files.set('ggexe.json',{get:async()=>t})
const b=await zip(files,f=>say('Packing '+a.name,f)),l=document.createElement('a')
l.href=URL.createObjectURL(b)
l.download=a.name.replace(/[^\p{L}\p{N} ._-]+/gu,'').trim()+'.ggexe'
l.click()
setTimeout(()=>URL.revokeObjectURL(l.href),60000)
}
function edit(a){
const d=$('info')
$('iname').value=a.name
$('imeta').textContent=`${mb(a.size)}, added ${new Date(a.added).toLocaleDateString()}`
d.returnValue=''
d.onclose=async()=>{
if(!d.returnValue)return
if(d.returnValue=='drop')return job(()=>remove(a))
a.name=$('iname').value.trim()||a.name
await tx('readwrite',s=>s.put(a)).catch(fail)
draw()
if(d.returnValue=='save')job(()=>pack(a))
}
d.showModal()
}
const open=async(list,name)=>{const a=await job(()=>add(new Map(list.filter(x=>x[0])),name));if(a)play(a)}
const wrap=f=>({size:f.size,get:async()=>f})
async function walk(e,out){
if(e.isFile)return out.push([clean(e.fullPath),wrap(await new Promise((a,b)=>e.file(a,b)))])
const r=e.createReader()
for(let l;(l=await new Promise((a,b)=>r.readEntries(a,b))).length;)for(const x of l)await walk(x,out)
}
$('files').onclick=$('drop').onclick=()=>$('pickF').click()
$('folder').onclick=()=>$('pickD').click()
$('pickF').onchange=e=>{const l=[...e.target.files];e.target.value='';if(l.length)open(l.map(f=>[clean(f.name),wrap(f)]),l[0].name.replace(/\.[^.]+$/,''))}
$('pickD').onchange=e=>{const l=[...e.target.files];e.target.value='';if(l.length)open(l.map(f=>[clean(f.webkitRelativePath),wrap(f)]),l[0].webkitRelativePath.split('/')[0])}
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('over')})
addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('over')})
addEventListener('drop',async e=>{
e.preventDefault()
document.body.classList.remove('over')
const l=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean)
if(!l.length||live)return
const out=[]
try{for(const x of l)await walk(x,out)}catch(x){return fail(x)}
open(out,l[0].name.replace(/\.(exe|zip|ggexe|7z|rar|html?)$/i,''))
})
$('shut').onclick=()=>$('fault').hidden=true
$('quit').onclick=stop
$('again').onclick=()=>live&&mount(live)
$('full').onclick=()=>{const f=frame();f?.requestFullscreen?.().then(()=>f.contentWindow?.focus(),fail)}
async function boot(){
if(!('serviceWorker'in navigator)||!self.caches)throw new Nope('ExeLib has to be opened from a website or localhost, not as a file. Run start.exe, or host the folder on GitHub Pages.')
await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'})
await navigator.serviceWorker.ready
db=await openDb()
apps=await tx('readonly',s=>s.getAll())
hosted=await fetch('library.json',{cache:'no-cache'}).then(r=>r.ok?r.json():[]).catch(()=>[])
draw()
navigator.storage?.persist?.()
const src=new URLSearchParams(location.search).get('play'),h=src&&hosted.find(h=>h.name.toLowerCase()==src.toLowerCase()||h.src==src)
if(h)await host(h)
}
draw()
boot().catch(fail)
