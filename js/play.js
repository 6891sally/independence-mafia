// 학생 화면. 자기 자리의 자료만 읽습니다.
import { connect } from './net.js';
import { ROLES } from './roles.js';
import { isBad } from './filter.js';
import { NAMES, setNames, jo, clean } from './names.js';
import { backdrop, patriots, flower } from './art.js';
import { num, rnd } from './engine.js';
import { $, keys, no, list, cols, clock, title, day, TEAM, failed, offline, people, talkList, bubble, paper, gone } from './common.js';

backdrop();
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const tab = 't' + Math.random().toString(36).slice(2, 10);
const q = new URLSearchParams(location.search);
const KEY = 'mafia-room' + (q.get('emu') || '');
let db, code = '', pub = null, seats = {}, me = null, secret = null, picks = {}, vote = null, predict = null, chat = {}, sending = false;
let seen = false, msg = '', busy = false;
let offs = [], seatOffs = [], gameOffs = [], roundOffs = [], seatOf = null, gameOf = '', roundOf = '';
const stop = (a) => { a.forEach((f) => f()); a.length = 0; };
const base = () => `rooms/${code}`;

function leave(text) {
  stop(offs); stop(seatOffs); stop(gameOffs); stop(roundOffs);
  code = ''; pub = null; me = null; secret = null; seatOf = null; gameOf = roundOf = ''; msg = text || ''; store.set(KEY, ''); closeCard(); draw();
}
async function enter(c) {
  if (!/^\d{4}$/.test(c)) { msg = '방 번호 4자리를 써 주세요.'; return draw(); }
  busy = true; draw();
  const p = await db.get(`rooms/${c}/pub`).catch(() => null);
  busy = false;
  if (!p) { leave(`${c}번 방이 없어요. 번호를 다시 확인해 주세요.`); return; }
  code = c; msg = ''; store.set(KEY, c);
  let first = true;
  offs.push(db.on(`${base()}/pub`, (v) => { if (!v) return leave('방이 닫혔어요.'); pub = v; follow(); draw(); }));
  offs.push(db.on(`${base()}/seats`, (v) => { seats = v || {}; draw(); }));
  offs.push(db.on(`${base()}/uids/${db.uid}`, (v) => {
    if (me && !v && !first && !busy) msg = pub?.kid ? '자리에서 나왔어요. 다시 들어와 주세요.' : '선생님이 자리를 비웠어요. 번호를 다시 골라 주세요.';
    first = false; me = v; follow(); draw();
  }));
}
// 자리, 판, 날이 바뀌면 읽는 곳을 새로 맞춤
function follow() {
  if (!pub) return;
  if (seatOf !== me) {
    stop(seatOffs); seatOf = me;
    if (me) seatOffs.push(db.on(`${base()}/names`, (v) => { setNames(v); draw(); })); else setNames(null);
    if (me) seatOffs.push(db.presence(`${base()}/online/${me}/${tab}`, true, null));
  }
  const g = me && pub.phase !== 'lobby' ? `g${pub.game}/${me}` : '';
  if (gameOf !== g) {
    stop(gameOffs); gameOf = g; secret = null; predict = null; seen = false; closeCard();
    if (g) {
      seen = store.get(KEY + 'seen') === code + g;
      gameOffs.push(db.on(`${base()}/secret/${g}`, (v) => { secret = v; round(); draw(); }));
      gameOffs.push(db.on(`${base()}/predict/${g}`, (v) => { predict = v; draw(); }));
    }
  }
  round();
}
function round() {
  const r = gameOf && secret ? `g${pub.game}r${pub.round}` : '', on = !!pub.alive?.[me], id = r && `${r}${me}${on}${keys(secret.mates)}`;
  if (roundOf === id) return;
  stop(roundOffs); roundOf = id; picks = {}; vote = null; chat = {};
  if (!r) return;
  for (const k of [me, ...(on ? keys(secret.mates) : [])]) roundOffs.push(db.on(`${base()}/picks/${r}/${k}`, (v) => { picks[k] = v; draw(); }));
  roundOffs.push(db.on(`${base()}/chat/${r}`, (v) => { chat = v || {}; drawChat(); }));
  roundOffs.push(db.on(`${base()}/votes/${r}/${me}`, (v) => { vote = v; draw(); }));
}

