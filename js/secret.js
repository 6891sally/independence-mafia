// 선생님 창. 방을 만든 컴퓨터의 같은 브라우저에서만 역할이 보입니다.
import { connect } from './net.js';
import { num } from './engine.js';
import { backdrop } from './art.js';
import { NAMES, setNames, parseNames, saved, save, jo } from './names.js';
import { $, keys, no, list, title, clock, isJp, failed, offline, talkList, esc } from './common.js';

const q = new URLSearchParams(location.search), chan = new BroadcastChannel('mafia-teacher' + (q.get('emu') || ''));
backdrop();
const box = $('#secret'), D = {};
let db, code = q.get('room') || '', bar = null, ok = false, hidden = true, offs = [], gameOffs = [], gameOf = '', byRole = true, msg = '';
const stop = (a) => { a.forEach((f) => f()); a.length = 0; };
const base = () => `rooms/${code}`;
const ORDER = ['친일파', '헌병', '의열단', '광혜원', '신민회', '서재필', '의사', '독립군', '윤봉길', '독립운동가'];

async function enter(c) {
  if (!/^\d{4}$/.test(c) || !(await db.get(`rooms/${c}/pub`).catch(() => null))) { code = ''; msg = '방 번호를 다시 확인해 주세요.'; return draw(); }
  code = c; msg = '';
  offs.push(db.on(`${base()}/pub`, (v) => { D.pub = v; if (!v) { stop(offs); stop(gameOffs); code = ''; ok = false; msg = '방이 닫혔어요.'; } follow(); draw(); drawBar(); }));
  ok = await db.get(`${base()}/meta/host`).then((v) => v === db.uid, () => false);
  if (ok) offs.push(db.on(`${base()}/names`, (v) => { setNames(v); draw(); }));
  follow(); draw(); send({ hello: true });
}
// 진행 화면에 부탁하기. 답으로 지금 누를 수 있는 버튼을 알려 줌
const send = (m) => chan.postMessage({ to: code, id: bar?.id, ...m });
chan.onmessage = ({ data: m }) => {
  if (!ok || m.code !== code) return;
  if (m.ask) { $('#dlg').innerHTML = `<h2>${m.ask.h}</h2><p>${m.ask.p}</p><div class="row">${m.ask.buttons.map((b, i) => `<button data-pick="${i}" class="${b[1]}">${b[0]}</button>`).join('')}</div>`; if (!$('#dlg').open) $('#dlg').showModal(); return; }
  if (bar && bar.id !== m.id && $('#dlg').open && $('#dlg [data-pick]')) $('#dlg').close();
  bar = m; drawBar();
};
function drawBar() {
  const on = ok && bar && D.pub?.hostOn !== false;
  $('#tbar').innerHTML = on ? `<button class="go" data-do="${bar.act}" ${bar.off ? 'disabled' : ''}>${bar.label}</button>${bar.revote ? '<button data-do="revote">동점자끼리 다시 투표</button>' : ''}${bar.timed ? `<b id="time"></b><button data-do="time">시간 10초 더</button><button data-do="pause">${bar.paused ? '이어서 하기' : '잠시 멈춤'}</button>` : ''}` : ok && code ? '<p class="warn">진행 화면이 닫혀 있어요. 진행 화면을 다시 열어 주세요.</p>' : '';
  tick();
}
function tick() { const t = $('#time'); if (t && D.pub) t.textContent = clock(D.pub, db.now()); }
function follow() {
  const g = ok && D.pub && D.pub.phase !== 'lobby' ? `${D.pub.game}/${D.pub.round}` : '';
  if (g === gameOf) return;
  stop(gameOffs); gameOf = g; D.secret = D.picks = D.votes = D.log = D.online = D.chat = null;
  if (!g) return;
  const r = `g${D.pub.game}r${D.pub.round}`;
  for (const [name, p] of [['secret', `secret/g${D.pub.game}`], ['picks', `picks/${r}`], ['votes', `votes/${r}`], ['log', 'gm/log'], ['aim', 'gm/aim'], ['chat', `chat/${r}`], ['online', 'online']]) gameOffs.push(db.on(`${base()}/${p}`, (v) => { D[name] = v; draw(); }));
}
// 이름 한꺼번에 등록하기
const nameBox = () => `<p class="small">${keys(NAMES).length ? `이름 ${keys(NAMES).length}명이 등록되어 있어요.` : '이름을 등록하면 번호 옆에 이름이 나와요.'}</p><button data-act="names">학생 이름 등록</button>`;
function openNames() {
  const now = keys(NAMES).length ? NAMES : saved(), top = Math.max(0, ...keys(now).map(num));
  $('#dlg').innerHTML = `<h2>학생 이름 등록</h2><p>1번부터 한 줄에 한 명씩 쓰거나, 엑셀에서 이름 칸을 복사해 붙여 넣으세요. 성은 빼고 이름만 쓰는 것이 좋아요.</p><textarea id="names" rows="12" aria-label="학생 이름" placeholder="민준&#10;서연&#10;도윤"></textarea><p class="small" id="count" role="status"></p><div class="row"><button data-act="noname">취소</button><button class="go" data-act="savenames">저장하기</button></div>`;
  $('#names').value = Array.from({ length: top }, (_, i) => `${i + 1} ${now['n' + (i + 1)] || ''}`.trim()).join('\n');
  countNames(); $('#dlg').showModal(); $('#names').focus();
}
function countNames() {
  const n = parseNames($('#names').value), ks = keys(n);
  $('#count').textContent = ks.length ? `${ks.length}명: ${ks.map((k) => `${num(k)}번 ${n[k]}`).join(', ')}` : '아직 이름이 없어요. 이대로 저장하면 번호만 나와요.';
}
async function saveNames() {
  const n = parseNames($('#names').value);
  try { await db.set(`${base()}/names`, keys(n).length ? n : null); save(n); $('#dlg').close(); }
  catch { $('#count').textContent = '저장하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; }
}
document.addEventListener('input', (e) => { if (e.target.id === 'names') countNames(); });
const mirror = () => (screen.isExtended === false ? '<p class="warn">지금은 TV에도 똑같이 보일 수 있어요. 윈도우 키 + P를 누르고 [확장]을 골라 주세요.</p>' : '');
function draw() {
  const p = D.pub;
  if (!code) { box.innerHTML = `<form class="join"><h1>선생님 창</h1><p>방 번호를 써 주세요.</p><input id="code" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="방 번호 4자리"><button class="go">들어가기</button><p class="warn">${msg}</p></form>`; return; }
  if (!ok) { box.innerHTML = `<div class="join"><h1>선생님 창</h1><p>이 창은 방을 만든 컴퓨터에서만 볼 수 있어요. 진행 화면의 [더 보기]에서 [선생님 창 열기]를 눌러 주세요.</p></div>`; return; }
  if (!p || p.phase === 'lobby') { box.innerHTML = `<div class="join"><h1>선생님 창</h1><p>준비됐어요. 게임을 시작하면 역할이 나와요.</p>${nameBox()}${mirror()}</div>`; return; }
  if (hidden || !D.secret) { box.innerHTML = `<div class="join"><h1>선생님 창</h1><p>누르면 모든 학생의 역할이 보여요. 이 창이 TV가 아니라 <b>선생님 모니터</b>에 있는지 먼저 확인하세요.</p>${mirror()}<button class="go" data-act="show">명단 보기</button></div>`; return; }
  const now = p.phase === 'night' || p.phase === 'aim' ? D.picks : p.phase === 'vote' ? D.votes : null;
  const ks = keys(D.secret); if (byRole) ks.sort((a, b) => ORDER.indexOf(D.secret[a].role) - ORDER.indexOf(D.secret[b].role) || num(a) - num(b));
  const on = ks.filter((k) => p.alive?.[k]), jp = on.filter((k) => isJp(D.secret[k].role)).length;
  const logs = Object.values(D.log || {}).sort((a, b) => b.round - a.round || (b.type === 'vote') - (a.type === 'vote') || (b.again || 0) - (a.again || 0));
  box.innerHTML = `<h1>${title(p)}</h1><p class="panel">친일파 팀 <b>${jp}명</b>, 대한민국 팀 <b>${on.length - jp}명</b> 남음</p>
  <div><button data-act="hide">가리기</button> <button data-act="sort">${byRole ? '번호 순서로' : '역할 순서로'}</button> <button data-act="names">학생 이름 등록</button></div>
  <div class="cols"><div class="people">${ks.map((k) => { const s = D.secret[k], a = p.alive?.[k], t = now?.[k]; return `<div class="${isJp(s.role) ? 'jp' : 'kr'}${a ? '' : ' gone'}"><span class="n">${num(k)}</span><p>${NAMES[k] ? `<em>${NAMES[k]}</em> ` : ''}<b>${s.role}</b> ${s.who || ''}${s.turned ? ' (친일파로 변함)' : ''}${s.life ? ` (목숨 ${s.life}개)` : ''}${s.role === '윤봉길' && D.aim ? ` (${jo(no(D.aim), '과')} 함께 탈락)` : ''}<small>${a ? (now ? (t ? `${jo(no(t), '을')} 골랐어요` : '아직 안 골랐어요') : '참여 중') : '탈락'}${D.online?.[k] ? '' : ' · 연결 끊김'}</small></p>${a || p.phase === 'role' ? '' : `<button data-back="${k}">되돌리기</button>`}</div>`; }).join('')}</div>
  <div class="side">${D.chat ? `<h2>토의 글</h2>${talkList(D.chat).reverse().map((m) => `<p class="panel talkrow"><span><b>${no(m.n)}</b> ${esc(m.t)}</span><button data-del="${esc(m.id)}">지우기</button></p>`).join('')}` : ''}
  <h2>지난 기록</h2>${logs.map((l) => `<p class="panel"><b>${l.round}일째 ${l.type === 'night' ? '밤' : l.again ? '재투표' : '투표'}</b><br>${l.type === 'night' ? `친일파가 고른 사람: ${list(keys(l.kills)) || '없음'}<br>살려 준 사람: ${list(keys(l.saved)) || '없음'}<br>` : l.tie ? `표가 같았어요${keys(l.tied).length ? ': ' + list(keys(l.tied)) : ''}<br>` : ''}탈락: ${list(keys(l.out)) || '없음'}${keys(l.held).length ? `<br>목숨이 줄었지만 버틴 사람: ${list(keys(l.held))}` : ''}${l.chained ? `<br>윤봉길과 함께 탈락: ${no(l.chained)}` : ''}${l.turned ? `<br>헌병 ${jo(no(l.turned), '이')} 친일파로 변함` : ''}${l.news ? `<br>신문: ${no(l.news.t)} ${l.news.role}` : ''}</p>`).join('') || '<p class="small">아직 기록이 없어요.</p>'}</div></div>`;
}
document.addEventListener('submit', (e) => { e.preventDefault(); enter($('#code').value.trim()); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const { act, back, yes } = b.dataset;
  if (b.dataset.do) send({ act: b.dataset.do });
  if (b.dataset.pick) { $('#dlg').close(); send({ pick: +b.dataset.pick }); }
  if (act === 'show') hidden = false; if (act === 'hide') hidden = true; if (act === 'sort') byRole = !byRole;
  if (act === 'names') return openNames(); if (act === 'noname') return $('#dlg').close(); if (act === 'savenames') return saveNames();
  if (act) draw();
  if (back) { $('#dlg').innerHTML = `<h2>${no(back)}의 탈락을 되돌릴까요?</h2><p>다시 게임에 참여해요.</p><div class="row"><button data-yes="">아니요</button><button class="go" data-yes="${back}">되돌리기</button></div>`; $('#dlg').showModal(); }
  if (b.dataset.del) db.set(`${base()}/chat/g${D.pub.game}r${D.pub.round}/${b.dataset.del}`, null).catch(() => {});
  if (yes !== undefined) { $('#dlg').close(); if (yes) db.set(`${base()}/cmd/c${Date.now()}`, { type: 'revive', n: yes }).catch(() => {}); }
});
// TV와 똑같이 비치는 상태로 바뀌면 바로 가림
screen.addEventListener?.('change', () => { if (screen.isExtended === false) hidden = true; if (db) draw(); });
// 창을 내렸다 올리면 다시 가림
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = true; if (db) draw(); } });
try { db = await connect(); offline(db); setInterval(tick, 200); if (code) await enter(code); else draw(); } catch (e) { failed('#secret', e); }
