// 진행 화면(TV). 비밀 자료는 계산에만 쓰고 화면에는 그리지 않습니다.
// 학생 사회자 화면(leader.html)도 이 파일을 씁니다(KID). 이때만 [명단 보기]를 누르면 역할이 보입니다.
import { connect } from './net.js';
import { num } from './engine.js';
import { qrSVG } from './qr.js';
import { NAMES, setNames, saved, jo } from './names.js';
import { backdrop, patriots, traitors } from './art.js';
import { createRoom, makeReferee, cleanup, baseCounts, fullCounts, openNumbers, problem, suggest, DEFAULTS } from './referee.js';
import { tally, roster } from './roster.js';
import { $, keys, no, list, cols, clock, title, day, TEAM, failed, offline, people, talkList, bubble, paper, gone } from './common.js';

backdrop();
const emu = new URLSearchParams(location.search).get('emu');
const KID = !!document.body.dataset.kid;
const KEY = (KID ? 'mafia-kid-host' : 'mafia-host') + (emu || '');
let db, code = '', room = null, ref = null, off = null, offHost = null, busy = false, asked = '', until = 0, wasLeft = -1, teach = KID;
// 학생끼리 하기가 열려 있는 남은 시간(분). 0이면 닫힘
const left = () => (db && until > db.now() ? Math.ceil((until - db.now()) / 60000) : 0);
const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { localStorage.setItem(KEY, v); } catch {} } };
const link = (page) => { const u = new URL(page, location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', code); if (emu !== null) u.searchParams.set('emu', page === 'play.html' ? 'a' : emu); return u.href; };

function openRoom(c) {
  code = c; store.set(c); ref = makeReferee(db, c, () => room);
  off = db.on(`rooms/${c}`, (v) => {
    if (!v) { off?.(); offHost?.(); off = null; code = ''; room = null; store.set(''); return draw(); }
    room = v; setNames(v.names); draw();
    // 선생님 창에서 보낸 부탁(탈락 되돌리기)을 처리
    for (const [id, m] of Object.entries(v.cmd || {})) { db.update(`rooms/${c}/cmd`, { [id]: null }); if (m.type === 'revive') run(() => ref.revive(m.n)); }
  });
  offHost = db.presence(`rooms/${c}/pub/hostOn`, true, false);
}
async function run(f) {
  if (busy) return; busy = true; draw();
  try { await f(); } catch (e) { console.error(e); ask('처리하지 못했어요', '인터넷 연결을 확인하고 다시 눌러 주세요.', [['확인', null, 'go']]); }
  busy = false; draw();
}
// 물어보는 창: buttons = [글자, 할 일, 모양]
let acts = [];
function ask(h, p, buttons, extra = '') {
  const d = $('#dlg'); acts = buttons.map((b) => b[1]);
  d.innerHTML = `<h2>${h}</h2>${p ? `<p>${p}</p>` : ''}${extra}<div class="row">${buttons.map((b, i) => `<button data-i="${i}" class="${b[2] || ''}">${b[0]}</button>`).join('')}</div>`;
  if (!d.open) d.showModal();
}
$('#dlg').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const f = acts[b.dataset.i]; $('#dlg').close(); asked = ''; f?.(); });
$('#dlg').addEventListener('close', () => { asked = ''; });

