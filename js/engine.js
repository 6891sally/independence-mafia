// 게임 계산만 하는 파일입니다. 화면도 인터넷도 쓰지 않습니다. (tests/engine.test.js로 시험)
// 사람은 'n7'처럼 'n+번호'로 부릅니다.
// players: { n7: { role, who, fact, life, turned } }   alive: { n7: true }   picks: { n7: 'n3' }

export const key = (num) => 'n' + num;
export const num = (k) => Number(String(k).slice(1));
export const byNum = (a, b) => num(a) - num(b);

// 0 이상 k 미만의 고른 무작위 정수
export function rnd(k) {
  const m = Math.floor(2 ** 32 / k) * k, a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= m);
  return a[0] % k;
}
export function mix(list, r = rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = r(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 역할 나누기. counts: {친일파: 5, ...}, roles: roles.js의 A 또는 B
export function deal(keys, counts, roles, ver, r = rnd) {
  const cards = Object.keys(roles).flatMap((role) => {
    const people = mix(roles[role].p, r);
    return Array.from({ length: counts[role] || 0 }, (_, i) => ({
      role, who: people[i]?.[0] || '', fact: people[i]?.[1] || '', life: ver === 2 && role === '독립군' ? 2 : 1
    }));
  });
  if (cards.length !== keys.length) throw new Error('역할 수와 학생 수가 달라요.');
  const mixed = mix(cards, r);
  return Object.fromEntries(keys.map((k, i) => [k, mixed[i]]));
}

// 지금 친일파로 움직이는 사람 (변한 헌병 포함)
export const isSpy = (p) => p.role === '친일파' || (p.role === '헌병' && !!p.turned);
// 친일파 팀 (변하지 않은 헌병도 포함)
export const isJp = (p) => p.role === '친일파' || p.role === '헌병';

const living = (alive) => Object.keys(alive).filter((k) => alive[k]).sort(byNum);

// 친일파가 고를 수 있는 인원. mode: 'auto' | 1 | 2
export function killLimit(players, alive, mode) {
  if (mode === 1 || mode === 2) return mode;
  return living(alive).filter((k) => isSpy(players[k])).length >= 4 ? 2 : 1;
}

// 표가 많은 순서로 limit명. 같으면 무작위.
export function chooseKills(players, alive, picks, limit, r = rnd) {
  const count = {};
  for (const k of living(alive)) {
    const t = picks[k];
    if (isSpy(players[k]) && t && alive[t] && !isSpy(players[t])) count[t] = (count[t] || 0) + 1;
  }
  return mix(Object.keys(count), r).sort((a, b) => count[b] - count[a]).slice(0, limit);
}

// 한 사람이 공격(또는 투표)을 받았을 때. 목숨을 줄이고 탈락했는지 알려 줌
function hit(players, k) {
  players[k].life = (players[k].life || 1) - 1;
  return players[k].life <= 0;
}

// 탈락한 뒤 이어지는 일: 윤봉길이 정한 사람도 탈락, 헌병이 변함
function after(ver, players, alive, out, aim) {
  let chained = null, turned = null;
  if (ver === 2) {
    if (aim && alive[aim] && !out.includes(aim) && out.some((k) => players[k].role === '윤봉길')) {
      out.push(aim); players[aim].life = 0; chained = aim;
    }
    for (const k of out) delete alive[k];
    const on = living(alive);
    const mp = on.find((k) => players[k].role === '헌병' && !players[k].turned);
    if (mp && !on.some((k) => players[k].role === '친일파')) { players[mp].turned = true; turned = mp; }
  } else for (const k of out) delete alive[k];
  out.sort(byNum);
  return { chained, turned };
}

// 밤 결과. 받은 값은 바꾸지 않고 새 값을 돌려줌
export function resolveNight({ ver, round, players: P, alive: A, picks = {}, killMode = 'auto', aim = null }, r = rnd) {
  const players = structuredClone(P), alive = { ...A };
  const on = living(alive), results = {};
  const target = (k) => (picks[k] && alive[picks[k]] ? picks[k] : null);
  let news = null;

  // 1. 친일파와 의열단의 대상
  const kills = chooseKills(players, alive, picks, killLimit(players, alive, killMode), r);
  const attacked = new Set(kills), safe = new Set();
  for (const k of on) {
    const t = target(k), role = players[k].role;
    if (!t) continue;
    if (role === '의열단' && isSpy(players[t])) attacked.add(t);
    if (role === '의사' || role === '광혜원') safe.add(t);
    if (role === '독립군' && ver === 1) results[k] = { t, spy: players[t].role === '친일파' };
    const seen = players[t].role === '헌병' ? '독립운동가' : players[t].role;
    if (role === '신민회') results[k] = { t, role: seen };
    if (role === '서재필' && round >= 2) news = { t, role: seen };
  }
  // 2. 지킨 사람을 뺀다  3. 목숨을 줄인다 (여러 번 골라져도 1개만)
  const saved = [...attacked].filter((k) => safe.has(k)).sort(byNum);
  const out = [], held = [];
  for (const k of [...attacked].filter((x) => !safe.has(x)).sort(byNum)) (hit(players, k) ? out : held).push(k);
  // 4. 윤봉길  5. 헌병
  const more = after(ver, players, alive, out, aim);
  return { players, alive, kills: kills.sort(byNum), saved, out, held, results, news, ...more };
}

// 투표 세기. 표가 같거나 아무도 안 고르면 top은 null
export function tally(alive, votes = {}) {
  const count = {}; let voted = 0;
  for (const k of living(alive)) if (votes[k] && alive[votes[k]]) { count[votes[k]] = (count[votes[k]] || 0) + 1; voted++; }
  const list = Object.entries(count).sort((a, b) => b[1] - a[1]);
  const tie = list.length > 1 && list[0][1] === list[1][1];
  return { top: list.length && !tie ? list[0][0] : null, tie, tied: tie ? list.filter((x) => x[1] === list[0][1]).map((x) => x[0]).sort(byNum) : [], voted };
}

export function resolveVote({ ver, players: P, alive: A, votes, aim = null }) {
  const players = structuredClone(P), alive = { ...A };
  const { top, tie, tied, voted } = tally(alive, votes);
  const out = [], held = [];
  if (top) (hit(players, top) ? out : held).push(top);
  return { players, alive, tie, tied, voted, out, held, ...after(ver, players, alive, out, aim) };
}

// 'kr' 대한민국 팀, 'jp' 친일파 팀, null 계속. 두 조건이 함께 맞으면 대한민국 팀
// jpRule: 'count' 친일파 팀 수가 나머지와 같거나 많음 | 'power' 능력 없는 독립운동가만 남음 (버전 2)
export function winner(ver, players, alive, jpRule = 'count') {
  const on = living(alive), jp = on.filter((k) => isJp(players[k])).length;
  if (jp === 0) return 'kr';
  if (ver === 2 && jpRule === 'power') return on.some((k) => !isJp(players[k]) && players[k].role !== '독립운동가') ? null : 'jp';
  return jp >= on.length - jp ? 'jp' : null;
}

// 인원 설정이 괜찮은지. 문제가 있으면 안내 문장, 없으면 ''
export function checkCounts(ver, counts, total) {
  const n = (r) => counts[r] || 0, jp = n('친일파') + n('헌병');
  if (n('독립운동가') < 0) return '역할 수가 학생 수보다 많아요. 다른 역할을 줄여 주세요.';
  if (n('친일파') < 1) return '친일파가 한 명은 있어야 해요.';
  if (jp >= total - jp) return '친일파 팀이 나머지 인원보다 적어야 해요.';
  return '';
}
