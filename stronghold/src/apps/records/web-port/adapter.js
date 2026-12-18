// Browser adapter. No request is sent to a local computer.
const webWorker=new Worker('./worker.js',{type:'module'})
const secretDigest='__INVITE_DIGEST__'
let pending,crashed=false
const authKey='sp-invite-v1'
webWorker.onmessage=({data:r})=>{
 if(r.progress){$('#busy').textContent=r.progress;return}
 if(r.tables){window.versionData=r.tables;return}
 const task=pending
 if(!task)return
 if(r.error)task.reject(Error(r.error))
 else task.resolve(r.ok)
}
webWorker.onerror=()=>{crashed=true;pending?.reject(Error('模拟线程已中断，请刷新后从记录中继续'))}
function saveReplay(obj){
 const blob=new Blob([JSON.stringify(obj)],{type:'application/json'})
 const href=URL.createObjectURL(blob)
 const a=document.createElement('a')
 a.href=href;a.download='演练-'+obj.id+'.json'
 document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(href),60000)
}
async function api(b){
 if(busy)throw Error('请等待上一条操作')
 if(!sessionStorage.getItem(authKey)&&!localStorage.getItem(authKey)){
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.invite||''))),x=>x.toString(16).padStart(2,'0')).join('')
   if(digest!==secretDigest)throw Error('请使用群内的完整邀请链接或邀请码。')
   localStorage.setItem(authKey,'1')
 }
 if(crashed)throw Error('模拟线程已停止，请刷新后继续')
 delete b.invite
 busy=true
 const wait=$('#busy')
 wait.textContent=['auto','fight'].includes(b.a?.t)?'正在本地逐帧结算…':b.op==='undo'?'正在复原这一步…':'正在加载演练…'
 const t=setTimeout(()=>wait.hidden=false,150)
 try{
   const result=await new Promise((resolve,reject)=>{pending={resolve,reject};webWorker.postMessage(b)})
   $('#conn').innerHTML='<i></i> 本机模拟'
   if(result.download)saveReplay(result.download)
   return result
 }finally{pending=null;busy=false;clearTimeout(t);wait.hidden=true}
}