const alive = () => !!pub.alive?.[me];
const open = () => !pub.paused && pub.deadline > db.now();

function board(chosen) {
  const ks = keys(pub.open), can = open(), cand = pub.phase === 'vote' && pub.cand; // cand: 재투표 때 고를 수 있는 사람
  return `<div class="board" style="grid-template-columns:repeat(${cols(ks.length)},minmax(0,1fr))">${ks.map((k) => {
    const on = pub.alive?.[k];
    return `<button data-k="${k}" class="${on ? '' : 'out'}${chosen === k ? ' on' : ''}" aria-pressed="${chosen === k}" ${on && can && (!cand || cand[k]) ? '' : 'disabled'}><b>${num(k)}</b><small>${[NAMES[k], k === me ? (NAMES[k] ? '(나)' : '나') : '', on ? '' : '탈락'].filter(Boolean).join(' ')}</small></button>`;
  }).join('')}</div>`;
}
const outs = () => {
  const ks = keys(pub.last?.out);
  return `<div class="moon"><p class="big ${ks.length > 3 ? 'two many' : ks.length > 1 || !ks.length ? 'two' : ''}">${ks.length ? ks.map((k) => num(k) + '번').join('<br>') : pub.last?.tied ? '동점' : pub.last?.type === 'vote' ? '탈락<br>없음' : '모두<br>무사해요'}</p></div>`;
};
const outText = () => {
  const ks = keys(pub.last?.out), held = keys(pub.last?.held);
  if (held.length && !ks.length) return `${jo(no(held[0]), '은')} 목숨이 하나 남아 버텼어요`;
  if (pub.last?.out?.[me]) return '내가 탈락했어요';
  if (ks.length) return `${jo(list(ks), '이')} 탈락했어요`;
  return pub.last?.tied ? `${list(keys(pub.last.tied))}의 표가 같아요` : '아무도 탈락하지 않았어요';
};
const guess = () => `<h2>어느 팀이 이길까요?</h2><div class="duo">${['kr', 'jp'].map((t) => `<button data-guess="${t}" aria-pressed="${predict === t}">${TEAM[t]}</button>`).join('')}</div><p class="small">${predict ? '골랐어요. 게임이 끝나기 전까지 바꿀 수 있어요.' : '한 팀을 골라 보세요.'}</p>`;

