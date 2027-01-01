import { build } from 'esbuild'; import { writeFileSync, mkdirSync } from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', charset: 'utf8', alias: { 'three/addons': './node_modules/three/examples/jsm' } });
mkdirSync('dist', { recursive: true });
const CSS = `
body{margin:0;overflow:hidden;font:14px system-ui,"Microsoft JhengHei",sans-serif;touch-action:none}
canvas{display:block}
#bar{position:fixed;left:0;right:0;bottom:10px;display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 10px;pointer-events:none;z-index:3}
#dock,#drawer{pointer-events:auto}
#dock{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:6px 8px;background:#ffffffeb;backdrop-filter:blur(8px);border:1px solid #66368633;border-radius:14px;box-shadow:0 6px 20px #2b18401f}
#dock .tab{padding:6px 14px;border-radius:10px;font-weight:600}
#drawer{width:min(96vw,880px);max-height:min(48vh,360px);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 12px;background:#fffffff2;backdrop-filter:blur(10px);border:1px solid #66368633;border-radius:14px;box-shadow:0 8px 26px #2b184024;box-sizing:border-box}
#drawer.shut{display:none}
.pane{display:none;flex-direction:column;gap:8px}
.pane.on{display:flex}
.grp{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.glab{font-size:12px;font-weight:600;color:#663686;background:#f3ebf9;border-radius:6px;padding:3px 7px;white-space:nowrap}
.grow{display:flex;flex-wrap:wrap;gap:5px;flex:1}
#faces{display:flex;flex-direction:column;gap:7px}
#faces button{padding:4px 9px;display:inline-flex;align-items:baseline;gap:4px}
#faces button small{font-size:11px;opacity:.72;font-weight:400}
#faces button.on small{opacity:.92}
#go{border-color:#a5305a;color:#a5305a}
#go:disabled{opacity:.45;cursor:default}
button{border:1px solid #6636864d;background:#fff;color:#432;border-radius:8px;padding:5px 11px;cursor:pointer;font:inherit;transition:background .12s,color .12s}
button:hover{background:#f1e8f7}
button.on,button.on:hover{background:#663686;border-color:#663686;color:#fff}
#panel{position:fixed;right:10px;top:10px;width:min(264px,calc(100vw - 20px));max-height:calc(100vh - 96px);overflow:auto;background:#fffe;border:1px solid #66368633;border-radius:12px;padding:8px 12px 12px;color:#432;font-size:13px;box-sizing:border-box;z-index:4}
#panel div{display:flex;flex-wrap:wrap;gap:4px}
#panel button{padding:3px 8px;border-radius:6px}
#panel h4{margin:10px 0 5px;font-size:13px}
#panel p{margin:6px 0;line-height:1.5}
#panel input{width:150px;vertical-align:middle}
#panel.shut{display:none}
#hush{position:fixed;right:10px;bottom:14px;z-index:5;padding:6px 11px;border-radius:10px;background:#ffffffeb;box-shadow:0 4px 12px #2b18401a}
body.hush #bar,body.hush #panel{display:none}
#wait{position:fixed;inset:0;display:grid;place-content:center;gap:10px;text-align:center;color:#f3e9f7;background:linear-gradient(#2f3069,#7b5a93 55%,#e59a86);z-index:9;font-size:17px;letter-spacing:.08em}
#wait small{font-size:13px;opacity:.84}
#toast{position:fixed;left:12px;top:12px;z-index:6;padding:6px 12px;border-radius:999px;font-size:12px;color:#f6eefb;background:#3a2554d9;backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .2s}
#toast.show{opacity:1}
#gate{position:fixed;inset:0;z-index:20;display:none;place-items:center;padding:16px;background:#1a102688;backdrop-filter:blur(4px);touch-action:auto}
#gate.open{display:grid}
#gate .gbox{width:min(340px,100%);background:#fff;border:1px solid #6636864d;border-radius:14px;padding:18px 20px;box-shadow:0 12px 36px #1c0f2e40;color:#432;box-sizing:border-box}
#gate h3{margin:0 0 8px;font-size:16px;color:#663686}
#gate p{margin:0 0 10px;font-size:13px;line-height:1.5}
#gate input{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #66368666;border-radius:8px;font:inherit;color:#432;outline:none}
#gate input:focus{border-color:#663686;box-shadow:0 0 0 2px #66368626}
#gate .gerr{min-height:18px;margin:6px 0 10px;font-size:12px;color:#b3261e}
#gate .gact{display:flex;justify-content:flex-end;gap:8px}
@media(max-width:640px){
  #bar{bottom:8px;padding:0 6px}
  #dock{gap:4px;padding:5px 6px}
  #dock .tab{padding:5px 10px;font-size:13px}
  #drawer{max-height:46vh;padding:8px 10px}
  button{padding:5px 9px;font-size:13px}
  #hush{right:8px;top:8px;bottom:auto;padding:5px 9px;font-size:12px}
}
`.trim().replace(/\n+/g, '');
writeFileSync('dist/index.html', `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>Sheri 3D</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}</style><div id="bar"></div><div id="panel"></div><button id="hush">藏按鈕</button><div id="toast">背景與站姿載入中…</div><div id="wait">雪莉準備中…<small>正在建置極速 3D 模型…</small></div><script>window.onerror=(m,s,l,c,e)=>{window.err=m+' '+(e&&e.stack||'').slice(0,600);(document.querySelector('#wait')||{}).textContent='載入失敗：'+m}</script><script>setTimeout(()=>{${r.outputFiles[0].text.replaceAll('</script', '<\\/script')}
},40)</script></html>`);
console.log('ok', (r.outputFiles[0].text.length / 1024) | 0, 'KB');
