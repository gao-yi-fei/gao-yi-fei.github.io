# 卫戍协议协作实验室 · 浏览器版

本目录提供了对 Stronghold Protocol 的修改和构建脚本。引擎与界面使用 GPL-3.0-or-later。保留上游 LICENSE、NOTICE.md 和 THIRD-PARTY-NOTICES.md。游戏素材权利归原权利人。本目录不打包原始图像或游戏数据。

- 上游完整源代码 https://github.com/sganggs/Stronghold-Protocol/tree/v0.4.2
- 此版本的改动与构建源码 https://github.com/gao-yi-fei/gao-yi-fei.github.io/tree/main/stronghold/src
- 仅使用浏览器 Worker、IndexedDB 和本机结算。规则表从上游加载并核验 SHA-256。导出记录由玩家自行分享。

## Rebuild from src

Use Node.js 22 or newer. Run in the src directory. Keep upstream data files byte-exact.

    git -c core.autocrlf=false clone --depth 1 --branch v0.4.2 https://github.com/sganggs/Stronghold-Protocol.git client/v0.4.2/Stronghold-Protocol
    cd apps/records
    npm install --prefix testing esbuild@0.28.2
    node -e "const fs=require('node:fs');fs.mkdirSync('private',{recursive:true});fs.writeFileSync('private/invite.txt',require('node:crypto').randomBytes(24).toString('hex'),{flag:'wx'})"
    node build.mjs
    node web-port/build.mjs
    node web-port/shell.mjs
    node web-port/source.mjs

Serve only web-port/dist on HTTPS or localhost. Use your own invitation in the URL fragment. This client-side check is a convenience only. Do not publish any private files.
