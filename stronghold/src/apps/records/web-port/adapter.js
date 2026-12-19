// Browser adapter. No request is sent to a local computer.
const webWorker=new Worker('./worker.js?v=public1',{type:'module'})
let pending,crashed=false
// Old links may still contain a fragment. Only share the plain site URL.
async function shareLink(){
 const url=new URL('./',location.href).href
 try{
  await navigator.clipboard.writeText(url)
  toast('已复制公开链接，直接打开即可演练')
 }catch{
  pop('分享网址','<p>把这条链接发给好友，即可直接进入演练。存档仅保存在各自的浏览器。</p><input id="shareLink" readonly>')
  const el=$('#shareLink')
  el.value=url;el.select()
 }
}
function importReplay(){
 const input=document.createElement('input')
 input.type='file';input.accept='.json,application/json'
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  try{
   await update('restore',{text:await file.text()})
   toast('已在本机保存独立副本，可回退后重打')
  }catch(e){toast(e.message)}
 }
 input.click()
}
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
 if(crashed)throw Error('模拟线程已停止，请刷新后继续')
 busy=true
 const wait=$('#busy')
 wait.textContent=['auto','fight'].includes(b.a?.t)?'正在本地逐帧结算…':b.op==='restore'?'正在本机校验演练…':b.op==='undo'?'正在复原这一步…':'正在加载演练…'
 const t=setTimeout(()=>wait.hidden=false,150)
 try{
   const result=await new Promise((resolve,reject)=>{pending={resolve,reject};webWorker.postMessage(b)})
   $('#conn').innerHTML='<i></i> 本机模拟'
   if(result.download)saveReplay(result.download)
   return result
 }finally{pending=null;busy=false;clearTimeout(t);wait.hidden=true}
}
