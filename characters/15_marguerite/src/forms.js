// 型態：左分、右分。左右以畫面為準，看瀏海的缺口在哪一邊；只有瀏海和臉旁的長髮換成鏡射的那一組，臉和衣服不變。
import { parted, setPart } from './hair.js';
import { setCode } from './outfit/top.js';

export const FORMS = {
  左分: { id: 'left', m: -1, from: '立繪、頭像、L1、L4、R3' },
  右分: { id: 'right', m: 1, from: 'L2、L3、L5、R1、R2、技能「月光」「恍惚」「末日幻影」' },
};
/** 表情的出處是哪一種型態。R4、R5 和技能「地獄獵心獸」頭髮散開，看不出分線；自設的表情沒有出處：都不寫，選到時維持原本的型態 */
export const FORM_OF = { 立繪: '左分', 觀察: '左分', 閉目: '左分', 思索: '右分', 忍耐: '右分', 睥睨: '右分', 沉思: '右分', 倦容微笑: '右分', 呼喊: '右分', 垂眼: '右分', 淺笑: '右分' };
/** L1 卡整張左右相反，連胸前的條碼也在另一邊；其他圖的條碼都在畫面右邊 */
const FLIPPED = ['觀察'];

let now = null; export const form = () => now;
/** 換型態。face：目前的表情，決定條碼在哪一邊。回傳新建的零件（每種型態第一次用到才建） */
export function setForm(n, face) {
  const f = FORMS[n]; if (!f) throw new Error(`沒有「${n}」這個型態。可以用：${Object.keys(FORMS).join('、')}`);
  now = n; setCode(FLIPPED.includes(face) ? f.m : 1); return parted() === f.m ? [] : setPart(f.m);
}
