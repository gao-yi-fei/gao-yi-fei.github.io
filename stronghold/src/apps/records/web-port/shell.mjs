// SPDX-License-Identifier: GPL-3.0-or-later
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {root} from '../release.mjs'
const dir='web-port/dist/'
const str=p=>read(p,'utf8').replaceAll('\r\n','\n')
const put=(k,v)=>write(dir+k,v)
mkdirSync(dir+'native',{recursive:true})
const auth=createHash('sha256').update(str('private/invite.txt').trim()).digest('hex')
const adapter=str('web-port/adapter.js').replace('__INVITE_DIGEST__',auth)
let main=str('public/main.js').replace(/async function api\(b\)\{[\s\S]*?(?=function nav\()/,()=>adapter+'\n')
.replace('src="/native/index.html','src="./native/index.html')
.replace('使用同一浏览器和邀请网址可继续。请保留浏览器 Cookie。','记录保存在当前浏览器，可随时继续。清理网站数据前请导出。')
.replace('一席由你指挥，三名 AI 队友共同迎敌。','一席由你指挥，三名 AI 队友共同迎敌。战斗在你的设备上运行。')
.replace('测试与数据采集','浏览器本地存档')
.replace(/开始演练即同意记录操作[^<]+/,'操作、回退分支和战报自动保存在当前浏览器。可导出记录交给房主复盘。请勿填写个人信息。')
.replace(/本站用随机 Cookie[^<]+/,'演练不依赖房主电脑。记录保存在当前设备，可导出包含种子、分支、操作、战况和批注的 JSON 文件。导出的文件不会自动发送。')
.replaceAll('提交后将锁定本局','导出完整记录').replaceAll('确认提交','下载 JSON').replaceAll('提交这局','导出这局').replaceAll('提交记录','导出记录').replaceAll("btn('submit','提交')","btn('submit','导出')")
.replaceAll('已提交，等待审核','已请求下载演练记录').replaceAll('已提交审核','已请求下载手录记录').replaceAll('提交审核','保存并下载')
.replaceAll('实战投稿','实战手录').replaceAll('手录投稿','手录记录').replaceAll('localStorage.report','localStorage.spLabDraft')
.replace("removeItem('report')","removeItem('spLabDraft')")
.replace(" if(k==='view')"," if(k==='savefile')return api({op:'export',id:s})\n if(k==='view')")
.replace("btn('view:'+g.id,g.status","btn('savefile:'+g.id,'导出')+btn('view:'+g.id,g.status")
put('main.js',main)
put('map.js',str('public/map.js'))
put('worker.js',str('web-port/worker.js'))
put('style.css',str('public/style.css'))
put('index.html',str('public/index.html').replaceAll('="/','="./').replace('<head>','<head><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow">').replace('正在连接模拟引擎…','正在加载演练…').replace('</footer>','　<a style="color:inherit" href="./SOURCES.md">源码与许可</a></footer>').replace('实战投稿','实战手录'))
put('native/index.html',str('runtime/v042/index.html').replaceAll('/native/','./').replace('<meta charset="utf-8">','<meta charset="utf-8"><meta name="referrer" content="no-referrer"><script src="./bridge.js"></script>'))
put('native/bridge.js',str('web-port/bridge.js'))
put('native/client.js',str('runtime/v042/client.js').replace(/\w+\(\)\.catch\(\w+=>console.warn\("2d materials".*?;\s*$/,''))
put('native/client.css',str('runtime/v042/client.css').replace(/url\(['"]?\/(fonts|assets)\/[^)]*\)/g,'none')+'\n.ff-piece.showFallback::after{content:attr(title);font-size:.12rem;background:#162637;color:white;position:absolute;inset:0;display:grid;place-items:center}.ff-board .ff-tile[data-art=wall]{background:#646e73}.ff-tile[data-art=infection]{box-shadow:inset 0 0 0 2px #f49e38}.ff-tile[data-art=forbid]{background:repeating-linear-gradient(45deg,#313940 0 4px,#565e60 4px 6px)}')
for(const n of ['LICENSE','NOTICE.md','THIRD-PARTY-NOTICES.md'])put(n,str(root+'/'+n))

