importScripts('vendor/7zz.umd.js')
const run=async(blob,args)=>{
let log=''
const z=await SevenZip({locateFile:f=>'vendor/'+f,print:s=>log+=s+'\n',printErr:s=>log+=s+'\n'})
z.FS.mkdir('/in');z.FS.mkdir('/out')
z.FS.mount(z.WORKERFS,{blobs:[{name:'file',data:blob}]},'/in')
try{z.callMain(['x','/in/file','-o/out','-y',...args])}catch(e){if(e?.name!='ExitStatus')throw e}
const out=[]
const walk=(d,p)=>{
for(const n of z.FS.readdir(d)){
if(n=='.'||n=='..')continue
const f=d+'/'+n
if(z.FS.isDir(z.FS.stat(f).mode))walk(f,p+n+'/')
else{out.push([p+n,new Blob([z.FS.readFile(f)])]);z.FS.unlink(f)}
}
}
walk('/out','')
if(!out.length&&/password|encrypted/i.test(log))throw Error('That archive is password protected.')
return out
}
onmessage=async({data:{blob,slim}})=>{
try{
const skip=slim?['-xr!*.dll','-xr!*.pak','-xr!uninst*']:[]
let out=await run(blob,skip)
if(slim)for(const[n,b]of out.filter(([n])=>/\.7z$/i.test(n)))out=out.filter(x=>x[0]!=n).concat(await run(b,skip))
postMessage({out})
}catch(e){postMessage({error:String(e?.message||e)})}
}
