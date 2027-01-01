// 打包成單一網頁：node build.mjs → dist/index.html（雙擊就能開，不用連網）
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';

const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', charset: 'utf8', loader: { '.json': 'json' }, alias: { 'three/addons': './node_modules/three/examples/jsm' } });
// 套件授權註解裡的作者信箱拿掉（名字和授權文字留著），發布檢查才不會把它當成個人信箱
const js = r.outputFiles[0].text.replace(/(@author [^\n<]+) <[^\n>]+>/g, '$1').replaceAll('</script', '<\\/script'), css = readFileSync('src/style.css', 'utf8').trim().replace(/\s*\n\s*/g, '');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>Marguerite 3D</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="bar"></div><div id="panel"></div><button id="hush">藏按鈕</button><div id="wait">瑪格莉特準備中…<small>正在建置 3D 模型…</small></div><script>window.onerror=(m,s,l,c,e)=>{window.err=m+' '+(e&&e.stack||'').slice(0,600);(document.querySelector('#wait')||{}).textContent='載入失敗：'+m}</script><script>setTimeout(()=>{${js}
},30)</script></html>`);
console.log('ok', (js.length / 1024) | 0, 'KB');
