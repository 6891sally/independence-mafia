// 사회자: 교사 화면이 게임을 진행하는 규칙입니다. 화면 그리기는 host.js가 합니다.
import { ROLES } from './roles.js';
import { deal, resolveNight, resolveVote, winner, checkCounts, isSpy, key, mix, rnd } from './engine.js';

const DAY = 86400000;
export const DEFAULTS = { ver: 1, size: 20, absent: {}, counts: { 친일파: 5, 의사: 2, 독립군: 2 }, kill: 'auto', jpRule: 'count', aim: 30, night: 40, talk: 120, vote: 40 };
// 버전을 바꿀 때 쓰는 기본 인원 (독립운동가는 나머지로 저절로 정해짐)
export const baseCounts = (ver) => Object.fromEntries(Object.entries(ROLES[ver]).filter(([r]) => r !== '독립운동가').map(([r, v]) => [r, v.d]));
// 학생끼리 할 때: 모인 인원에 맞는 추천 역할 수
export function suggest(ver, n) {
  const at = (min) => (n >= min ? 1 : 0), 친일파 = Math.max(1, Math.floor(n / 4));
  return ver === 2 ? { 친일파, 헌병: at(14), 의열단: at(9), 광혜원: at(5), 신민회: at(6), 서재필: at(10), 독립군: at(8), 윤봉길: at(11) } : { 친일파, 의사: at(5) + at(14), 독립군: at(6) + at(14) };
}
const FRESH = { phase: 'lobby', round: 0, deadline: 0, left: 0, paused: false };

// 게임에 참여하는 번호
export function openNumbers(set) {
  const o = {};
  for (let i = 1; i <= set.size; i++) if (!set.absent?.[key(i)]) o[key(i)] = true;
  return o;
}
// 능력 없는 독립운동가 수는 나머지 인원으로 저절로 정해짐
export function fullCounts(set) {
  const total = Object.keys(openNumbers(set)).length;
  return { ...set.counts, 독립운동가: total - Object.values(set.counts).reduce((a, b) => a + b, 0) };
}
export const problem = (set) => checkCounts(set.ver, fullCounts(set), Object.keys(openNumbers(set)).length);

// 하루 지난 방 지우기
export async function cleanup(db) {
  const all = (await db.get('index')) || {}, old = Object.keys(all).filter((c) => all[c] < db.now() - DAY);
  await Promise.all(old.map((c) => db.update('', { [`rooms/${c}`]: null, [`index/${c}`]: null }).catch(() => {})));
  return old.length;
}

export async function createRoom(db, set = DEFAULTS, kid = false) {
  const used = (await db.get('index')) || {};
  for (let i = 0; i < 20; i++) {
    const c = String(1000 + rnd(9000));
    if (used[c]) continue;
    try {
      await db.update('', {
        [`rooms/${c}`]: { meta: { host: db.uid, createdAt: db.TS, ...(kid ? { kid } : {}) }, pub: { ...FRESH, ...(kid ? { kid } : {}), ver: set.ver, game: 0, open: openNumbers(set) }, gm: { set } },
        [`index/${c}`]: db.TS
      });
      return c;
    } catch (e) { if (i > 3) throw e; }
  }
  throw new Error('방 번호를 만들지 못했어요.');
}

