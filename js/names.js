// 학생 이름. 선생님 컴퓨터(브라우저)에 저장해 두고, 방을 만들 때 그 방에 함께 넣습니다.
import { num } from './engine.js';
const KEY = 'mafia-names';
export const NAMES = {};
export const clean = (s) => String(s ?? '').normalize('NFC').replace(/[^가-힣ㄱ-ㅎa-zA-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8).trim();
export function setNames(o) {
  for (const k in NAMES) delete NAMES[k];
  for (const k in o || {}) { const n = clean(o[k]); if (n) NAMES[k] = n; }
}
export const no = (k) => `${num(k)}번${NAMES[k] ? ' ' + NAMES[k] : ''}`;
// 앞말의 받침에 맞는 조사 붙이기: jo('민수', '을') → '민수를'
const PAIRS = { 이: '가', 을: '를', 은: '는', 과: '와' };
export function jo(word, j) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 === 0 ? PAIRS[j] : j);
}
// 붙여 넣은 글을 번호별 이름으로. "3 민준"처럼 번호가 있으면 그 번호, 없으면 줄 순서
export function parseNames(text, max = 30) {
  let lines = String(text).replace(/\r/g, '').split('\n'), at = 0;
  if (lines.filter((l) => l.trim()).length === 1 && /,/.test(text)) lines = text.split(',');
  const out = {};
  for (const l of lines) {
    const m = l.trim().match(/^(\d{1,2})\s*번?(?:[\s.,:)]+|$)(.*)$/);
    at = m ? +m[1] : at + 1;
    const name = clean((m ? m[2] : l).trim().split('\t')[0]);
    if (name && at >= 1 && at <= max) out['n' + at] = name;
  }
  return out;
}
export const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const save = (o) => { try { if (Object.keys(o).length) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch {} };