const step = (id, label, value, min, max) => `<div><b>${label}</b><span class="step"><button data-step="${id}" data-d="-1" aria-label="${label} 줄이기" ${value <= min ? 'disabled' : ''}>−</button><output>${value}</output><button data-step="${id}" data-d="1" aria-label="${label} 늘리기" ${value >= max ? 'disabled' : ''}>+</button></span></div>`;
function lobby() {
  const s = { ...DEFAULTS, ...room.gm.set }, c = fullCounts(s), open = openNumbers(s), all = Array.from({ length: s.size }, (_, i) => 'n' + (i + 1));
  const inN = keys(room.seats).length, total = keys(open).length;
  return `<div class="lobby"><div class="left"><p class="count">방 번호</p><p class="big">${code}</p><div class="qr">${qrSVG(link('play.html'))}</div><p class="small">${link('play.html').replace(/^https?:\/\//, '').replace(/\?.*/, '')}</p></div>
  <div class="right"><h2>${total}명 중 ${inN}명이 들어왔어요</h2>
  <div class="board" style="grid-template-columns:repeat(10,minmax(0,1fr))">${all.map((k) => `<button data-num="${k}" class="${!open[k] ? 'out' : room.seats?.[k] ? 'on' : ''}"><b>${num(k)}</b><small>${NAMES[k] ? NAMES[k] + ' ' : ''}${!open[k] ? '결석' : room.seats?.[k] ? (room.online?.[k] ? '들어옴' : '끊김') : '기다림'}</small></button>`).join('')}</div>
  <div class="set${s.ver === 2 ? ' v2' : ''}"><div><b>버전</b><span class="pickone">${[1, 2].map((v) => `<button data-ver="${v}" aria-pressed="${s.ver === v}">버전 ${v}</button>`).join('')}</span></div>${step('size', '우리 반 끝 번호', s.size, 4, 30)}${Object.keys(baseCounts(s.ver)).map((r) => step('c-' + r, r, c[r], r === '친일파' ? 1 : 0, r === '친일파' ? 15 : ['의사', '독립군'].includes(r) ? 5 : 1)).join('')}<div><b>독립운동가</b><output style="font:400 28px Jua">${c.독립운동가}</output></div>
  ${s.ver === 2 ? step('aim', '시작 전(초)', s.aim, 10, 180) : ''}${step('night', '밤 시간(초)', s.night, 10, 180)}${step('talk', '토의 시간(초)', s.talk, 10, 600)}${step('vote', '투표 시간(초)', s.vote, 10, 180)}
  <div style="grid-column:span 2"><b>친일파가 고르는 사람</b><span class="pickone">${[['auto', '자동'], [1, '항상 1명'], [2, '항상 2명']].map(([v, t]) => `<button data-kill="${v}" aria-pressed="${s.kill === v}">${t}</button>`).join('')}</span></div>${s.ver === 2 ? `<div class="wide"><b>친일파 팀이 이기는 때</b><span class="pickone">${[['count', '수가 같거나 많을 때'], ['power', '능력 있는 사람이 없을 때']].map(([v, t]) => `<button data-rule="${v}" aria-pressed="${s.jpRule === v}">${t}</button>`).join('')}</span></div>` : ''}</div>
  <p class="warn" role="status">${problem(s) || '결석한 번호를 누르면 뺄 수 있어요.'}</p></div></div>`;
}
// 학생끼리 할 때: 들어온 사람만 참여하고, 역할 수는 인원에 맞게 저절로 정함(직접 바꾸면 그대로 씀)
function kidSet() {
  const s = { ...DEFAULTS, ...room.gm.set }, absent = {}; let n = 0;
  for (let i = 1; i <= s.size; i++) if (room.seats?.['n' + i]) n++; else absent['n' + i] = true;
  return { ...s, absent, counts: s.auto === false ? s.counts : suggest(s.ver, n), n };
}
const kidProblem = (s) => (s.n < 4 ? '네 명이 모이면 시작할 수 있어요.' : problem(s));
function kidLobby() {
  const s = kidSet(), c = fullCounts(s), ks = keys(room.seats);
  return `<div class="lobby"><div class="left"><p class="count">방 번호</p><p class="big">${code}</p><div class="qr">${qrSVG(link('play.html'))}</div><p class="small">친구들은 [참여하기]를 누르고 이 번호와 이름을 써요.</p></div>
  <div class="right"><h2>${ks.length}명이 들어왔어요</h2>
  <div class="board" style="grid-template-columns:repeat(8,minmax(0,1fr))">${ks.map((k) => `<button data-num="${k}" class="on"><b>${num(k)}</b>${NAMES[k] ? `<small>${NAMES[k]}</small>` : ''}</button>`).join('')}</div>
  <div class="set v2"><div class="wide"><b>버전</b><span class="pickone">${[1, 2].map((v) => `<button data-ver="${v}" aria-pressed="${s.ver === v}">버전 ${v}</button>`).join('')}</span></div><div class="wide"><b>역할 수</b><span class="pickone"><button data-act="auto" aria-pressed="${s.auto !== false}">추천대로</button></span></div>
  ${Object.keys(baseCounts(s.ver)).map((r) => step('c-' + r, r, c[r], r === '친일파' ? 1 : 0, r === '친일파' ? 15 : ['의사', '독립군'].includes(r) ? 5 : 1)).join('')}<div><b>독립운동가</b><output style="font:400 24px Jua">${s.n < 4 ? 0 : c.독립운동가}</output></div>
  ${s.ver === 2 ? step('aim', '시작 전(초)', s.aim, 10, 180) : ''}${step('night', '밤(초)', s.night, 10, 180)}${step('talk', '토의(초)', s.talk, 10, 600)}${step('vote', '투표(초)', s.vote, 10, 180)}</div>
  <p class="warn" role="status">${kidProblem(s) || '모두 들어왔으면 시작하세요.'}</p></div></div>`;
}
const picked = (what) => { const p = room.pub; return Object.keys(room[what]?.[`g${p.game}r${p.round}`] || {}).filter((k) => p.alive?.[k]).length; };
const boardView = () => { const ks = keys(room.pub.open); return `<div class="board" style="grid-template-columns:repeat(${Math.max(cols(ks.length), 10)},minmax(0,1fr))">${ks.map((k) => `<div class="${room.pub.alive?.[k] ? '' : 'out'}"><b>${num(k)}</b>${NAMES[k] ? `<small>${NAMES[k]}</small>` : ''}</div>`).join('')}</div>`; };
const outs = () => { const l = room.pub.last || {}, ks = keys(l.out); return ks.length ? `<div class="outs">${ks.map((k) => `<div class="moon"><p class="big">${num(k)}</p><span>번</span></div>`).join('')}</div><h2>${jo(list(ks), '이')} 탈락했어요</h2>` : `<div class="moon"><p class="big two">${keys(l.tied).length ? '동점' : l.type === 'vote' ? '탈락<br>없음' : '모두<br>무사해요'}</p></div><h2>${keys(l.held).length ? `${jo(no(keys(l.held)[0]), '은')} 목숨이 하나 남아 버텼어요` : keys(l.tied).length ? `${list(keys(l.tied))}의 표가 같아요` : '아무도 탈락하지 않았어요'}</h2>`; };
function view() {
  if (KID && !left()) return `<div class="versus">${patriots()}${traitors()}</div><h2>${code ? '잠시 멈췄어요' : '지금은 닫혀 있어요'}</h2><p class="count">선생님이 열어 주면 ${code ? '이어서 할' : '방을 만들'} 수 있어요</p>`;
  if (KID && !code) return `<div class="versus">${patriots()}${traitors()}</div><h2>내가 사회자예요</h2><p class="count">사회자는 게임에 참여하지 않고 진행만 해요.<br>모든 역할을 볼 수 있으니 끝까지 비밀을 지켜 주세요.</p>`;
  if (!code) return `<div class="versus">${patriots()}<div class="moon"><p class="big two">독립운동가<br>마피아</p></div>${traitors()}</div><h2>우리 사이에 숨은 친일파를 찾아라!</h2>`;
  if (!room?.gm) return '<h2>방을 불러오고 있어요</h2>';
  const p = room.pub, n = keys(p.alive).length;
  switch (p.phase) {
    case 'lobby': return KID ? kidLobby() : lobby();
    case 'role': return `<div class="versus">${patriots()}${traitors()}</div><h2>태블릿에서 내 역할을 확인하세요</h2><p class="count">${keys(p.open).length}명 중 ${keys(room.ack).length}명이 확인했어요</p>${boardView()}`;
    case 'night': return `<h2>밤이 되었어요. 말하지 말고 한 명을 고르세요</h2><p class="count">투표가 아니에요. 역할마다 고르는 뜻이 달라요</p><p class="time" id="time"></p><p class="count">${n}명 중 ${picked('picks')}명이 골랐어요</p>`;
    case 'aim': return `<h2>게임을 시작하기 전이에요. 한 명을 고르세요</h2><p class="count">투표가 아니에요. 역할마다 고르는 뜻이 달라요</p><p class="time" id="time"></p><p class="count">${n}명 중 ${picked('picks')}명이 골랐어요</p>`;
    case 'morning': return p.last?.news ? `<div class="withnews"><div>${outs()}</div>${paper(p.last.news)}</div>${boardView()}` : `${outs()}${boardView()}`;
    case 'talk': return `<div class="talkview"><div><h2>누가<br>친일파일까요?</h2><p class="time" id="time"></p>${gone(p)}<p class="count">태블릿에 생각을 써 보세요</p></div><div id="log">${talkList(room.chat?.[`g${p.game}r${p.round}`]).slice(-30).map((m) => bubble(m)).join('') || '<p class="small">글을 쓰면 여기에 나와요.</p>'}</div></div>`;
    case 'vote': return `<h2>${p.cand ? `${list(keys(p.cand))} 중에서 다시 투표하세요` : '탈락할 사람에게 투표하세요'}</h2><p class="time" id="time"></p><p class="count">${n}명 중 ${picked('votes')}명이 투표했어요</p>`;
    case 'result': return `${outs()}<p class="count">${p.last?.total}명 중 ${p.last?.voted}명이 투표했어요</p>${boardView()}`;
    case 'end': return `<div style="--h:clamp(100px,19vh,210px)">${p.winner === 'jp' ? traitors() : patriots()}</div><h2 style="color:var(--moon)">${TEAM[p.winner] ? TEAM[p.winner] + ' 승리!' : '게임이 끝났어요'}</h2>${people(p.reveal, p.alive)}`;
  }
}
const NEXT = { lobby: '역할 나누고 시작하기', role: '다음: 밤', aim: '다음: 밤', night: '다음: 아침', morning: '다음: 토의', talk: '다음: 투표', vote: '다음: 투표 결과', result: '다음: 밤' };
function bar() {
  if (KID && !left()) return '';
  if (!code && !teach) return db ? '<button class="go" data-act="login">선생님 비밀번호 쓰기</button>' : '';
  if (!code) return `<button class="go" data-act="create" ${busy ? 'disabled' : ''}>${KID ? '방 만들기' : '새 방 만들기'}</button>${KID ? '' : `<button data-act="kids">${left() ? `학생 방 만들기 열림 (${left()}분 남음)` : '학생 방 만들기 열기'}</button>`}`;
  if (!room?.gm) return '';
  const p = room.pub, w = room.gm.winner && (p.phase === 'morning' || p.phase === 'result');
  if (p.phase === 'end') return `<button class="go" data-act="again">같은 방에서 다시 하기</button><button data-act="menu">더 보기</button>`;
  const timed = ['aim', 'night', 'talk', 'vote'].includes(p.phase);
  return `<button class="go" data-act="next" ${busy || (p.phase === 'lobby' && (KID ? kidProblem(kidSet()) : problem({ ...DEFAULTS, ...room.gm.set }))) ? 'disabled' : ''}>${w ? '다음: 게임 결과' : p.phase === 'role' && Object.values(room.gm.players || {}).some((x) => x.role === '윤봉길') && p.ver === 2 ? '다음: 시작 전 정하기' : NEXT[p.phase]}</button>${p.phase === 'result' && p.last?.tied && !w ? `<button data-act="revote" ${busy ? 'disabled' : ''}>동점자끼리 다시 투표</button>` : ''}${timed ? `<button data-act="time">시간 10초 더</button><button data-act="pause" id="pause">${p.paused ? '이어서 하기' : '잠시 멈춤'}</button>` : ''}${KID && p.phase !== 'lobby' ? '<button data-act="book">명단 보기</button>' : ''}<button data-act="menu">더 보기</button>`;
}
let shown = '';
function draw() {
  const p = room?.pub, lost = p && p.phase !== 'lobby' && p.phase !== 'end' ? keys(p.open).filter((k) => !room.online?.[k]) : [];
  const head = code && p ? `<h1>${title(p)}</h1><span id="off">${lost.length ? `연결이 끊긴 번호: ${lost.map(num).join(', ')}` : ''}</span><span class="code">방 번호 ${code}</span>` : '<h1>독립운동가 마피아</h1>';
  const v = view(), b = bar(), all = head + v + b;
  if (all !== shown) {
    shown = all; const y = $('#main').scrollTop, f = document.activeElement?.dataset, sel = f?.step ? `[data-step="${f.step}"][data-d="${f.d}"]` : f?.act ? `[data-act="${f.act}"]` : '';
    $('#host>header').innerHTML = head; $('#main').innerHTML = v; $('#bar').innerHTML = b; $('#main').scrollTop = y; if (sel) $(sel)?.focus(); const l = $('#log'); if (l) l.scrollTop = l.scrollHeight;
  }
  drawBook(); tick(); tell();
}
// 학생 사회자의 명단. 1분 동안 만지지 않거나 화면이 꺼지면 저절로 가려짐
let byRole = true, bookTimer;
function drawBook() {
  const d = $('#book'); if (!d?.open) return;
  const p = room?.pub, g = p && 'g' + p.game, r = p && `${g}r${p.round}`;
  if (!p || !left() || !room.secret?.[g]) return closeBook();
  const h = `<div class="row"><h2>${title(p)}</h2><button data-book="sort">${byRole ? '번호 순서로' : '역할 순서로'}</button><button class="go" data-book="close">가리기</button></div>${tally(p, { secret: room.secret[g] })}${roster(p, { secret: room.secret[g], picks: room.picks?.[r], votes: room.votes?.[r], log: room.gm.log, aim: room.gm.aim, online: room.online, chat: room.chat?.[r] }, byRole)}`;
  if (d.dataset.h !== h) { d.dataset.h = h; const y = d.scrollTop; d.innerHTML = h; d.scrollTop = y; }
}
function closeBook() { clearTimeout(bookTimer); const d = $('#book'); if (!d) return; if (d.open) d.close(); d.innerHTML = ''; d.dataset.h = ''; }
function keepBook() { clearTimeout(bookTimer); bookTimer = setTimeout(closeBook, 60000); }
function openBook() { $('#book').showModal(); drawBook(); keepBook(); }
$('#book')?.addEventListener('close', closeBook);
for (const t of ['pointerdown', 'scroll']) $('#book')?.addEventListener(t, keepBook);
$('#book')?.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.book === 'close') return closeBook();
  if (b.dataset.book === 'sort') { byRole = !byRole; drawBook(); }
  if (b.dataset.del) db.set(`rooms/${code}/chat/g${room.pub.game}r${room.pub.round}/${b.dataset.del}`, null).catch(() => {});
  if (b.dataset.back) ask(`${no(b.dataset.back)}의 탈락을 되돌릴까요?`, '다시 게임에 참여해요.', [['아니요', null], ['되돌리기', () => run(() => ref.revive(b.dataset.back)), 'go']]);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) closeBook(); });