// room(): 지금 방 전체 값을 돌려주는 함수
export function makeReferee(db, code, room) {
  const base = `rooms/${code}`;
  const up = (o) => db.update(base, o);
  const pub = () => room().pub, set = () => ({ ...DEFAULTS, ...room().gm.set });
  const gKey = () => 'g' + pub().game, rKey = () => `${gKey()}r${pub().round}`;
  const timed = (phase) => ({ 'pub/phase': phase, 'pub/deadline': db.now() + set()[phase] * 1000, 'pub/left': 0, 'pub/paused': false });
  const still = (phase) => ({ 'pub/phase': phase, 'pub/deadline': 0, 'pub/left': 0, 'pub/paused': false });
  const state = () => { const r = room(); return { ver: r.pub.ver, round: r.pub.round, players: r.gm.players, alive: r.pub.alive || {}, aim: r.gm.aim || null, killMode: set().kill }; };
  const flags = (list) => Object.fromEntries(list.map((k) => [k, true]));

  async function start() {
    const s = set(), nums = Object.keys(openNumbers(s)), bad = problem(s);
    if (bad) throw new Error(bad);
    const players = deal(nums, fullCounts(s), ROLES[s.ver], s.ver), g = (pub().game || 0) + 1;
    // 같은 역할끼리 서로 알아보는 역할. mates에 적힌 사람이 고른 번호만 볼 수 있음 (보안 규칙)
    const knows = ['친일파', '의사', '독립군'], secret = {};
    for (const k of nums) {
      const p = players[k], spy = p.role === '친일파';
      secret[k] = { role: p.role, who: p.who, fact: p.fact, spy, self: p.role === '의사' || p.role === '광혜원', mates: knows.includes(p.role) ? flags(nums.filter((x) => x !== k && players[x].role === p.role)) : null, life: s.ver === 2 && p.role === '독립군' ? p.life : null };
    }
    await up({ ...still('role'), 'pub/ver': s.ver, 'pub/game': g, 'pub/round': 1, 'pub/open': flags(nums), 'pub/alive': flags(nums), 'pub/last': null, 'pub/cand': null, 'pub/revote': 0, 'pub/winner': null, 'pub/reveal': null,
      secret: { ['g' + g]: secret }, picks: null, votes: null, predict: null, chat: null, chatAt: null, ack: null, cmd: null, 'gm/players': players, 'gm/log': null, 'gm/winner': null, 'gm/aim': null });
  }
  function ending(w) {
    const players = room().gm.players, reveal = {};
    for (const k in players) reveal[k] = { role: players[k].role, who: players[k].who, fact: players[k].fact };
    return { ...still('end'), 'pub/winner': w, 'pub/reveal': reveal, 'gm/before': pub().phase };
  }
  // 고르는 시간을 먼저 닫은 다음 읽어서, 늦게 온 선택이 섞이지 않게 함
  async function closeAndRead(what) {
    await up({ 'pub/deadline': 0, 'pub/left': 0 });
    return (await db.get(`${base}/${what}/${rKey()}`)) || {};
  }
  // 버전 2: 윤봉길이 있으면 첫날 밤 전에 함께 탈락할 사람을 정함. 들키지 않게 모두가 고름 (0일째로 기록)
  const hasAim = () => pub().ver === 2 && Object.values(room().gm.players).some((p) => p.role === '윤봉길');
  async function endAim() {
    const picks = await closeAndRead('picks'), { players, alive } = state();
    const o = { ...timed('night'), 'pub/round': 1, 'gm/aim': picks[Object.keys(players).find((k) => players[k].role === '윤봉길')] || null };
    for (const k in alive) o[`secret/${gKey()}/${k}/log/r0`] = { t: picks[k] || 'x' };
    await up(o);
  }
  // 버전 2에서 본인만 아는 변화: 독립군의 남은 목숨, 헌병이 친일파로 변함
  function changes(r) {
    const o = {};
    if (pub().ver !== 2) return o;
    for (const k in r.players) if (r.players[k].role === '독립군') o[`secret/${gKey()}/${k}/life`] = Math.max(0, r.players[k].life);
    if (r.turned) { o[`secret/${gKey()}/${r.turned}/turned`] = true; o[`secret/${gKey()}/${r.turned}/spy`] = true; }
    return o;
  }
  const extra = (r) => ({ held: flags(r.held), chained: r.chained || null, turned: r.turned || null });
  async function endNight() {
    const picks = await closeAndRead('picks'), s = state(), r = resolveNight({ ...s, picks });
    const o = { ...still('morning'), 'pub/alive': r.alive, ...changes(r), 'pub/last': { type: 'night', out: flags(r.out), news: r.news }, 'gm/players': r.players,
      'gm/winner': winner(s.ver, r.players, r.alive, set().jpRule), [`gm/log/${rKey()}n`]: { round: s.round, type: 'night', kills: flags(r.kills), saved: flags(r.saved), out: flags(r.out), news: r.news, ...extra(r) } };
    // 모든 학생에게 똑같은 모양의 기록을 남김. 알아낸 것과 버틴 것은 본인 기록에만 더해짐
    for (const k in s.alive) o[`secret/${gKey()}/${k}/log/r${s.round}`] = { ...(r.results[k] || { t: picks[k] || 'x' }), ...(r.held.includes(k) ? { held: true } : {}) };
    await up(o);
  }
  async function endVote() {
    const votes = await closeAndRead('votes'), s = state(), r = resolveVote({ ...s, votes }), again = pub().revote || 0;
    await up({ ...still('result'), 'pub/alive': r.alive, ...changes(r), 'pub/last': { type: 'vote', out: flags(r.out), held: flags(r.held), tied: flags(r.tied), tie: r.tie, voted: r.voted, total: Object.keys(s.alive).length }, 'gm/players': r.players,
      'gm/winner': winner(s.ver, r.players, r.alive, set().jpRule), [`gm/log/${rKey()}v${again || ''}`]: { round: s.round, type: 'vote', again, tied: flags(r.tied), out: flags(r.out), tie: r.tie, voted: r.voted, ...extra(r) } });
  }
  const api = {
    start,
    async next() {
      const w = room().gm.winner;
      switch (pub().phase) {
        case 'lobby': return start();
        case 'role': return up(hasAim() ? { ...timed('aim'), 'pub/round': 0 } : timed('night'));
        case 'aim': return endAim();
        case 'night': return endNight();
        case 'morning': return up(w ? ending(w) : timed('talk'));
        case 'talk': return up({ ...timed('vote'), 'pub/cand': null, 'pub/revote': 0 });
        case 'vote': return endVote();
        case 'result': return up(w ? ending(w) : { ...timed('night'), 'pub/round': pub().round + 1 });
      }
    },
    // 동점이면 표가 같은 사람들만 두고 다시 투표. 앞의 표는 지움
    revote() {
      const p = pub(), tied = p.last?.tied;
      if (p.phase === 'result' && tied) return up({ ...timed('vote'), 'pub/cand': tied, 'pub/revote': (p.revote || 0) + 1, [`votes/${rKey()}`]: null });
    },
    addTime() {
      const p = pub();
      return up(p.paused ? { 'pub/left': p.left + 10000 } : { 'pub/deadline': Math.max(p.deadline, db.now()) + 10000 });
    },
    pause() {
      const p = pub();
      if (p.paused) return up({ 'pub/deadline': db.now() + p.left, 'pub/left': 0, 'pub/paused': false });
      const left = p.deadline - db.now();
      if (left > 0) return up({ 'pub/deadline': 0, 'pub/left': left, 'pub/paused': true });
    },
    // 잘못 처리된 탈락 되돌리기. 이미 끝난 게임이면 끝나기 전 단계로 돌아감
    async revive(k) {
      const p = pub(), r = room();
      if (!p.open?.[k] || p.alive?.[k] || ['lobby', 'role', 'aim'].includes(p.phase)) return;
      const players = structuredClone(r.gm.players), alive = { ...p.alive, [k]: true };
      players[k].life = 1;
    const back = {};
    if (p.ver === 2 && players[k].role === '독립군') back[`secret/${gKey()}/${k}/life`] = 1;
    // 되살아난 사람이 친일파면, 그 때문에 변했던 헌병은 원래대로
    if (players[k].role === '친일파') for (const x in players) if (players[x].turned) { players[x].turned = null; back[`secret/${gKey()}/${x}/turned`] = null; back[`secret/${gKey()}/${x}/spy`] = false; }
      const w = winner(p.ver, players, alive, set().jpRule);
      const o = { ...back, [`pub/alive/${k}`]: true, 'gm/players': players, 'gm/winner': w, [`pub/last/out/${k}`]: null, [`predict/${gKey()}/${k}`]: null };
      if (p.phase === 'end' && !w) {
        const b = r.gm.before, t = set()[b];
        Object.assign(o, still(b), { 'pub/winner': null, 'pub/reveal': null });
        if (t) Object.assign(o, { 'pub/left': t * 1000, 'pub/paused': true });
      } else if (p.phase === 'end' && p.winner !== 'none') o['pub/winner'] = w;
      await up(o);
    },
    stop: () => up(ending('none')),
    // 같은 방에서 다시 하기: 자리와 설정은 그대로
    again: () => up({ ...still('lobby'), 'pub/round': 0, 'pub/alive': null, 'pub/last': null, 'pub/cand': null, 'pub/revote': 0, 'pub/winner': null, 'pub/reveal': null, secret: null, picks: null, votes: null, predict: null, chat: null, chatAt: null, ack: null,
      'gm/players': null, 'gm/log': null, 'gm/winner': null, 'pub/open': openNumbers(set()) }),
    close: () => db.update('', { [base]: null, [`index/${code}`]: null }),
    // 대기실에서 설정 바꾸기. 결석이 된 번호의 자리는 비움
    async setup(change) {
      const s = { ...set(), ...change }, open = openNumbers(s), o = { 'gm/set': s, 'pub/open': open, 'pub/ver': s.ver };
      for (const [k, u] of Object.entries(room().seats || {})) if (!open[k]) Object.assign(o, { [`seats/${k}`]: null, [`uids/${u}`]: null, [`online/${k}`]: null });
      await up(o);
    },
    // 다른 태블릿으로 들어올 수 있게 자리 비우기 (역할은 번호에 남아 있음)
    release(k) {
      const u = room().seats?.[k];
      if (u) return up({ [`seats/${k}`]: null, [`uids/${u}`]: null, [`online/${k}`]: null, ...(pub().kid && pub().phase === 'lobby' ? { [`names/${k}`]: null } : {}) });
    },
    allowPhone: (u) => up({ [`admins/${u}`]: true, [`adminReq/${u}`]: null }),
    denyPhone: (u) => up({ [`adminReq/${u}`]: null })
  };
  return api;
}
