// SPDX-License-Identifier: GPL-3.0-or-later
import {existsSync,mkdirSync,readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs'
import {resolve,dirname,relative} from 'node:path'
const out='web-port/dist/'
const sources=['game.mjs','match-runtime.mjs','terrain.mjs','legacy-support.mjs','release.mjs','native-entry.js','native.css','client-layout.mjs','../../research/src/current/coop-plan.mjs','../../research/src/teams/n20_reprise_supports.mjs','public/index.html','public/map.js','public/main.js','public/style.css','web-port/worker.js','web-port/collection.js','web-port/pictures.js','web-port/end-worker.js','../calculator/ending/engine.mjs','../calculator/ending/space.mjs','../calculator/ending/jobs.mjs','../calculator/ending/pool.mjs','../calculator/ending/index.html','../calculator/ending/ui.mjs','../calculator/ending/style.css','web-port/bridge.js','web-port/adapter.js','web-port/build.mjs','web-port/shell.mjs','web-port/source.mjs']
function stage(k,v){
 const dest=resolve(out,'src',relative('../..',k))
 mkdirSync(dirname(dest),{recursive:true})
 write(dest,v)
}
for(const k of sources)stage(k,read(k))
const script=read('build.mjs','utf8').split('const manifest=')[0]
stage('build.mjs',script)
write(out+'SOURCES.md',`# 卫戍协议协作实验室 · 浏览器版

本目录提供了对 Stronghold Protocol 的修改和构建脚本。引擎与界面使用 GPL-3.0-or-later。保留上游 LICENSE、NOTICE.md 和 THIRD-PARTY-NOTICES.md。游戏素材权利归原权利人。本目录不打包原始图像或游戏数据。

- 上游完整源代码 https://github.com/sganggs/Stronghold-Protocol/tree/v0.4.2
- 此版本的改动与构建源码 https://github.com/gao-yi-fei/gao-yi-fei.github.io/tree/main/stronghold/src
- 仅使用浏览器 Worker、IndexedDB 和本机结算。规则表从上游加载并核验 SHA-256。玩家可关闭新演练战报自动上传。演练记录保存在本机，导出或导入文件不会上传。

## Rebuild from src

Use Node.js 22 or newer. Run in the src directory. Keep upstream data files byte-exact.

    git -c core.autocrlf=false clone --depth 1 --branch v0.4.2 https://github.com/sganggs/Stronghold-Protocol.git client/v0.4.2/Stronghold-Protocol
    cd apps/records
    npm install --prefix testing esbuild@0.28.2
    node build.mjs
    node web-port/build.mjs
    node web-port/shell.mjs
    node web-port/source.mjs

Serve only web-port/dist on HTTPS or localhost. The browser build is public. Share the plain directory URL. No invitation file or server is needed. Imported games are replayed locally and saved as new copies. Do not publish any private files.
`)
const secrets=['invite','key'].map(k=>'private/'+k+'.txt').filter(p=>existsSync(p)).map(p=>read(p,'utf8').trim()).filter(Boolean)
for(const file of readdirSync(out,{recursive:true,withFileTypes:true}).filter(f=>f.isFile())){
 const content=read(resolve(file.parentPath,file.name),'utf8')
 if(secrets.some(s=>content.includes(s))||/C:[\\/]Users[\\/]|D:[\\/]Codex[\\/]|gh[pousr]_[\w]{20,}/i.test(content))throw Error('Check '+file.name)
}
console.log('Checked static output')
