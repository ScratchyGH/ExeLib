const L=new TextDecoder('latin1'),T=new TextDecoder(),W=new TextDecoder('utf-16le')
export const u8=async b=>new Uint8Array(await b.arrayBuffer())
const dv=a=>new DataView(a.buffer,a.byteOffset,a.byteLength)
const EXT=/[^\/]\.(html?|m?js|css|json|png|jpe?g|webp|gif|avif|svg|ico|cur|wasm|mp3|ogg|wav|m4a|flac|opus|mp4|webm|glb|gltf|bin|ttf|otf|woff2?|txt|xml|pck|data|mem|fbx|obj|mtl|hdr|exr|ktx2?|basis|dds|atlas|fnt|csv|dat|zip|map|webmanifest|unityweb|br|gz|glsl|vert|frag)$/i
export class Nope extends Error{}
const file=b=>({size:b.size,get:async()=>b})
const piped=(b,s)=>new Response(b.stream().pipeThrough(s)).blob()
const inflate=(b,f)=>piped(b,new DecompressionStream(f))
export const clean=p=>{
const s=p.replace(/\\/g,'/').split('/').filter(x=>x&&x!='.')
return s.includes('..')||s[0]=='__MACOSX'?'':s.join('/')
}
const base=p=>p.split('/').pop()
const stem=p=>base(p).replace(/\.[^.]+$/,'')
const dir=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')+1):''
export function find(a,s,i=0){
const p=typeof s=='string'?Uint8Array.from(s,c=>c.charCodeAt()):s
for(;(i=a.indexOf(p[0],i))>=0;i++){
let j=1
while(j<p.length&&a[i+j]==p[j])j++
if(j==p.length)return i
}
return -1
}
export async function unzip(blob){
const n=blob.size,s=Math.max(0,n-262144),t=await u8(blob.slice(s)),v=dv(t)
let i=t.length-22
for(;i>=0;i--)if(t[i]==80&&v.getUint32(i,true)==0x06054b50)break
if(i<0)return null
let count=v.getUint16(i+10,true),size=v.getUint32(i+12,true),off=v.getUint32(i+16,true),end=s+i
if(i>=20&&v.getUint32(i-20,true)==0x07064b50){
const e=dv(await u8(blob.slice(s+i-76,s+i-20)))
if(e.getUint32(0,true)==0x06064b50){
count=Number(e.getBigUint64(32,true));size=Number(e.getBigUint64(40,true));off=Number(e.getBigUint64(48,true));end=s+i-76
}
}
const shift=end-size-off
if(shift<0)return null
const c=await u8(blob.slice(off+shift,end)),d=dv(c),out=new Map
for(let p=0,k=0;k<count&&p+46<=c.length&&d.getUint32(p,true)==0x02014b50;k++){
const m=d.getUint16(p+10,true),flag=d.getUint16(p+8,true),nl=d.getUint16(p+28,true),xl=d.getUint16(p+30,true)
let cs=d.getUint32(p+20,true),us=d.getUint32(p+24,true),lo=d.getUint32(p+42,true)
const raw=T.decode(c.subarray(p+46,p+46+nl)),name=clean(raw)
for(let x=p+46+nl,q=x+xl;x+4<=q;x+=4+d.getUint16(x+2,true))if(d.getUint16(x,true)==1){
let y=x+4
if(us==0xffffffff){us=Number(d.getBigUint64(y,true));y+=8}
if(cs==0xffffffff){cs=Number(d.getBigUint64(y,true));y+=8}
if(lo==0xffffffff)lo=Number(d.getBigUint64(y,true))
}
if(name&&!/[\/\\]$/.test(raw)){
if(flag&1)throw new Nope('That archive is password protected.')
const at=lo+shift
out.set(name,{size:us,method:m,get:async()=>{
const h=dv(await u8(blob.slice(at,at+30))),b=at+30+h.getUint16(26,true)+h.getUint16(28,true),z=blob.slice(b,b+cs)
if(m==0)return z
if(m==8)return inflate(z,'deflate-raw')
throw new Nope('That zip uses a compression type ExeLib can\'t read.')
}})
}
p+=46+nl+xl+d.getUint16(p+32,true)
}
return out.size?out:null
}
export async function asar(blob){
const h=dv(await u8(blob.slice(0,16)))
if(blob.size<16||h.getUint32(0,true)!=4)return null
const at=8+h.getUint32(4,true),j=JSON.parse(await blob.slice(16,16+h.getUint32(12,true)).text()),out=new Map
const walk=(n,p)=>{
for(const[k,e]of Object.entries(n.files||{})){
if(e.files)walk(e,p+k+'/')
else if(e.unpacked)out.set(p+k,{size:e.size,unpacked:true})
else if(e.offset!=null){const o=at+Number(e.offset);out.set(p+k,file(blob.slice(o,o+e.size)))}
}
}
walk(j,'')
return out.size?out:null
}
const crcT=Uint32Array.from({length:256},(_,n)=>{for(let k=8;k--;)n=n&1?0xedb88320^n>>>1:n>>>1;return n})
const crc=a=>{let c=-1;for(let i=0;i<a.length;i++)c=crcT[(c^a[i])&255]^c>>>8;return~c>>>0}
export async function zip(files,tick){
const parts=[],cd=[],E=new TextEncoder
let off=0,k=0
for(const[name,f]of files){
const b=await f.get(),a=await u8(b),n=E.encode(name),c=crc(a)
let z=a.length?await piped(b,new CompressionStream('deflate-raw')):b,m=8
if(z.size>=b.size){z=b;m=0}
const h=new DataView(new ArrayBuffer(30)),e=new DataView(new ArrayBuffer(46))
h.setUint32(0,0x04034b50,true);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true)
for(const[x,o]of[[h,4],[e,6]]){
x.setUint16(o,20,true);x.setUint16(o+2,2048,true);x.setUint16(o+4,m,true);x.setUint16(o+8,33,true)
x.setUint32(o+10,c,true);x.setUint32(o+14,z.size,true);x.setUint32(o+18,a.length,true);x.setUint16(o+22,n.length,true)
}
e.setUint32(42,off,true)
parts.push(h,n,z);cd.push(e,n)
off+=30+n.length+z.size
if(off>0xfffffffe)throw new Nope('That\'s over 4 GB, which is more than a browser can hold.')
tick?.(++k/files.size)
}
const size=cd.reduce((s,x)=>s+x.byteLength,0),q=new DataView(new ArrayBuffer(22))
q.setUint32(0,0x06054b50,true);q.setUint16(8,files.size,true);q.setUint16(10,files.size,true);q.setUint32(12,size,true);q.setUint32(16,off,true)
return new Blob([...parts,...cd,q],{type:'application/zip'})
}
export async function pe(blob){
const a=await u8(blob.slice(0,65536)),v=dv(a)
if(a.length<64||a[0]!=77||a[1]!=90)return null
const o=v.getUint32(60,true)
if(o+256>a.length||v.getUint32(o,true)!=0x4550)return null
const ns=v.getUint16(o+6,true),os=v.getUint16(o+20,true),p=o+24,wide=v.getUint16(p,true)==0x20b
const image=wide?Number(v.getBigUint64(p+24,true)):v.getUint32(p+28,true),dd=p+(wide?112:96),sections=[]
for(let i=0;i<ns;i++){
const s=p+os+i*40
if(s+40>a.length)break
sections.push({name:L.decode(a.subarray(s,s+8)).replace(/\0+$/,''),va:v.getUint32(s+12,true),raw:v.getUint32(s+16,true),ptr:v.getUint32(s+20,true),flags:v.getUint32(s+36,true)})
}
return{bits:wide?64:32,image,sections,rsrc:v.getUint32(dd+16,true)}
}
export async function icon(blob,p){
const s=p?.sections?.find(s=>p.rsrc>=s.va&&p.rsrc<s.va+s.raw)
if(!p?.rsrc||!s)return null
const a=await u8(blob.slice(s.ptr,s.ptr+s.raw)),v=dv(a),root=p.rsrc-s.va
const list=o=>Array.from({length:v.getUint16(o+12,true)+v.getUint16(o+14,true)},(_,i)=>[v.getUint32(o+16+i*8,true),v.getUint32(o+20+i*8,true)])
const leaf=o=>{
while(o&0x80000000)o=list(root+(o&0x7fffffff))[0][1]
const r=v.getUint32(root+o,true)-s.va
return a.subarray(r,r+v.getUint32(root+o+4,true))
}
const type=t=>{const e=list(root).find(e=>e[0]==t);return e?list(root+(e[1]&0x7fffffff)):[]}
const g=type(14)[0]
if(!g)return null
const d=leaf(g[1]),w=dv(d)
let best=null
for(let i=0;i<w.getUint16(4,true);i++){
const e=6+i*14,px=d[e]||256,score=px*100+w.getUint16(e+6,true)
if(!best||score>best.score)best={e,score}
}
const id=w.getUint16(best.e+12,true),h=type(3).find(e=>e[0]==id)
if(!h)return null
const img=leaf(h[1])
if(img[0]==137&&img[1]==80)return new Blob([img],{type:'image/png'})
const head=new Uint8Array(22)
head.set([0,0,1,0,1,0]);head.set(d.subarray(best.e,best.e+12),6);head[18]=22
return new Blob([head,img],{type:'image/x-icon'})
}
export function table(a,p){
const w=p.bits/8,wide=w==8,v=dv(a),out=new Map
const at=x=>{const r=x-p.image;for(const s of p.sections)if(r>=s.va&&r<s.va+s.raw)return s.ptr+r-s.va;return -1}
const ptr=i=>wide?v.getUint32(i,true)+v.getUint32(i+4,true)*4294967296:v.getUint32(i,true)
for(const s of p.sections){
if(s.flags&0x20000000||/^\.?(rsrc|reloc|debug|symtab|zdebug)/.test(s.name))continue
const end=Math.min(s.ptr+s.raw,a.length)-4*w
for(let i=s.ptr;i<=end;i+=w){
const n=v.getUint32(i+w,true)
if(n<4||n>300||wide&&v.getUint32(i+12,true))continue
const x=at(ptr(i))
if(x<0||x+n>a.length)continue
const name=L.decode(a.subarray(x,x+n))
if(!EXT.test(name)||/[^\x20-\x7e]/.test(name))continue
const y=at(ptr(i+2*w)),m=ptr(i+3*w)
if(y<0||!m||y+m>a.length)continue
const k=clean(name)
const d=a.subarray(y,y+m)
if(k&&(!out.has(k)||/\.html?$/i.test(k)&&!markup(out.get(k))&&markup(d)))out.set(k,d)
}
}
return out
}
const markup=a=>/^[\s\ufeff]*<(!doctype|html|!--|head|meta|script|\?xml)/i.test(T.decode(a.subarray(0,400)))
export function carve(a){
let best=null,i=0
const v=dv(a)
for(;(i=a.indexOf(60,i))>=0;i++){
const c=a[i+1]
if(c!=33&&c!=104&&c!=72)continue
if(!/^<(!doctype html|html[\s>])/i.test(L.decode(a.subarray(i,i+15))))continue
let e=a.indexOf(0,i)
if(e<0)e=a.length
let len=0
for(const g of[4,7])if(i>=g){const n=v.getUint32(i-g,true)-(g-4);if(n>400&&n>=e-i-8&&i+n<=a.length&&/<\/html>\s*$/i.test(L.decode(a.subarray(i+n-40,i+n))))len=n}
if(!len){
const k=L.decode(a.subarray(i,e)).toLowerCase().lastIndexOf('</html>')
len=k<0?e-i:k+7
}
const h=a.subarray(i,i+len)
if(len>400&&(!best||len>best.length)&&(find(h,'<script')>=0||find(h,'<SCRIPT')>=0))best=h
i+=Math.max(len,14)
}
return best
}
export async function installer(a,blob){
const magic=[77,69,73,12,11,10,11,14]
let i=-1,j=-1
while((j=find(a,magic,j+1))>=0)i=j
if(i<0)return null
const v=dv(a),start=i+88-v.getUint32(i+8),out=new Map
if(start<0)return null
let p=start+v.getUint32(i+12)
const end=p+v.getUint32(i+16)
while(p+18<end&&end<=a.length){
const n=v.getUint32(p),at=start+v.getUint32(p+4),cs=v.getUint32(p+8),us=v.getUint32(p+12),z=a[p+16]
if(n<18)break
const name=clean(T.decode(a.subarray(p+18,p+n)).replace(/\0.*$/s,''))
if(EXT.test(name)){const b=blob.slice(at,at+cs);out.set(name,{size:us,get:()=>z?inflate(b,'deflate'):Promise.resolve(b)})}
p+=n
}
out.python=true
return out
}
export function entry(files,pkg){
const html=[...files.keys()].filter(k=>/\.html?$/i.test(k)&&!/(^|\/)node_modules\//.test(k))
if(!html.length)return null
const low=new Map(html.map(k=>[k.toLowerCase(),k]))
for(const x of pkg||[]){const h=low.get(clean(x).toLowerCase())||html.find(k=>k.toLowerCase().endsWith('/'+clean(x).toLowerCase()));if(h)return h}
const score=k=>k.split('/').length*10-(/(^|\/)index\.html?$/i.test(k)?35:0)+(/(licen[sc]e|credits|readme|changelog|help|manual|splash|error|offline|test)/i.test(k)?60:0)
return html.sort((a,b)=>score(a)-score(b)||a.length-b.length)[0]
}
async function electron(files){
const hints=[]
for(const k of files.keys())if(/(^|\/)package\.json$/.test(k)&&!k.includes('node_modules/')&&k.split('/').length<3){
let j
try{j=JSON.parse(await(await files.get(k).get()).text())}catch{continue}
const m=String(j.main||'index.js')
if(/\.html?($|\?)/i.test(m)){hints.push(dir(k)+m.replace(/^\w+:\/\/[^\/]*\//,'').replace(/[?#].*/,''));continue}
const f=files.get(clean(dir(k)+m))||files.get(clean(dir(k)+m+'.js'))||files.get(clean(dir(k)+m+'/index.js'))
if(!f?.get)continue
const s=await(await f.get()).text()
for(const c of s.matchAll(/load(?:File|URL)\s*\(([^;]{0,300})/g)){
const q=[...c[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map(x=>x[1].replace(/\$\{[^}]*\}/g,'')),h=q.findIndex(x=>/\.html?/i.test(x))
if(h>=0)hints.push(q.slice(0,h+1).filter(x=>!/^(file|https?):?$/.test(x)&&!x.includes('..')).join('/').replace(/^\w+:\/+/,'').replace(/[?#].*/,''),q[h])
}
}
return hints
}
const sub=(files,p)=>{const m=new Map;for(const[k,f]of files)if(k.startsWith(p)&&k.length>p.length)m.set(k.slice(p.length),f);return m}
function strip(files){
for(;;){
const k=[...files.keys()],r=k[0]?.includes('/')?k[0].slice(0,k[0].indexOf('/')+1):''
if(!r||!k.every(x=>x.startsWith(r)))return files
files=sub(files,r)
}
}
const has=async f=>{if(!f)return false;const s=await(await f.get()).slice(0,4e6).text();return/<script|<canvas|<iframe/i.test(s)}
async function web(files,hints){
const e=entry(files,hints||await electron(files))
if(!e||!await has(files.get(e)))return null
return{files,entry:e}
}
async function payload(blob,p,ctx){
const z=await unzip(blob).catch(()=>null)
if(z){
const w=await web(z)
if(w)return w
}
if(blob.size>1.9e9)return null
const a=await u8(blob),nsis=find(a,'NullsoftInst')>=0,seven=find(a,[55,122,188,175,39,28])
if(nsis||seven>=0){
ctx.say?.('Unpacking installer')
const m=await ctx.extract(blob,true).catch(()=>null)
if(m?.size){const r=await inside(m,ctx);if(r)return r}
}
const py=await installer(a,blob)
if(py){
const w=py.size&&await web(py,[])
if(w)return w
throw new Nope('This is a Python program packed into an .exe with no web page inside, so there\'s nothing a browser can run.')
}
const t=table(a,p),html=[...t].filter(([k])=>/\.html?$/i.test(k))
if(html.length){
let files=null
if(html.some(([,b])=>markup(b)))files=new Map([...t].filter(([k,b])=>!/\.html?$/i.test(k)||markup(b)).map(([k,b])=>[k,file(new Blob([b]))]))
else if(ctx.brotli){
files=new Map
for(const[k,b]of t)try{files.set(k,file(new Blob([await ctx.brotli(b)])))}catch{}
}
const w=files&&await web(files,[])
if(w)return w
}
const c=carve(a)
if(c)return{files:new Map([['index.html',file(new Blob([c]))]]),entry:'index.html'}
const says=s=>find(a,s)>=0
if(says('app.asar')&&a.length>4e7)throw new Nope('This is only the Electron shell. Open the whole folder it came in, so ExeLib can reach the resources folder.')
if(says('package.nw')&&a.length>1e6)throw new Nope('This is only the NW.js shell. Open the whole folder it came in.')
return null
}
async function inside(files,ctx){
const names=[...files.keys()]
for(const k of names)if(/(^|\/)(app|electron)\.asar$|\.neu$/i.test(k)){
const m=await asar(await files.get(k).get()).catch(()=>null)
if(!m)continue
for(const[n,f]of m)if(f.unpacked){const u=files.get(k+'.unpacked/'+n);u?m.set(n,u):m.delete(n)}
const w=await web(m)
if(w)return w
}
for(const k of names)if(/(^|\/)(package\.nw|app\.nw)$/i.test(k)){const m=await unzip(await files.get(k).get()),w=m&&await web(m);if(w)return w}
for(const k of names){
const r=k.match(/^(.*?(?:resources\/app|package\.nw))\/package\.json$/i)
if(r){const w=await web(sub(files,r[1]+'/'));if(w)return w}
}
return null
}
const rank=(files,k)=>(/unins|setup|install|crash|redist|helper|vcred|dxweb|config|launcher|notification|dotnet|oalinst/i.test(base(k))?1e12:0)+k.split('/').length*1e10-files.get(k).size
const DULL=/^(game|index|nw|app|main|player|start|run|launcher|electron|webview|project|my ?game)$/i
export async function analyze(files,ctx={}){
let label=ctx.name||''
for(let k=0;k<3&&files.size==1;k++){
const[[n,f]]=files
if(!/\.(ggexe|zip|7z|rar|cab|msi|nw)$/i.test(n))break
label=stem(n)
const b=await f.get()
let m=await unzip(b)
if(!m||[...m.values()].some(x=>x.method&&x.method!=8)){ctx.say?.('Unpacking '+base(n));m=await ctx.extract(b,false)}
if(!m?.size)throw new Nope('That archive is empty or damaged.')
files=m
}
files=strip(files)
if(files.has('ggexe.json')){
let j={}
try{j=JSON.parse(await(await files.get('ggexe.json').get()).text())}catch{throw new Nope('The ggexe.json in that file isn\'t valid JSON.')}
files.delete('ggexe.json')
const pic=j.icon&&files.get(clean(j.icon)),r={name:String(j.name||label),icon:pic?await pic.get():null}
if(pic)files.delete(clean(j.icon))
const e=j.entry&&clean(j.entry)
if(e&&files.has(e))return{files,entry:e,...r}
const x=await analyze(new Map(files),{...ctx,name:r.name})
return{...x,name:r.name,icon:r.icon||x.icon}
}
const names=[...files.keys()],exes=names.filter(k=>/\.exe$/i.test(k)).sort((a,b)=>rank(files,a)-rank(files,b)),main=exes[0]
const nm=main&&!DULL.test(stem(main))?stem(main):label||(main?stem(main):stem(names[0]||'App')),done=async r=>{
let pic=null
if(main){const b=await files.get(main).get();pic=await icon(b,await pe(b)).catch(()=>null)}
if(!pic){const k=[...r.files.keys()].filter(k=>/(^|\/)(icon|favicon|logo)[^\/]*\.(png|ico|svg|webp)$/i.test(k)&&!k.includes('node_modules')).sort((a,b)=>a.length-b.length)[0];if(k){const b=await r.files.get(k).get();pic=new Blob([b],{type:mime(k)})}}
return{name:nm,icon:pic,...r}
}
const r=await inside(files,ctx)
if(r)return done(r)
let why=null
for(const k of exes.slice(0,4)){
const b=await files.get(k).get(),p=await pe(b)
if(!p)continue
try{const q=await payload(b,p,ctx);if(q)return done(q)}catch(e){if(!(e instanceof Nope))throw e;why??=e}
}
const w=await web(new Map([...files].filter(([k])=>!/\.(exe|dll|pak|pdb)$/i.test(k)&&!/(^|\/)locales\//.test(k))))
if(w)return done(w)
throw why||new Nope(exes.length?'There\'s no web game inside that .exe. GGExe runs HTML games that were turned into an .exe, not native Windows programs.':'That isn\'t a GGExe. It needs an .exe in it.')
}
const M={html:'text/html;charset=utf-8',htm:'text/html;charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',wasm:'application/wasm',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',ico:'image/x-icon',mp3:'audio/mpeg',ogg:'audio/ogg',opus:'audio/ogg',wav:'audio/wav',m4a:'audio/mp4',flac:'audio/flac',mp4:'video/mp4',webm:'video/webm',glb:'model/gltf-binary',gltf:'model/gltf+json',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf',txt:'text/plain',xml:'text/xml',webmanifest:'application/manifest+json'}
export const mime=p=>M[p.split('.').pop().toLowerCase()]||'application/octet-stream'
