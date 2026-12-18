// SPDX-License-Identifier: GPL-3.0-or-later
import {build} from '../testing/node_modules/esbuild/lib/main.js'
import {readFileSync as read,writeFileSync as write,mkdirSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {root,dataRoot,release,version} from '../release.mjs'
const out=resolve('web-port/dist')
const tableNames=readdirSync(dataRoot).filter(n=>n.endsWith('.json'))
const sums=Object.fromEntries(tableNames.map(n=>[n.slice(0,-5),createHash('sha256').update(read(resolve(dataRoot,n))).digest('hex')]))
const get=path=>read(path,'utf8')
const releaseShim=`export const release='${release}',version='${version}',releaseURL=import.meta.url;
export async function runtimeModule(k){throw Error(k)}`
const banner='/*! Stronghold Protocol contributors · GPL-3.0-or-later · see SOURCES.md */'
const plugin={name:'web-host',setup(b){
 b.onResolve({filter:/^node:assert\/strict$/},()=>({path:'assert',namespace:'browser'}))
 b.onLoad({filter:/.*/,namespace:'browser'},()=>({contents:`function check(t,m){if(!t)throw new Error(m||'操作不可用，请检查当前阶段和部署条件')}check.equal=(a,b,m)=>check(a===b,m||'规则不匹配');export default check;`}))
 b.onLoad({filter:/release\.mjs$/},()=>({contents:releaseShim}))
 b.onLoad({filter:/[\\/]server[\\/]data\.js$/},()=>({contents:`export const getData=()=>globalThis.__rules,getVersionData=getData;export const getConfig=(d=getData())=>d?.config??null,getMode=(id,d=getData())=>d?.config?.modes?.[id]??null;`}))
 b.onLoad({filter:/content[\\/](index|bonds|bands)\.js$/},a=>{
 const src=get(a.path)
 const paths=a.path.endsWith('index.js')?['./kits/index.js',...JSON.parse(src.match(/const DOMAIN_NAMES = (\[.*?\]);/)[1].replaceAll("'",'"')).map(n=>'./'+n+'.js')]:[...src.matchAll(/load\('([^']+)'\)/g)].map(x=>x[1])
 if(!paths.length)throw Error('module map')
 return {contents:src.replace('return await import(path);','switch(path){'+paths.map(p=>'case "'+p+'":return await import("'+p+'");').join('')+'default:throw Error(path)}').replace(/console.error\(\x60\[content\][^\n]+/,'throw e;')}
 })
 b.onLoad({filter:/llmGate\.js$/},()=>({contents:'export const createExternalAI=()=>null, EXTERNAL_BOT=null, llmIntegrationEnabledNow=false'}))
 b.onLoad({filter:/nodeData\.js$/},()=>({contents:'export const loadGenerated=()=>null,loadResearch=()=>({}),reloadGenerated=loadGenerated'}))
 b.onLoad({filter:/[\\/](match-runtime|game|terrain)\.mjs$/},a=>{
 let t=get(a.path).replace("import {readFileSync} from 'node:fs'","const readFileSync=()=>{throw Error('旧档请在原站回放')}")
 t=t.replace(/runtimeModule\('([^']+)'\)/g,(_,name)=>'import('+JSON.stringify(resolve(root,name).replaceAll('\\','/'))+')')
 return {contents:t}
 })
}}
write(out+'/manifest.json',JSON.stringify(sums))
await build({entryPoints:['game.mjs'],outfile:out+'/engine.js',format:'esm',bundle:true,minify:true,platform:'browser',target:'es2022',legalComments:'inline',banner:{js:banner},plugins:[plugin],define:{'process.env.SP_BOT_EMOTES':'"1"','process.env.NODE_ENV':'"production"'}})