function stage() {
  if (!code) return `<form class="join" id="join">${patriots()}<h2>방 번호를 써 주세요</h2><input id="code" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="방 번호 4자리" placeholder="0000"><button class="go" ${busy ? 'disabled' : ''}>들어가기</button><p class="warn" role="status">${msg}</p></form>`;
  if (!pub) return '<h2>연결하고 있어요</h2>';
  if (!me) {
    const ks = keys(pub.open);
    const free = ks.some((k) => !seats[k]);
    if (pub.kid && pub.phase === 'lobby') return `<form class="join" id="nick">${patriots()}<h2>이름을 써 주세요</h2><input id="myname" class="name" maxlength="8" autocomplete="off" aria-label="이름" placeholder="이름"><button class="go" ${busy ? 'disabled' : ''}>들어가기</button><p class="warn" role="status">${msg}</p></form>`;
    return `<h2>${free ? '내 출석 번호를 누르세요' : '빈자리가 없어요. 선생님을 불러 주세요.'}</h2><div class="board" style="grid-template-columns:repeat(${cols(ks.length)},minmax(0,1fr))">${ks.map((k) => `<button data-seat="${k}" ${seats[k] || busy ? 'disabled' : ''}><b>${num(k)}</b>${seats[k] ? '<small>들어옴</small>' : ''}</button>`).join('')}</div><p class="warn" role="status">${msg}</p>`;
  }
  if (pub.phase === 'lobby') return `<div class="moon"><p class="big">${num(me)}</p><span>번</span></div><div class="sign">${flower()}<h2>${NAMES[me] ? NAMES[me] + ', ' : ''}들어왔어요. 친구들을 기다려요</h2>${flower()}</div><button data-act="unseat">${pub.kid ? '이름을 다시 쓸래요' : '번호를 잘못 골랐어요'}</button><p class="warn" role="status">${msg}</p>`;
  if (!secret) return '<h2>불러오고 있어요</h2>';
  if (pub.phase === 'end') {
    const mine = pub.reveal?.[me], w = pub.winner;
    const hit = !alive() && predict && TEAM[w] ? (predict === w ? '내 예측이 맞았어요!' : '내 예측이 빗나갔어요.') : '';
    return `<div class="sign">${w === 'jp' ? '' : flower()}<h2>${TEAM[w] ? TEAM[w] + ' 승리!' : '게임이 끝났어요'}</h2>${w === 'jp' ? '' : flower()}</div>${hit ? `<p class="big" style="font-size:26px;color:var(--moon)">${hit}</p>` : ''}<p>나는 <b>${mine?.role || ''}</b>${mine?.who ? `, 내가 맡은 인물은 <b>${mine.who}</b>` : ''}. ${mine?.fact || ''}</p>${people(pub.reveal, pub.alive, me)}`;
  }
  if (pub.phase === 'role') return seen
    ? '<div class="moon"><p class="big two">준비<br>끝</p></div><h2>친구들을 기다려요</h2><p class="small">내 역할은 게임이 끝날 때까지 비밀이에요.</p>'
    : `<div class="moon"><p class="big">${num(me)}</p><span>번의 역할</span></div><h2>나만 화면을 보세요</h2><button class="go" data-act="card">내 역할 보기</button>`;
  if (pub.phase === 'morning' || pub.phase === 'result') return `${pub.phase === 'morning' && pub.last?.news ? `<div class="withnews">${outs()}${paper(pub.last.news)}</div>` : outs()}<h2>${outText()}</h2>${alive() ? '' : guess()}`;
  if (pub.phase === 'talk' && alive()) return gone(pub) + '<div id="log" aria-live="polite"></div><form id="say"><input id="text" maxlength="60" autocomplete="off" enterkeyhint="send" aria-label="하고 싶은 말" placeholder="누가 친일파일까요? 생각을 써 보세요"><button class="go">보내기</button></form><p class="warn" id="tip" role="status"></p>';
  if (!alive()) return `<h2 class="small" style="font-size:22px">나는 탈락했어요. 조용히 지켜봐 주세요.</h2>${guess()}${pub.phase === 'talk' ? gone(pub) + '<div id="log" aria-live="polite"></div>' : ''}`;
  const night = pub.phase !== 'vote', c = night ? picks[me] : vote; // 밤과 시작 전 정하기는 같은 모양
  const tip = msg || (pub.paused ? '선생님이 잠시 멈췄어요.' : !open() ? '시간이 끝났어요. 선생님을 기다려요.' : c ? `${jo(no(c), '을')} 골랐어요. 시간이 끝나기 전까지 바꿀 수 있어요.` : '번호를 누르면 골라져요.');
  return `<h2>${night ? '한 명을 고르세요' : pub.cand ? `${list(keys(pub.cand))} 중에서 다시 투표하세요` : '탈락할 사람에게 투표하세요'}</h2>${board(c)}<p class="warn" role="status">${tip}</p>`;
}
const PAIR = ['의사', '독립군'];
const pals = () => (secret.spy ? '우리 편' : `같은 ${secret.role}`);
const palLine = (none) => (secret.spy || PAIR.includes(secret.role) ? `${pals()}: ${list(keys(secret.mates)) || '나 혼자예요'}` : none);
// 버전 2의 밤 안내. 없으면 능력 없는 사람과 같은 말
const nightTip = () => ({
  헌병: secret.turned && '친일파로 변했어요. 탈락시킬 사람을 골라요.',
  의열단: '친일파 같은 사람을 골라요. 친일파가 맞으면 탈락해요.',
  광혜원: '오늘 밤 살릴 사람을 골라요. 나를 골라도 돼요.',
  신민회: '역할을 알고 싶은 사람을 골라요. 결과는 아침에 여기 나와요.',
  서재필: pub.round < 2 ? '신문은 둘째 날 밤부터 나와요. 오늘은 고르기만 해요.' : '신문에 실을 사람을 골라요. 아침에 그 사람의 역할이 모두에게 나와요.',
  독립군: `가장 의심되는 사람을 골라요. 남은 목숨은 ${secret.life}개예요.`
}[secret.role]);
// 쪽지: 모든 역할이 같은 자리, 같은 크기, 같은 색
function memo() {
  const old = Object.entries(secret.log || {}).sort((a, b) => num(a[0]) - num(b[0]));
  const log = old.map(([r, l]) => `${num(r) ? num(r) + '일째 밤' : '시작 전'} ${l.t === 'x' ? '안 고름' : no(l.t) + (l.role ? `(${l.role})` : l.spy === undefined ? '' : l.spy ? ' 친일파예요' : ' 친일파가 아니에요')}${l.held ? ' · 공격을 받았지만 버텼어요' : ''}`).join(', ');
  const plain = '가장 의심되는 사람을 골라요. 게임 결과에는 영향이 없어요.', past = `<p>${log || '아직 지난 기록이 없어요.'}</p>`;
  if (pub.phase === 'aim') return `<p>${secret.role === '윤봉길' ? '내가 탈락할 때 함께 탈락할 사람을 정해요. 친일파 같은 사람을 고르세요.' : plain}</p>${past}`;
  if (pub.phase === 'night' && alive() && pub.ver === 2 && secret.role !== '친일파') return `<p>${nightTip() || plain}</p>${past}`;
  if (pub.phase === 'night' && alive()) {
    const now = keys(secret.mates).filter((k) => pub.alive[k]).map((k) => `${no(k)} → ${picks[k] ? no(picks[k]) : '아직'}`).join(', ');
    const a = (now ? `${pals()}${secret.role === '의사' ? '가' : '이'} 고른 번호: ${now}. ` : secret.spy ? '우리 편은 나 혼자예요. ' : '') + (secret.spy ? '' : { 의사: '오늘 밤 지켜 줄 사람을 골라요. 나를 골라도 돼요.', 독립군: '친일파인지 확인할 사람을 골라요. 결과는 아침에 여기 나와요.' }[secret.role] || plain);
    return `<p>${a}</p><p>${log || '아직 지난 기록이 없어요.'}</p>`;
  }
  if (secret.turned) return `<p>친일파가 모두 탈락해서 내가 친일파로 변했어요.</p>${past}`;
  if (secret.life) return `<p>남은 목숨은 ${secret.life}개예요.</p>${past}`;
  return `<p>${palLine('내가 밤에 고른 사람이 여기에 남아요.')}</p><p>${log || '아직 지난 기록이 없어요.'}</p>`;
}
// 토의 글. 글을 쓰는 동안 글쇠판이 닫히지 않게 글 목록만 새로 그림
function drawChat() {
  const box = $('#log'); if (!box || !pub) return;
  const h = talkList(chat).map((m) => bubble(m, me)).join('') || '<p class="small">아직 글이 없어요. 먼저 써 보세요.</p>';
  if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; box.scrollTop = box.scrollHeight; }
  const t = $('#text'); if (!t) return;
  const can = open(); $('#say button').disabled = !can || sending;
  if (!can) $('#tip').textContent = lead(pub.paused ? '선생님이 잠시 멈췄어요.' : '토의 시간이 끝났어요.');
  else if (/멈췄|끝났/.test($('#tip').textContent)) $('#tip').textContent = '';
}
async function say() {
  const t = $('#text'), text = t.value.replace(/\s+/g, ' ').trim(), tip = (s) => { if ($('#tip')) $('#tip').textContent = s; };
  if (!text || sending || !open()) return;
  if (isBad(text)) return tip('고운 말로 바꿔 주세요. 이 글은 보내지 않았어요.');
  sending = true; drawChat();
  const r = `g${pub.game}r${pub.round}`, id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  try { await db.update(base(), { [`chat/${r}/${id}`]: { n: me, t: text, at: db.TS }, [`chatAt/${me}`]: db.TS }); if (t.value.replace(/\s+/g, ' ').trim() === text) t.value = ''; tip(''); }
  catch { tip(open() ? '보내지 못했어요. 조금 뒤에 다시 눌러 주세요.' : '토의 시간이 끝났어요.'); }
  setTimeout(() => { sending = false; drawChat(); }, 1600);
}
// 학생끼리 하는 방에서는 선생님 대신 사회자가 진행함
const lead = (t) => (pub?.kid ? t.replace(/선생님이/g, '사회자가').replace(/선생님을/g, '사회자를') : t);
let shown = {};
function put(sel, html) { html = lead(html); if (shown[sel] === html) return false; shown[sel] = html; $(sel).innerHTML = html; return true; }
function draw() {
  const inGame = code && pub && me && pub.phase !== 'lobby' && secret;
  const head = code && pub ? `<span class="chip">${me ? no(me) : '방 ' + code}</span><h1>${me ? title(pub) : pub.kid && pub.phase === 'lobby' ? '이름 쓰기' : '번호 고르기'}</h1><span class="clock" id="clock"></span>` : '';
  const foot = inGame && pub.phase !== 'end' ? `<div id="memo">${pub.phase === 'role' ? '<p>쪽지 칸이에요. 게임을 하면 여기에 기록이 남아요.</p>' : memo()}</div><button data-act="card">내 역할</button>` : '';
  const typed = $('#code')?.value, wrote = $('#myname')?.value ?? store.get('mafia-nick') ?? '';
  document.body.classList.toggle('talk', !!inGame && pub.phase === 'talk');
  $('#wait').hidden = !(code && pub?.hostOn === false); $('#wait').textContent = `${pub?.kid ? '사회자' : '선생님'} 화면을 기다리고 있어요.`;
  // 바뀐 곳만 새로 그림. 시계는 머리글과 따로 움직임
  put('#play>header', head); if (put('#stage', stage())) { if ($('#code') && typed) $('#code').value = typed; if ($('#myname')) $('#myname').value = wrote; } put('#foot', foot);
  drawChat(); tick();
}
let wasOpen = null;
function tick() {
  if (!pub) return;
  const c = $('#clock'); if (c) c.textContent = me ? clock(pub, db.now()) : '';
  const o = open(); if (wasOpen !== o) { wasOpen = o; msg = ''; draw(); }
  
}

