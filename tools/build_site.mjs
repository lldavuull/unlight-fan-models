// 建置靜態展示網站至 _site/（供 GitHub Pages 部署或本機預覽）：node tools/build_site.mjs [--build]
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { execSync } from 'child_process';
import { join, resolve } from 'path';

const ROOT = resolve(import.meta.dirname, '..');
const CHARS = join(ROOT, 'characters');
const SITE = join(ROOT, '_site');
const doBuild = process.argv.includes('--build');

// 從角色清單.md 讀取編號、中英文名稱與製作狀態
const roster = new Map();
const rosterPath = join(ROOT, '角色清單.md');
if (existsSync(rosterPath)) {
  const md = readFileSync(rosterPath, 'utf8');
  for (const m of md.matchAll(/^\|\s*(\d{2})\s*\|\s*(?:\[([^|\]]+)\]\([^)]+\)|([^|]+?))\s*\|\s*([^|]+?)\s*\|\s*`(\d{2}_[a-z]+)`\s*\|\s*([^|]+?)\s*\|/gm)) {
    roster.set(m[5], { num: m[1], zh: (m[2] || m[3]).trim(), en: m[4].trim(), slug: m[5], status: m[6].trim() });
  }
}

rmSync(SITE, { recursive: true, force: true });
mkdirSync(SITE, { recursive: true });

const ready = [];
if (existsSync(CHARS)) {
  for (const name of readdirSync(CHARS).sort()) {
    const dir = join(CHARS, name);
    const pkg = join(dir, 'package.json');
    if (!existsSync(pkg)) continue;

    const distHtml = join(dir, 'dist', 'index.html');
    if (doBuild || !existsSync(distHtml)) {
      if (!existsSync(join(dir, 'node_modules'))) {
        console.log(`[install] ${name}`);
        execSync('npm ci', { cwd: dir, stdio: 'inherit' });
      }
      console.log(`[build] ${name}`);
      execSync('npm run build', { cwd: dir, stdio: 'inherit' });
    }
    if (!existsSync(distHtml)) continue;

    const outDir = join(SITE, name);
    mkdirSync(join(outDir, 'renders'), { recursive: true });
    // 在部署版頁面左上角加上返回模型目錄連結（不改動本機離線 dist/index.html）
    const backNav = '<style>#back-catalog{position:fixed;left:10px;top:10px;z-index:5;padding:5px 10px;border-radius:10px;background:#ffffffeb;border:1px solid #6636863d;color:#432;text-decoration:none;font:600 13px/1.2 system-ui,"Microsoft JhengHei",sans-serif;box-shadow:0 4px 12px #2b18401a;backdrop-filter:blur(6px)}#back-catalog:hover{background:#f1e8f7}body.hush #back-catalog{display:none}@media(max-width:640px){#back-catalog{left:8px;top:8px;padding:4px 8px;font-size:12px}}</style><a id="back-catalog" href="../">← 目錄</a>';
    const rawHtml = readFileSync(distHtml, 'utf8');
    const siteHtml = rawHtml.includes('</html>') ? rawHtml.replace('</html>', `${backNav}</html>`) : rawHtml + backNav;
    writeFileSync(join(outDir, 'index.html'), siteHtml, 'utf8');

    const hasPreview = existsSync(join(dir, 'renders/preview.jpg'));
    if (hasPreview) copyFileSync(join(dir, 'renders/preview.jpg'), join(outDir, 'renders/preview.jpg'));
    const hasExpr = existsSync(join(dir, 'renders/expressions.jpg'));
    if (hasExpr) copyFileSync(join(dir, 'renders/expressions.jpg'), join(outDir, 'renders/expressions.jpg'));

    const meta = roster.get(name) ?? { num: name.slice(0, 2), zh: name, en: '', slug: name, status: '已收錄' };
    ready.push({ ...meta, hasPreview, hasExpr });
  }
}

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const cards = ready.map((c) => {
  const isWip = /製作中|預覽|WIP/i.test(c.status || '');
  const badge = c.status ? `<span class="badge${isWip ? ' wip' : ''}">${esc(c.status)}</span>` : '';
  return `
    <article class="card">
      <a class="thumb" href="./${esc(c.slug)}/">
        ${c.hasPreview ? `<img src="./${esc(c.slug)}/renders/preview.jpg" alt="${esc(c.zh)} 3D 模型預覽" loading="lazy">` : '<div class="empty">3D 檢視器</div>'}
      </a>
      <div class="body">
        <div class="toprow"><span class="num">#${esc(c.num)}</span>${badge}</div>
        <h2>${esc(c.zh)}${c.en ? ` <span>${esc(c.en)}</span>` : ''}</h2>
        <div class="actions">
          <a class="btn primary" href="./${esc(c.slug)}/">開啟 3D 檢視器</a>
          ${c.hasExpr ? `<a class="btn" href="./${esc(c.slug)}/renders/expressions.jpg" target="_blank" rel="noopener">表情一覽</a>` : ''}
        </div>
      </div>
    </article>`;
}).join('\n');