function tick() {
  if (db && left() !== wasLeft) { wasLeft = left(); return draw(); }
  const t = $('#time'), p = room?.pub; if (!t || !p) return;
  const c = clock(p, db.now()); t.textContent = c; t.style.fontSize = p.paused ? 'clamp(70px,16vh,170px)' : '';
  if (c === '0') t.textContent = '끝!';
  const b = $('#pause'); if (b) b.disabled = !p.paused && p.deadline <= db.now();
}

function next(say = ask) {
  const p = room.pub;
  if (p.phase === 'lobby') {
    if (KID) {
      const s = kidSet();
      return say(`${s.n}명으로 시작할까요?`, '시작하면 더 들어올 수 없어요.', [['더 기다리기', null], ['시작하기', () => run(async () => { const t = kidSet(); await ref.setup({ absent: t.absent, counts: t.counts }); await ref.next(); }), 'go']]);
    }
    const s = { ...DEFAULTS, ...room.gm.set }, miss = keys(openNumbers(s)).filter((k) => !room.seats?.[k]);
    if (!miss.length) return run(() => ref.next());
    const t = { ...s, absent: { ...s.absent, ...Object.fromEntries(miss.map((k) => [k, true])) } }, bad = problem(t);
    return say(`${jo(list(miss), '이')} 아직 안 들어왔어요`, bad ? `이 번호를 빼면 시작할 수 없어요. ${bad}` : '결석으로 빼고 시작할까요?', [['더 기다리기', null], ...(bad ? [] : [['빼고 시작하기', () => run(async () => { await ref.setup({ absent: t.absent }); await ref.next(); }), 'go']])]);
  }
  const what = { aim: 'picks', night: 'picks', vote: 'votes' }[p.phase], n = keys(p.alive).length;
  const left = p.phase === 'role' ? keys(p.open).length - keys(room.ack).length : what ? n - picked(what) : 0;
  const early = p.phase === 'role' || p.paused || p.deadline > db.now();
  if (left > 0 && early) return say(`아직 ${left}명이 ${p.phase === 'role' ? '확인하지' : '고르지'} 않았어요`, '그래도 넘어갈까요?', [['더 기다리기', null], ['넘어가기', () => run(() => ref.next()), 'go']]);
  run(() => ref.next());
}
function menu() {
  const p = room.pub, game = !['lobby', 'end'].includes(p.phase), out = p.phase === 'lobby' ? [] : keys(p.open).filter((k) => !p.alive?.[k]);
  ask('더 보기', '', [
    ...(KID ? [] : [['선생님 창 열기', teacher], ['학생 방 만들기 열기', kids]]),
    ...(out.length ? [['탈락 되돌리기', () => ask('누구를 되돌릴까요?', '누르면 다시 게임에 참여해요.', [...out.map((k) => [no(k), () => run(() => ref.revive(k))]), ['닫기', null, 'link']])]] : []),
    ...(keys(room.seats).length ? [['태블릿 바꾸기', () => ask('몇 번의 자리를 비울까요?', '비운 번호로 다른 태블릿이 들어올 수 있어요. 역할은 그대로예요.', [...keys(room.seats).map((k) => [no(k), () => run(() => ref.release(k))]), ['닫기', null, 'link']])]] : []),
    ...(game ? [['게임 끝내기', () => ask('게임을 지금 끝낼까요?', '모든 역할이 공개돼요.', [['아니요', null], ['끝내기', () => run(ref.stop), 'go']])]] : []),
    ['방 닫기', () => ask('방을 닫을까요?', '이 방의 자료가 모두 지워져요. 되돌릴 수 없어요.', [['아니요', null], ['방 닫기', () => run(ref.close), 'go']])],
    ['닫기', null, 'link']]);
}
// 학생끼리 하기: 선생님 비밀번호를 쓴 기기에서만 열고 닫을 수 있음 (보안 규칙)
const can = (p) => db.get(p).then(() => true, (e) => { if (/denied/i.test(e.code + e.message)) return false; throw e; });
async function onlyTeacher(f, must) {
  if (await can('isTeacher')) return f();
  const has = await can('hasKey');
  if (!has && !must) return f(); // 비밀번호를 정하기 전에는 예전처럼 방을 만들 수 있음
  const d = $('#dlg'), box = (id, t) => `<input id="${id}" type="password" minlength="4" maxlength="30" required autocomplete="${has ? 'current' : 'new'}-password" aria-label="${t}" placeholder="${t}">`;
  d.innerHTML = `<h2>${has ? '선생님 비밀번호를 써 주세요' : '선생님 비밀번호를 정해 주세요'}</h2><p>${has ? '이 컴퓨터에서 한 번만 쓰면 돼요.' : '네 글자 이상으로, 다른 곳에서 쓰지 않는 비밀번호로 정해 주세요. 정하고 나면 이 비밀번호를 아는 사람만 선생님 방을 만들 수 있어요.'}</p><form id="pass">${box('pw', '비밀번호')}${has ? '' : box('pw2', '한 번 더 쓰기')}<p class="bad" role="status"></p><div class="row"><button type="button" data-shut>취소</button><button class="go">확인</button></div></form>`;
  if (!d.open) d.showModal(); $('#pw').focus();
  $('#pass').onsubmit = async (e) => {
    e.preventDefault(); const v = $('#pw').value, bad = (t) => { $('#pass .bad').textContent = t; };
    if (!has && v !== $('#pw2').value) return bad('두 비밀번호가 서로 달라요.');
    try { await db.update('', { ...(has ? {} : { key: v }), [`teachers/${db.uid}`]: v }); }
    catch (x) { return bad(/denied/i.test(x.code + x.message) ? '비밀번호가 맞지 않아요.' : '인터넷을 확인하고 다시 눌러 주세요.'); }
    d.close(); run(async () => f());
  };
}
$('#dlg').addEventListener('click', (e) => { if (e.target.closest('[data-shut]')) $('#dlg').close(); });
// 선생님 화면에 처음 들어올 때 비밀번호를 물어봄 (기기마다 한 번)
const login = () => onlyTeacher(() => { teach = true; draw(); });
function kids() { run(() => onlyTeacher(kidsMenu, true)); }
function kidsMenu() {
  const open = (m) => () => run(() => db.set('open', Math.round(db.now()) + m * 60000)), n = left();
  ask('학생 방 만들기', n ? `지금 열려 있어요. <b>${n}분</b> 남았어요. 첫 화면에 [새 방 만들기 (사회자)] 버튼이 보여요. 닫으면 학생들이 하던 게임도 멈춰요.` : '지금은 닫혀 있어요. 열면 첫 화면에 [새 방 만들기 (사회자)] 버튼이 생겨요. 시간이 지나면 저절로 닫혀요.', [
    [n ? '지금부터 40분' : '40분 열기', open(40), n ? '' : 'go'], [n ? '지금부터 80분' : '80분 열기', open(80)], ...(n ? [['지금 닫기', () => run(() => db.set('open', 0)), 'go']] : []), ['돌아가기', null, 'link']]);
}
// 선생님 창: 같은 컴퓨터에 따로 여는 창. TV에 똑같이 비치는 상태(복제)면 먼저 알려 줌
function teacher() {
  const open = () => window.open(link('secret.html'), 'mafia-teacher' + (emu || ''), 'popup,width=1280,height=860')?.focus();
  if (screen.isExtended) return open();
  ask('TV에 역할이 보일 수 있어요', '지금은 컴퓨터 화면과 TV가 똑같이 나올 수 있어요. 키보드에서 <b>윈도우 키 + P</b>를 누르고 <b>확장</b>을 고르세요. 그다음 이 진행 화면을 TV 쪽으로 옮기고 다시 눌러 주세요.', [['닫기', null, 'go'], ['TV 없이 열기', open]]);
}
// 선생님 창과 주고받는 통로. 같은 컴퓨터의 같은 브라우저 안에서만 통하고 인터넷으로 나가지 않음
const chan = new BroadcastChannel('mafia-teacher' + (emu || ''));
let far = [], told = '';
function tell(force) {
  if (!room?.gm) return;
  const go = $('#bar .go'), p = room.pub, s = { code, id: `${p.game}/${p.round}/${p.phase}`, label: go?.textContent, off: !!go?.disabled, act: go?.dataset.act, timed: !!$('#pause'), revote: !!$('#bar [data-act=revote]'), paused: !!p.paused };
  if (force || told !== JSON.stringify(s)) { told = JSON.stringify(s); chan.postMessage(s); }
}
chan.onmessage = ({ data: m }) => {
  if (!room || m.to !== code) return;
  if (m.hello) return tell(true);
  if (m.id !== `${room.pub.game}/${room.pub.round}/${room.pub.phase}`) return;
  if (m.pick !== undefined) { const f = far[m.pick]; far = []; return f?.(); }
  if ($(`#bar [data-act="${m.act}"]`)?.disabled !== false) return;
  if (m.act === 'next') next((h, p, buttons) => { far = buttons.map((b) => b[1]); chan.postMessage({ code, ask: { h, p, buttons: buttons.map((b) => [b[0], b[2] || '']) } }); });
  else if (['time', 'pause', 'again', 'revote'].includes(m.act)) $(`#bar [data-act="${m.act}"]`).click();
};

