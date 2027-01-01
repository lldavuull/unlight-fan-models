// 組裝用：arm0..arm1 之間的零件會被 fit.js 當成手臂調比例
import { root } from './lib.js'; import { sleeve, armBand } from './sleeve.js'; import { cuffs, hand } from './hand.js';
export const arm0 = root.children.length;
for (const s of [1, -1]) { sleeve(s); cuffs(s); armBand(s); hand(s); }
export const arm1 = root.children.length;