// 역할 카드: 10초 뒤 저절로 가려짐
let hide;
function closeCard() { clearTimeout(hide); const d = $('#dlg'); if (d.open) d.close(); d.innerHTML = ''; }
function openCard() {
  if (!secret) return;
  const d = $('#dlg'); d.style.width = 'min(96vw,820px)';
  d.innerHTML = `<div class="paper" style="padding:0;width:100%">${flower()}<p class="tag">${no(me)}의 역할</p><p class="big">${secret.role}</p><p class="who">${secret.who || ''}</p><p class="fact">${secret.fact || ''}</p><p class="job">${secret.turned ? '친일파로 변했어요. 밤마다 탈락시킬 사람을 골라요. 누가 조사해도 독립운동가로 나와요.' : ROLES[pub.ver][secret.role].job}</p><p class="pal">${palLine('내 역할은 끝날 때까지 비밀이에요.')}</p><button class="go" data-act="hide">다 봤어요, 가리기</button></div>`;
  d.showModal(); clearTimeout(hide); hide = setTimeout(doneCard, 15000);
}
function doneCard() {
  closeCard();
  if (pub?.phase === 'role' && !seen) { seen = true; store.set(KEY + 'seen', code + gameOf); db.set(`${base()}/ack/${me}`, true).catch(() => {}); draw(); }
}
$('#dlg').addEventListener('cancel', (e) => { e.preventDefault(); doneCard(); });