const html = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Unlight 同人 3D 模型</title>
<style>
  :root{--bg:#16131f;--card:#211c2e;--line:#3b3154;--txt:#efeaf7;--sub:#b4a9c9;--acc:#8c54b8;--acc2:#a86fd4}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;font:15px/1.6 system-ui,"Microsoft JhengHei",sans-serif;background:radial-gradient(circle at top,#28203c,var(--bg) 55%);color:var(--txt)}
  header,main,footer{max-width:1080px;margin:0 auto;padding:24px 20px}
  header{padding-top:44px;border-bottom:1px solid var(--line)}
  h1{margin:0 0 8px;font-size:28px;letter-spacing:.04em}
  .lead{margin:0;color:var(--sub)}
  .meta{margin-top:12px;font-size:13px;color:var(--sub)}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:20px;margin-top:24px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
  .thumb{display:block;aspect-ratio:16/9;background:#f4f2f8;overflow:hidden}
  .thumb img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .25s}
  .card:hover .thumb img{transform:scale(1.03)}
  .empty{height:100%;display:grid;place-items:center;color:#554}
  .body{padding:16px}
  .toprow{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .num{font-size:12px;color:var(--acc2);font-weight:700;letter-spacing:.06em}
  .badge{font-size:11px;padding:2px 8px;border-radius:999px;background:#3a2854;color:#dfd3f5;border:1px solid #6b4b9e66;white-space:nowrap}
  .badge.wip{background:#473520;color:#f3cb8b;border-color:#b8843b66}
  h2{margin:4px 0 12px;font-size:19px}
  h2 span{font-size:14px;color:var(--sub);font-weight:400}
  .actions{display:flex;flex-wrap:wrap;gap:8px}
  .btn{display:inline-block;padding:7px 14px;border-radius:8px;text-decoration:none;font-size:14px;border:1px solid var(--line);color:var(--txt)}
  .btn:hover{border-color:var(--acc2)}
  .btn.primary{background:var(--acc);border-color:var(--acc);color:#fff}
  .btn.primary:hover{background:var(--acc2)}
  footer{margin-top:40px;border-top:1px solid var(--line);font-size:13px;color:var(--sub)}
</style>
</head>
<body>
<header>
  <h1>Unlight 同人 3D 模型</h1>
  <p class="lead">玩家以程式碼自製的《UNLIGHT》角色 3D 模型，直接於瀏覽器開啟互動檢視，亦可於頁面內即時匯出 GLB 供非商業同人使用。</p>
  <p class="meta">目前收錄：${ready.length} / ${roster.size || ready.length} 位角色 ｜ 不含官方圖片、標誌、音樂與語音</p>
</header>
<main>
  <section class="grid">${cards}
  </section>
</main>
<footer>
  <p>UNLIGHT © 合同会社アンライト・株式会社シィピィエイ（非官方同人作品）。本專案與官方無合作關係，僅供非商業個人與同人活動使用。</p>
</footer>
</body>
</html>
`;

writeFileSync(join(SITE, 'index.html'), html, 'utf8');
console.log(`Site built in _site/ (${ready.length} characters)`);
