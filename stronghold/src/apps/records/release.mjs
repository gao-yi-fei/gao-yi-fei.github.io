// The installed release owns the data, UI and engine. No second media tree.
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
export const releaseURL=new URL('../../client/v0.4.2/Stronghold-Protocol/',import.meta.url)
export const root=resolve(fileURLToPath(releaseURL))
export const release=JSON.parse(readFileSync(new URL('package.json',releaseURL),'utf8')).version
assert.equal(release,'0.4.2','Unexpected Stronghold runtime version')
export const version='act3autochess@V3_1_1'
export const dataRoot=resolve(root,'data/versions/act3autochess-v3_1_1')
export const publicRoot=resolve(root,'public')
// Like server/match/host/entry.js, install the season before importing Match,
// terrain, kits or simdata. The HTTP main thread only needs paths.
let boot
async function installVersion(){
 const {getData,getVersionData,setData,versionDataDir}=await import(new URL('server/data.js',releaseURL))
 const {LOBBY_DEFAULT_VERSION}=await import(new URL('shared/versions.js',releaseURL))
 assert.equal(LOBBY_DEFAULT_VERSION,version)
 assert.equal(resolve(versionDataDir(version)),dataRoot)
 const selected=getVersionData(version)
 assert.equal(selected.config.version.id,version)
 setData(selected)
 assert.equal(getData(),selected)
}
export async function runtimeModule(path){
 await (boot??=installVersion())
 return import(new URL(path,releaseURL))
}