async function choose(k) {
  const real = pub.phase === 'night', night = real || pub.phase === 'aim';
  if (k === me && !(real && secret.self)) { msg = '나는 고를 수 없어요.'; return draw(); }
  if (real && !secret.self && secret.mates?.[k]) { msg = '이 사람은 고를 수 없어요.'; return draw(); }
  msg = '';
  try { await db.set(`${base()}/${night ? 'picks' : 'votes'}/g${pub.game}r${pub.round}/${me}`, k); }
  catch { msg = '시간이 끝나서 고를 수 없어요.'; draw(); }
}
async function sit(k) {
  busy = true; msg = ''; draw();
  try { await db.update(base(), { [`seats/${k}`]: db.uid, [`uids/${db.uid}`]: k }); }
  catch { msg = `${jo(no(k), '은')} 다른 친구가 먼저 들어왔어요. 내 번호가 맞으면 선생님을 불러 주세요.`; }
  busy = false; draw();
}
// 학생끼리 하는 방: 이름만 쓰면 빈 번호가 저절로 붙음. 여럿이 한꺼번에 들어와 겹치면 다른 번호로 다시 해 봄
async function join() {
  const n = clean($('#myname').value); msg = '';
  if (!n || isBad(n)) { msg = n ? '이름을 바르게 써 주세요.' : '이름을 한글이나 영어로 써 주세요.'; return draw(); }
  store.set('mafia-nick', n); busy = true; draw();
  let done = false;
  for (let i = 0; i < 12 && !done && pub?.phase === 'lobby'; i++) {
    const free = keys(pub.open).filter((k) => !seats[k]); if (!free.length) break;
    const k = free[rnd(Math.min(free.length, 1 + i * 3))];
    try { await db.update(base(), { [`seats/${k}`]: db.uid, [`uids/${db.uid}`]: k, [`names/${k}`]: n }); done = true; } catch { await new Promise((r) => setTimeout(r, 100 + rnd(300))); }
  }
  msg = done ? '' : pub?.phase === 'lobby' ? '들어가지 못했어요. 다시 눌러 주세요.' : '게임이 이미 시작했어요.';
  busy = false; draw();
}
// 글쇠판이 올라와 화면이 줄어도 가장 최근 글이 보이게 함
addEventListener('resize', () => { const l = $('#log'); if (l) l.scrollTop = l.scrollHeight; });
document.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.id === 'say') say(); else if (e.target.id === 'nick') join(); else enter($('#code').value.trim()); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const { k, seat, guess: g, act } = b.dataset;
  if (k && ['aim', 'night', 'vote'].includes(pub.phase)) choose(k);
  if (seat) sit(seat);
  if (g) db.set(`${base()}/predict/${gameOf}`, g).catch(() => {});
  if (act === 'card') openCard();
  if (act === 'hide') doneCard();
  if (act === 'unseat') db.update(base(), { [`seats/${me}`]: null, [`uids/${db.uid}`]: null, ...(pub.kid ? { [`names/${me}`]: null } : {}) }).then(() => { msg = ''; draw(); }).catch(() => {});
});
addEventListener('contextmenu', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });

try {
  db = await connect(); offline(db); setInterval(tick, 200);
  const c = q.get('room') || store.get(KEY);
  if (c) await enter(c); else draw();
} catch (e) { failed('#stage', e); }
