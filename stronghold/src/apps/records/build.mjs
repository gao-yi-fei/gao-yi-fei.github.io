import {adaptClient} from './client-layout.mjs'
import {build} from './testing/node_modules/esbuild/lib/main.js'
import {resolve,basename} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {root,release,version,publicRoot as core,dataRoot} from './release.mjs'
import assert from 'node:assert/strict'
const vendor=resolve(core,'vendor')
const out='runtime/v042'
mkdirSync(out,{recursive:true})
const names={preact:'preact.module.js','preact/hooks':'hooks.module.js',htm:'htm.module.js'}
const bundle=await build({metafile:true,entryPoints:['native-entry.js'],outfile:out+'/client.js',bundle:true,format:'esm',target:'es2022',minify:true,legalComments:'inline',banner:{js:'/*! Stronghold Protocol contributors. GPL-3.0-or-later. /native/NOTICE.md */'},plugins:[{name:'installed',setup(b){
 adaptClient(b)
 b.onLoad({filter:/detailPanel\.js$/},args=>({contents:readFileSync(args.path,'utf8').replace('CHESS_SECTIONS.map((k) => blocks[k])',"['head','garrison','equip','actions'].map((k) => blocks[k])")}))
 b.onLoad({filter:/render[\\/]textures\.js$/},args=>({contents:readFileSync(args.path,'utf8')+'\nexport {drawArtLayer,DEFAULT_ART_LAYERS,MAT_DRAW,INNER,PROC_UNIT}'}))
 b.onResolve({filter:/vendor\/|^(preact|htm)/},args=>({path:resolve(vendor,names[args.path]||basename(args.path))}))
}}]})
writeFileSync('testing/client-modules.json',JSON.stringify(bundle.metafile))
const html=readFileSync(core+'/index.html','utf8')
const css=[...html.matchAll(/href="(\/css\/[^"]+\.css)"/g)].map(m=>readFileSync(core+m[1],'utf8').replaceAll('url(../fonts','url(/fonts')).join('\n')
writeFileSync(out+'/client.css',css+'\n'+readFileSync('native.css','utf8'))
writeFileSync(out+'/index.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><link rel="stylesheet" href="/native/client.css?v=042a"><body><div id="app"></div><script type="module" src="/native/client.js?v=042a"></script></body></html>')
