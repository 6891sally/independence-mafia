// 선생님 확인 화면. 진행 화면에서 허락한 기기만 볼 수 있습니다.
import { connect } from './net.js';
import { num } from './engine.js';
import { backdrop } from './art.js';
import { $, keys, no, list, title, isJp, failed, offline, talkList, esc } from './common.js';

const q = new URLSearchParams(location.search), KEY = 'mafia-phone' + (q.get('emu') || '');
backdrop();
const box = $('#secret'), D = {};
let db, code = q.get('room') || '', check = 0, ok = false, hidden = true, offs = [], gameOffs = [], gameOf = '', byRole = true, msg = '';
const stop = (a) => { a.forEach((f) => f()); a.length = 0; };
const base = () => `rooms/${code}`;
const ORDER = ['친일파', '헌병', '의열단', '광혜원', '신민회', '서재필', '의사', '독립군', '윤봉길', '독립운동가'];

async function enter(c) {
  if (!/^\d{4}$/.test(c) || !(await db.get(`rooms/${c}/pub`).catch(() => null))) { code = ''; msg = '방 번호를 다시 확인해 주세요.'; return draw(); }
  code = c; msg = '';
  offs.push(db.on(`${base()}/pub`, (v) => { D.pub = v; if (!v) { stop(offs); stop(gameOffs); code = ''; ok = false; msg = '방이 닫혔어요.'; } follow(); draw(); }));
  offs.push(db.on(`${base()}/admins/${db.uid}`, (v) => { ok = v === true; if (!ok) request(); follow(); draw(); }));
}
function request() {
  if (check) return;
  check = 100 + Math.floor(Math.random() * 900);
  db.set(`${base()}/adminReq/${db.uid}`, check).catch(() => { msg = '요청을 보내지 못했어요.'; draw(); });
}
function follow() {
  const g = ok && D.pub && D.pub.phase !== 'lobby' ? `${D.pub.game}/${D.pub.round}` : '';
  if (g === gameOf) return;
  stop(gameOffs); gameOf = g; D.secret = D.picks = D.votes = D.log = D.online = D.chat = null;
  if (!g) return;
  const r = `g${D.pub.game}r${D.pub.round}`;
  for (const [name, p] of [['secret', `secret/g${D.pub.game}`], ['picks', `picks/${r}`], ['votes', `votes/${r}`], ['log', 'gm/log'], ['chat', `chat/${r}`], ['online', 'online']]) gameOffs.push(db.on(`${base()}/${p}`, (v) => { D[name] = v; draw(); }));
}
function draw() {
  const p = D.pub;
  if (!code) { box.innerHTML = `<form class="join"><h1>선생님 확인</h1><p>방 번호를 써 주세요.</p><input id="code" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="방 번호 4자리"><button class="go">들어가기</button><p class="warn">${msg}</p></form>`; return; }
  if (!ok) { box.innerHTML = `<div class="join"><h1>선생님 확인</h1><div class="moon"><p class="big">${check || ''}</p></div><p>진행 화면(TV)에 이 숫자가 나오면 눌러서 허락해 주세요.</p><p class="warn">${msg}</p></div>`; return; }
  if (!p || p.phase === 'lobby') { box.innerHTML = '<div class="join"><h1>선생님 확인</h1><p>연결됐어요. 게임을 시작하면 역할이 나와요.</p></div>'; return; }
  if (hidden || !D.secret) { box.innerHTML = `<div class="join"><h1>선생님 확인</h1><p>모든 학생의 역할이 보여요. 학생이 보지 않는 곳에서 여세요.</p><button class="go" data-act="show">명단 보기</button></div>`; return; }
  const now = p.phase === 'night' ? D.picks : p.phase === 'vote' ? D.votes : null;
  const ks = keys(D.secret); if (byRole) ks.sort((a, b) => ORDER.indexOf(D.secret[a].role) - ORDER.indexOf(D.secret[b].role) || num(a) - num(b));
  const on = ks.filter((k) => p.alive?.[k]), jp = on.filter((k) => isJp(D.secret[k].role)).length;
  const logs = Object.values(D.log || {}).sort((a, b) => b.round - a.round || (a.type === 'vote' ? -1 : 1));
  box.innerHTML = `<h1>${title(p)}</h1><p class="panel">친일파 팀 <b>${jp}명</b>, 대한민국 팀 <b>${on.length - jp}명</b> 남음</p>
  <div><button data-act="hide">가리기</button> <button data-act="sort">${byRole ? '번호 순서로' : '역할 순서로'}</button></div>
  <div class="people">${ks.map((k) => { const s = D.secret[k], a = p.alive?.[k], t = now?.[k]; return `<div class="${isJp(s.role) ? 'jp' : 'kr'}${a ? '' : ' gone'}"><span class="n">${num(k)}</span><p><b>${s.role}</b> ${s.who || ''}<small>${a ? (now ? (t ? `${no(t)}을 골랐어요` : '아직 안 골랐어요') : '참여 중') : '탈락'}${D.online?.[k] ? '' : ' · 연결 끊김'}</small></p>${a || p.phase === 'role' ? '' : `<button data-back="${k}">되돌리기</button>`}</div>`; }).join('')}</div>
  ${D.chat ? `<h2>토의 글</h2>${talkList(D.chat).reverse().map((m) => `<p class="panel talkrow"><span><b>${no(m.n)}</b> ${esc(m.t)}</span><button data-del="${esc(m.id)}">지우기</button></p>`).join('')}` : ''}
  <h2>지난 기록</h2>${logs.map((l) => `<p class="panel"><b>${l.round}일째 ${l.type === 'night' ? '밤' : '투표'}</b><br>${l.type === 'night' ? `친일파가 고른 사람: ${list(keys(l.kills)) || '없음'}<br>의사가 살린 사람: ${list(keys(l.saved)) || '없음'}<br>` : l.tie ? '표가 같았어요.<br>' : ''}탈락: ${list(keys(l.out)) || '없음'}</p>`).join('') || '<p class="small">아직 기록이 없어요.</p>'}`;
}
document.addEventListener('submit', (e) => { e.preventDefault(); enter($('#code').value.trim()); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const { act, back, yes } = b.dataset;
  if (act === 'show') hidden = false; if (act === 'hide') hidden = true; if (act === 'sort') byRole = !byRole;
  if (act) draw();
  if (back) { $('#dlg').innerHTML = `<h2>${no(back)}의 탈락을 되돌릴까요?</h2><p>다시 게임에 참여해요.</p><div class="row"><button data-yes="">아니요</button><button class="go" data-yes="${back}">되돌리기</button></div>`; $('#dlg').showModal(); }
  if (b.dataset.del) db.set(`${base()}/chat/g${D.pub.game}r${D.pub.round}/${b.dataset.del}`, null).catch(() => {});
  if (yes !== undefined) { $('#dlg').close(); if (yes) db.set(`${base()}/cmd/c${Date.now()}`, { type: 'revive', n: yes }).catch(() => {}); }
});
// 화면을 껐다 켜면 다시 가림
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = true; if (db) draw(); } });
try { db = await connect(); offline(db); if (code) await enter(code); else draw(); } catch (e) { failed('#secret', e); }
