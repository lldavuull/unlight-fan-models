"""發布前檢查：看模型檔、網頁和文字檔有沒有夾帶圖片、個人路徑或信箱。只讀取，不改檔案。

用法：python tools/check_release.py <檔案或資料夾> [更多檔案或資料夾]
自己算圖的預覽放在名為 renders 的資料夾，其他位置的圖片檔都會被列出來。
"""
import json
import os
import re
import struct
import sys

sys.stdout.reconfigure(encoding='utf-8')
IMAGE = ('.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.bmp', '.tga', '.psd')
TEXT = ('.html', '.js', '.mjs', '.ts', '.json', '.md', '.txt', '.css', '.py')
PRIVATE = [
    ('個人資料夾路徑', re.compile(rb'[A-Za-z]:[\\/]{1,4}Users[\\/]{1,4}[^\\/"\'\s<>]{1,60}|/(?:home|Users)/[^/"\'\s<>]{1,60}')),
    ('本機磁碟路徑', re.compile(rb'(?<![A-Za-z])[C-Z]:[\\/]{1,4}[A-Za-z_][\w-]{1,60}[\\/]')),
    ('信箱', re.compile(rb'(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[A-Za-z]{2,24}){1,3}')),
]
LINKED = re.compile(rb'["\'(]([^"\'()\s]{1,200}\.(?:png|jpe?g|webp|avif|gif))["\')]', re.I)


def private(data):
    out = []
    for label, pattern in PRIVATE:
        hits = sorted({m.group(0).decode('utf-8', 'replace') for m in pattern.finditer(data)})
        if hits:
            out.append(f'{label} {len(hits)} 種：' + '、'.join(hits[:5]))
    return out


def check_glb(path):
    with open(path, 'rb') as f:
        if f.read(12)[:4] != b'glTF':
            return ['不是有效的 GLB'], ''
        size, _ = struct.unpack('<I4s', f.read(8))
        raw = f.read(size)
    doc = json.loads(raw)
    bad = [f'夾帶 {len(doc["images"])} 張圖片'] if doc.get('images') else []
    count = ' '.join(f'{k}={len(doc.get(k, []))}' for k in ('meshes', 'materials', 'textures', 'images', 'skins', 'animations', 'nodes'))
    return bad + private(raw), f'{count} asset={json.dumps(doc.get("asset"), ensure_ascii=False)}'


def check_text(path):
    with open(path, 'rb') as f:
        data = f.read()
    bad = []
    embedded = data.count(b'data:' + b'image/')  # 分開寫，才不會把這個檔案自己算進去
    if embedded:
        bad.append(f'內嵌 {embedded} 張圖片')
    linked = sorted({
        m.group(1).decode('utf-8', 'replace')
        for m in LINKED.finditer(data)
        if 'renders/' not in m.group(1).decode('utf-8', 'replace').replace('\\', '/')
    })
    if linked and not path.lower().endswith('.md'):
        bad.append(f'引用 {len(linked)} 個圖片檔：' + '、'.join(linked[:5]))
    return bad + private(data), ''


def targets(args):
    for a in args:
        if os.path.isfile(a):
            yield a
        for root, dirs, names in os.walk(a):
            dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules', '__pycache__', '_site')]
            for n in names:
                yield os.path.join(root, n)


problems = total = 0
for path in targets(sys.argv[1:]):
    ext = os.path.splitext(path)[1].lower()
    info = ''
    if ext == '.glb':
        bad, info = check_glb(path)
    elif ext in TEXT:
        bad, info = check_text(path)
    elif ext in IMAGE:
        own = 'renders' in os.path.normpath(path).split(os.sep)
        bad = [] if own else ['圖片檔，要確認不是官方圖']
    else:
        bad = []
    total += 1
    problems += bool(bad)
    if bad or info:
        print(('要處理' if bad else 'OK'), path, f'{os.path.getsize(path) / 1048576:.1f} MB', info)
        for b in bad:
            print('   -', b)
print(f'檢查 {total} 個檔案，{problems} 個要處理')
sys.exit(1 if problems else 0)
