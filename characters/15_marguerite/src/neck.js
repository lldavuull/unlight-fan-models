// 脖子。下巴底下照原畫是一整塊黑影，只在受光的那一側留一條皮膚。
import { body as B, colors as K } from './shape.js';
import { cel, ink3, smooth, spow, surf, table } from './lib.js';
const N = B.neck, [w, f, b] = table(N), y0 = N[0][0], y1 = N.at(-1)[0];
const mat = cel(K.skin[0], K.skin[1], K.ink, { t1: 0, t2: -0.8, noLight: true });
surf({ name: 'neck', bind: 'body', mat, nu: 72, nv: 72, closed: true, line: 1.3,
  S: (u, v) => { const y = y0 + (y1 - y0) * v, a = u * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), m = (f(y) + b(y)) / 2; return [w(y) * spow(s, 0.95), y, m + (f(y) - m) * c]; },
  bias: (u, v) => { const y = y0 + (y1 - y0) * v, d = ((u * 360 + 180) % 360) - 180; // d：0 正前、90 畫面右
    const side = 0.4 * Math.min(d + 52, 84 - d), edge = B.neckShadow - 7 * Math.exp(-((d - 8) ** 2) / 700); // 黑影：只在下巴底下（-52 到 84 度），下緣是中間凹的弧；後頸是一般的暗面
    return ink3(Math.max(y - edge, -side), Math.min(Math.max(y - edge - 8 - 8 * smooth(0, 90, d), -side - 4), Math.abs(d) > 110 ? -1 : 9)); } });