async function make() { const c = await createRoom(db), n = saved(); if (keys(n).length) await db.set(`rooms/${c}/names`, n).catch(() => {}); openRoom(c); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled || b.closest('dialog')) return;
  const { act, step: id, d, kill, ver, rule, num: k } = b.dataset, s = room?.gm && (KID && room.pub.phase === 'lobby' ? kidSet() : { ...DEFAULTS, ...room.gm.set });
  if (act === 'create' && KID) run(async () => openRoom(await createRoom(db, { ...DEFAULTS, size: 30, auto: true }, true)));
  else if (act === 'create') run(() => onlyTeacher(make));
  if (act === 'login') run(login);
  if (act === 'kids') kids();
  if (act === 'book') openBook();
  if (act === 'auto') run(() => ref.setup({ auto: true }));
  if (act === 'next') next();
  if (act === 'time') run(ref.addTime);
  if (act === 'pause') run(ref.pause);
  if (act === 'revote') run(ref.revote);
  if (act === 'menu') menu();
  if (act === 'again') run(async () => { await ref.again(); if (KID) await ref.setup({ absent: {} }); });
  if (ver && +ver !== s.ver) run(() => ref.setup({ ver: +ver, counts: baseCounts(+ver) }));
  if (rule) run(() => ref.setup({ jpRule: rule }));
  if (kill) run(() => ref.setup({ kill: kill === 'auto' ? 'auto' : +kill }));
  if (id) run(() => ref.setup(id.startsWith('c-') ? { ...(KID ? { auto: false } : {}), counts: { ...s.counts, [id.slice(2)]: s.counts[id.slice(2)] + +d } } : { [id]: s[id] + d * (id === 'size' ? 1 : 10) }));
  if (k) {
    const absent = { ...s.absent }, was = absent[k];
    const flip = () => { if (was) delete absent[k]; else absent[k] = true; run(() => ref.setup({ absent })); };
    if (KID) return ask(`${jo(no(k), '을')} 내보낼까요?`, '이름을 잘못 썼을 때 써요. 다시 들어올 수 있어요.', [['아니요', null], ['내보내기', () => run(() => ref.release(k)), 'go']]);
    if (!room.seats?.[k]) return flip();
    ask(`${jo(no(k), '은')} 이미 들어왔어요`, '', [['자리 비우기', () => run(() => ref.release(k))], ['결석으로 빼기', flip], ['닫기', null, 'link']]);
  }
});

try {
  db = await connect(); offline(db); setInterval(tick, 200);
  db.on('open', (v) => { until = v || 0; draw(); });
  cleanup(db).catch(() => {});
  const c = store.get();
  const mine = c && await db.get(`rooms/${c}/meta/host`).catch(() => null);
  if (mine === db.uid) openRoom(c); else draw();
  if (code) teach = true; else if (!KID) await login();
} catch (e) { failed('#main', e); }
