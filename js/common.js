// 여러 화면이 함께 쓰는 작은 도구들
import { num, byNum } from './engine.js';
import { isBad } from './filter.js';
import { NAMES, no, jo } from './names.js';
export { no };
export const $ = (s) => document.querySelector(s);
export const keys = (o) => Object.keys(o || {}).sort(byNum);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// 토의 글을 시간 순서로. 막을 말이 들어 있으면 가려서 보여 줌
export const talkList = (chat) => Object.entries(chat || {}).map(([id, m]) => ({ id, ...m })).sort((a, b) => a.at - b.at);
export const bubble = (m, me) => `<p class="say${m.n === me ? ' me' : ''}"><b>${no(m.n)}</b><span>${isBad(m.t) ? '(가려진 글이에요)' : esc(m.t)}</span></p>`;
export const list = (ks) => ks.map(no).join(', ');
export const DAYS = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째', '열째'];
export const day = (r) => (DAYS[r - 1] ? DAYS[r - 1] + ' 날' : r + '일째');
export const isJp = (role) => role === '친일파' || role === '헌병';
// 서재필의 신문 기사 (아침에 모두에게 보임)
const story = (n) => `${jo(no(n.t), '은')} <b>${n.role}</b>${jo(n.role, '이') === n.role + '가' ? '예요' : '이에요'}`;
export const paper = (n) => (n ? `<div class="news"><p class="mast">독립신문</p><p class="head">${story(n)}</p></div>` : '');
// 토의하는 동안 계속 보이는 탈락 안내와 신문 내용
export function gone(pub) {
  const now = keys(pub.last?.out), old = keys(pub.open).filter((k) => !pub.alive?.[k] && !now.includes(k));
  return `<p class="gone"><b>어젯밤 탈락: ${now.length ? list(now) : '없음'}</b>${old.length ? `<span>그 전 탈락: ${old.map((k) => num(k) + '번').join(', ')}</span>` : ''}${pub.last?.news ? `<span class="brief">독립신문: ${story(pub.last.news)}</span>` : ''}</p>`;
}
export const TEAM = { kr: '대한민국 팀', jp: '친일파 팀' };
export const cols = (n) => (n <= 12 ? 6 : n <= 21 ? 7 : n <= 24 ? 8 : 10);
export function clock(pub, now) {
  if (pub.paused) return '멈춤 ' + Math.ceil(pub.left / 1000);
  if (!pub.deadline) return '';
  return String(Math.max(0, Math.ceil((pub.deadline - now) / 1000)));
}
export function title(pub) {
  const d = day(pub.round);
  return { lobby: '대기실', role: '역할 확인', aim: '시작 전 정하기', night: `${d} 밤`, morning: `${d} 아침`, talk: `${d} 토의`, vote: `${d} 투표`, result: `${d} 투표 결과`, end: '게임 끝' }[pub.phase];
}
export function failed(sel, e) {
  console.error(e);
  $(sel).innerHTML = '<div class="join"><h2>연결하지 못했어요</h2><p class="small">와이파이를 확인하고 다시 눌러 주세요.</p><button class="go" onclick="location.reload()">다시 연결하기</button></div>';
}
export const offline = (db) => { let t; db.onConnection((ok) => { clearTimeout(t); if (ok) $('#net').hidden = true; else t = setTimeout(() => { $('#net').hidden = false; }, 2500); }); };
// 역할 공개 명단 (게임이 끝난 뒤에만 씀)
export const people = (reveal, alive, me) => `<div class="people">${keys(reveal).map((k) => { const p = reveal[k]; return `<div class="${isJp(p.role) ? 'jp' : 'kr'}${k === me ? ' me' : ''}"><span class="n">${num(k)}</span><p>${NAMES[k] ? `<em>${NAMES[k]}</em> ` : ''}<b>${p.role}</b> ${p.who || ''}<small>${p.fact || ''}${alive?.[k] ? '' : ' (탈락)'}</small></p></div>`; }).join('')}</div>`;
