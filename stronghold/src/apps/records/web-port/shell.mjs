// SPDX-License-Identifier: GPL-3.0-or-later
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {root} from '../release.mjs'
const dir='web-port/dist/'
const str=p=>read(p,'utf8').replaceAll('\r\n','\n')
const put=(k,v)=>write(dir+k,v)
mkdirSync(dir+'native',{recursive:true})
const adapter=str('web-port/adapter.js')
let main=str('public/main.js').replace(/async function api\(b\)\{[\s\S]*?(?=function nav\()/,()=>adapter+'\n')
.replace('src="/native/index.html','src="./native/index.html')
.replace('const token=location.hash.slice(1)','// Discard old link fragments without reading or storing them.')
.replace(/async function start\(invite\)\{[\s\S]*?\n\}/,`async function start(){
 try{list=await api({op:'list'});home()}
 catch{
  $('#conn').textContent='无法加载'
  app.innerHTML='<section class="panel space"><h2>无法打开本地存档</h2><p>请允许浏览器保存网站数据，再重新加载。</p><button class="primary" id="reloadLab">重新加载</button></section>'
  $('#reloadLab').onclick=()=>location.reload()
 }
}`)
.replace('start(token)','start()')
.replace("if(k==='manual')","if(k==='share')return shareLink()\n if(k==='restore')return importReplay()\n if(k==='manual')")
.replace("btn('help','查看说明 ↗')","'<div class=\"row\">'+btn('share','复制网址','primary')+btn('help','查看说明 ↗')+'</div>'")
.replace("我的记录</h2>'+btn('new','新建演练','primary')+","我的记录</h2><div class=\"row\">'+btn('restore','导入演练 JSON')+btn('new','新建演练','primary')+'</div>'+")
.replace("op==='new'||op==='view'||op==='undo'","op==='new'||op==='view'||op==='restore'||op==='undo'")
.replace('使用同一浏览器和邀请网址可继续。请保留浏览器 Cookie。','可导入浏览器版导出的演练，另存为独立副本。清理网站数据前请导出。')
.replace('一席由你指挥，三名 AI 队友共同迎敌。','一席由你指挥，三名 AI 队友共同迎敌。战斗在你的设备上运行。')
.replace('测试与数据采集','浏览器本地存档')
.replace(/开始演练即同意记录操作[^<]+/,'链接公开，打开即可演练。存档只保存在当前浏览器。可在「我的记录」导入或导出演练。')
.replace(/本站用随机 Cookie[^<]+/,'演练不依赖房主电脑。记录保存在当前设备，可导出包含种子、分支、操作、战况和批注的 JSON 文件。导出的文件不会自动发送。')
.replaceAll('提交后将锁定本局','导出完整记录').replaceAll('确认提交','下载 JSON').replaceAll('提交这局','导出这局').replaceAll('提交记录','导出记录').replaceAll("btn('submit','提交')","btn('submit','导出')")
.replaceAll('已提交，等待审核','已请求下载演练记录').replaceAll('已提交审核','已请求下载手录记录').replaceAll('提交审核','保存并下载')
.replaceAll('实战投稿','实战手录').replaceAll('手录投稿','手录记录').replaceAll('localStorage.report','localStorage.spLabDraft')
.replace("removeItem('report')","removeItem('spLabDraft')")
.replace(" if(k==='view')"," if(k==='savefile')return api({op:'export',id:s})\n if(k==='view')")
.replace("btn('view:'+g.id,g.status","btn('savefile:'+g.id,'导出')+btn('view:'+g.id,g.status")
if(/start\(token\)|邀请码|邀请|等待邀请|__INVITE_DIGEST__|sp-invite-v1|const token=/.test(main)||!main.includes("btn('restore'")||!main.includes("btn('share'"))throw Error('Invalid public shell')
main=main.replace('浏览器本地存档','数据与存档')
 .replace('链接公开，打开即可演练。存档只保存在当前浏览器。可在「我的记录」导入或导出演练。</p>','可在「我的记录」导入或导出本地存档。</p>${sampleChoice()}')
 .replace('接管固定席时，铃兰补位。</p>','接管固定席时，铃兰补位。</p>${d.canSample?sampleChoice():""}')
 .replace(" if(k==='share')", " if(k==='syncSettings')return pop('数据设置',sampleChoice()+'<p>关闭后将清空本机待上传队列。重新开启对新演练生效。</p>')\n if(k==='share')")
 .replace("btn('reason','批注')", "'<button data-upload data-k=syncSettings>数据设置</button>'+btn('reason','批注')")
 .replace(' setTimeout(drawPaths,90)',' syncLabels();setTimeout(drawPaths,90)')
 .replace('导出的文件不会自动发送。','启用上传时，新演练每战结束自动回传种子、操作、回退和战况。批注、手录及导入档不上传。')
put('main.js',main.replace('layout=042a','layout=lab22'))
put('map.js',str('public/map.js'))
put('worker.js',str('web-port/worker.js'))
put('collection.js',str('web-port/collection.js'))
put('style.css',str('public/style.css')+`
.end-link{display:flex;align-items:center;padding:0 12px;font-size:14px;color:#94e6d5;text-decoration:none;white-space:nowrap}.end-link:hover{color:white;background:#1b3530}
@media(max-width:720px){.end-link{font-size:12px;padding:0 5px}}
.lab-option{display:flex;align-items:center;gap:8px;cursor:pointer;color:#9aeed8;font-size:14px;font-weight:600;margin:8px 0}
.lab-option input{margin:0;flex:0 0 17px;width:17px;height:17px;accent-color:#69dcba}
p.sample-info{font-size:13px;line-height:1.55;max-width:65ch;color:#b6c3c0;margin:3px 0 8px}
.intro>.row{flex-wrap:nowrap}
.intro .row button{white-space:nowrap}
#aux [data-upload]{color:#80d8bf;font-size:12px}
#aux [data-k=paths][aria-pressed=true]{background:#1e3732;color:#86f3cf}
#aux .row{flex-wrap:nowrap}
@media(max-width:1020px){#aux .row{gap:0}#aux button{font-size:11px}#aux .row span{display:none}.intro{flex-wrap:wrap}}
@media(max-width:740px){#aux button{padding:1px 3px}#aux [data-upload]{font-size:10px}}
.scene .cell .operator{z-index:4}.scene .cell:has(.operator){z-index:3}
`)
put('index.html',str('public/index.html').replace('</nav>','<a class="end-link" href="./end/">结局站位</a></nav>').replaceAll('="/','="./').replace('src="./main.js"','src="./main.js?v=lab22"').replace('src="./map.js"','src="./map.js?v=lab22"').replace('href="./style.css"','href="./style.css?v=lab22"').replace('<head>','<head><link rel="preconnect" href="https://raw.githubusercontent.com"><link rel="preconnect" href="https://cdn.jsdelivr.net"><meta name="referrer" content="no-referrer">').replace('正在连接模拟引擎…','正在加载演练…').replace('</footer>','　<a style="color:inherit" href="./SOURCES.md">源码与许可</a></footer>').replace('实战投稿','实战手录'))
put('native/index.html',str('runtime/v042/index.html').replaceAll('/native/','./').replaceAll('v=042a','v=lab22').replace('<meta charset="utf-8">','<meta charset="utf-8"><meta name="referrer" content="no-referrer"><script src="./bridge.js?v=lab22"></script>'))
put('native/bridge.js',str('web-port/bridge.js'))
put('native/pictures.js',str('web-port/pictures.js'))
put('native/client.js',str('runtime/v042/client.js').replace(/\w+\(\)\.catch\(\w+=>console.warn\("2d materials".*?;\s*$/,''))
put('native/client.css',str('runtime/v042/client.css').replace(/url\(['"]?\/(fonts|assets)\/[^)]*\)/g,'none'))
for(const n of ['LICENSE','NOTICE.md','THIRD-PARTY-NOTICES.md'])put(n,str(root+'/'+n))


mkdirSync(dir+'end',{recursive:true})
put('end-worker.js',str('web-port/end-worker.js'))
for(const k of ['engine.mjs','jobs.mjs','space.mjs','pool.mjs','ui.mjs','index.html','style.css']){
 const code=str('../calculator/ending/'+k)
 put('end/'+k.replace('.mjs','.js'),code.replaceAll(".mjs'",".js?v=22'"))
}
