// 버전 2를 가짜 학생 20명이 끝까지 하는 시험입니다. 모든 능력이 한 번씩 쓰이도록 고르는 사람을 정해 둡니다.
// 돌리는 법은 full-game.mjs와 같습니다. (--real이면 진짜 Firebase)
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInAnonymously, connectAuthEmulator, deleteUser } from 'firebase/auth';
import * as D from 'firebase/database';
import { firebaseConfig } from '../js/firebase-config.js';
import { makeDb } from '../js/db.js';
import { createRoom, makeReferee, baseCounts } from '../js/referee.js';
console.warn = () => {};
const real = process.argv.includes('--real'), N = 20, t0 = Date.now(), apps = [];
let bad = 0, good = 0;
const check = (name, ok, more = '') => { ok ? good++ : bad++; console.log(ok ? '  통과' : '✕ 실패', name, ok ? '' : more); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, name, ms = 8000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) { check(name, false, '시간 초과'); return false; } await wait(20); } return true; };
const denied = (p) => p.then(() => false, (e) => /permission.denied/i.test(e.code + e.message));
async function person(name) {
  const app = initializeApp(real ? firebaseConfig : { ...firebaseConfig, databaseURL: 'http://127.0.0.1:9100?ns=maeil-math-grader-default-rtdb' }, name), auth = getAuth(app);
  if (!real) connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  const { user } = await signInAnonymously(auth), me = { name, app, user, db: makeDb(D, D.getDatabase(app), user.uid) };
  apps.push(me); return me;
}
const [host, ...st] = await Promise.all(Array.from({ length: N + 1 }, (_, i) => person('v' + i)));
const code = await createRoom(host.db), base = `rooms/${code}`;
let room = null; host.db.on(base, (v) => { room = v; }); await until(() => room?.gm, '방 읽기');
const ref = makeReferee(host.db, code, () => room);
// 버팀을 밤과 투표에서 한 번씩 보려고 독립군을 2명으로 함
await ref.setup({ ver: 2, counts: { ...baseCounts(2), 독립군: 2 } }); await until(() => room.pub.ver === 2, '버전 2');
await Promise.all(st.map((s, i) => { s.k = 'n' + (i + 1); return s.db.update(base, { [`seats/${s.k}`]: s.db.uid, [`uids/${s.db.uid}`]: s.k }); }));
await until(() => Object.keys(room.seats || {}).length === N, '20명 입장');

await ref.next(); await until(() => room.pub.phase === 'role' && room.secret, '역할 확인');
const mine = (s) => s.db.get(`${base}/secret/g1/${s.k}`), by = {};
await Promise.all(st.map(async (s) => { s.role = (await mine(s)).role; (by[s.role] ??= []).push(s); }));
const one = (r) => by[r][0], spies = by.친일파, cits = by.독립운동가, 헌병 = one('헌병'), 의열단 = one('의열단'), 광혜원 = one('광혜원'), 신민회 = one('신민회'), 서재필 = one('서재필'), 윤봉길 = one('윤봉길'), [군1, 군2] = by.독립군;
check('버전 2 역할 인원', spies.length === 5 && cits.length === 7 && ['헌병', '의열단', '광혜원', '신민회', '서재필', '윤봉길'].every((r) => by[r].length === 1));
check('친일파는 헌병을 모르고, 헌병도 친일파를 모름', (await Promise.all(spies.map(mine))).every((x) => !x.mates[헌병.k]) && !(await mine(헌병)).mates && !(await mine(헌병)).spy);
check('독립군은 목숨이 2개', (await mine(군1)).life === 2 && !(await mine(cits[0])).life);

const alive = () => st.filter((s) => room.pub.alive?.[s.k]), gone = () => Object.keys(room.pub.last.out || {}).sort().join(), ks = (...a) => a.map((s) => s.k).sort().join();
const phaseIs = (p) => until(() => room.pub.phase === p, `${p} 단계`), log = async (s, r) => (await mine(s)).log[`r${r}`];
// plan에 적힌 사람은 그 사람을, 나머지는 아무나(결과에 영향 없는 사람은 자기 말고 첫 번째) 고름. null이면 안 고름
async function choose(what, plan) {
  const r = `g1r${room.pub.round}`, on = alive(), sent = {};
  for (const s of on) { const t = plan.has(s) ? plan.get(s) : what === 'votes' ? plan.get('all') : on.find((x) => x !== s); if (t && !(what === 'votes' && t === s)) sent[s.k] = t.k; }
  await Promise.all(on.filter((s) => sent[s.k]).map((s) => s.db.set(`${base}/${what}/${r}/${s.k}`, sent[s.k])));
  await until(() => Object.keys(sent).every((k) => room[what]?.[r]?.[k] === sent[k]), '고르기 모임');
}
async function night(plan) {
  const m = new Map([...spies, 헌병, 의열단, 광혜원, 신민회, 서재필].map((s) => [s, null])); for (const [s, t] of plan) m.set(s, t);
  await choose('picks', m); await ref.next(); await phaseIs('morning');
}
async function vote(all) { await ref.next(); await phaseIs('talk'); await ref.next(); await phaseIs('vote'); await choose('votes', new Map([['all', all]])); await ref.next(); await phaseIs('result'); }

console.log('\n[시작 전 정하기]');
await ref.next(); await phaseIs('aim');
check('다른 학생은 윤봉길이 고른 사람을 못 봄', await denied(cits[0].db.get(`${base}/picks/g1r0/${윤봉길.k}`)));
check('자기 자신은 정할 수 없음', await denied(윤봉길.db.set(`${base}/picks/g1r0/${윤봉길.k}`, 윤봉길.k)));
await choose('picks', new Map([[윤봉길, spies[2]]])); check('모두가 고를 수 있음', Object.keys(room.picks.g1r0).length === N);
await ref.next(); await phaseIs('night');
check('첫째 날 밤으로 넘어감', room.pub.round === 1 && room.gm.aim === spies[2].k);
check('정한 사람이 내 기록에 남음', (await log(윤봉길, 0)).t === spies[2].k);
check('누구를 정했는지 학생은 볼 수 없음', await denied(cits[0].db.get(`${base}/gm/aim`)));

console.log('\n[첫째 날]');
await night([...spies.map((s) => [s, 군1]), [의열단, spies[0]], [신민회, 헌병], [서재필, spies[1]]]);
check('의열단이 고른 친일파만 탈락', gone() === ks(spies[0]), gone());
check('독립군은 밤에 버팀, 본인만 앎', (await log(군1, 1)).held === true && (await mine(군1)).life === 1 && !JSON.stringify(room.pub.last).includes('held'));
check('신민회가 헌병을 조사하면 독립운동가', (await log(신민회, 1)).role === '독립운동가');
check('서재필의 신문은 첫째 날에 안 나옴', !room.pub.last.news);
check('다른 사람 기록은 볼 수 없음', await denied(cits[0].db.get(`${base}/secret/g1/${신민회.k}/log`)));
await ref.next(); await phaseIs('talk'); await ref.next(); await phaseIs('vote');
await choose('votes', new Map([[군2, cits[0]], [cits[0], 군2], [cits[1], 신민회], [신민회, 군2], [cits[2], cits[0]]])); await ref.next(); await phaseIs('result');
check('동점이면 탈락 없이 표가 같은 사람만 알림', gone() === '' && Object.keys(room.pub.last.tied).sort().join() === ks(군2, cits[0]));
await ref.revote(); await phaseIs('vote');
check('재투표는 앞의 표를 지우고 시작', !room.votes?.g1r1);
check('재투표에서 동점자가 아닌 사람은 고를 수 없음', await denied(cits[1].db.set(`${base}/votes/g1r1/${cits[1].k}`, 신민회.k)));
await choose('votes', new Map([[군2, cits[0]], [cits[0], 군2]])); await ref.next(); await phaseIs('result');
check('재투표도 동점이면 한 번 더 할 수 있음', !!room.pub.last.tied); await ref.revote(); await phaseIs('vote');
await choose('votes', new Map([['all', 군2]])); await ref.next(); await phaseIs('result');
check('재투표 기록이 따로 남음', !!room.gm.log.g1r1v && !!room.gm.log.g1r1v1 && !!room.gm.log.g1r1v2);
check('독립군은 투표에서 버티고 모두에게 알림', gone() === '' && room.pub.last.held?.[군2.k] && room.pub.alive[군2.k] && (await mine(군2)).life === 1);

console.log('\n[둘째 날]');
await ref.next(); await phaseIs('night');
await night([[spies[1], cits[0]], [spies[2], cits[0]], [spies[3], cits[0]], [spies[4], cits[0]], [광혜원, cits[0]], [의열단, 헌병], [신민회, spies[1]], [서재필, spies[3]]]);
check('광혜원이 살리고, 의열단은 헌병에게 안 통함', gone() === '', gone());
check('신민회가 친일파를 알아냄', (await log(신민회, 2)).role === '친일파');
check('신문 기사를 모두가 봄', JSON.stringify(await cits[1].db.get(`${base}/pub/last/news`)) === JSON.stringify({ role: '친일파', t: spies[3].k }));
await vote(윤봉길); check('다음 투표는 다시 모두 중에서 고름', !room.pub.cand);
check('윤봉길과 정한 사람이 함께 탈락', gone() === ks(윤봉길, spies[2]), gone());

console.log('\n[셋째 날: 헌병이 변함]');
await ref.next(); await phaseIs('night');
await night([[의열단, spies[1]]]); check('의열단이 또 맞힘', gone() === ks(spies[1]));
await vote(spies[3]);
check('친일파가 남아 있으면 헌병은 그대로', !(await mine(헌병)).turned);
await ref.next(); await phaseIs('night');
await night([[의열단, spies[4]]]);
check('친일파가 모두 탈락하면 헌병이 변함', (await mine(헌병)).turned === true && (await mine(헌병)).spy === true && !room.gm.winner);
check('헌병이 변한 것은 공개되지 않음', !JSON.stringify(await cits[1].db.get(`${base}/pub`)).match(/헌병|turned/));
await ref.revive(spies[4].k); check('마지막 친일파를 되돌리면 헌병도 원래대로', await until(() => room.pub.alive[spies[4].k] && !room.secret.g1[헌병.k].turned && !room.secret.g1[헌병.k].spy, '되돌리기'));
await vote(spies[4]); check('다시 탈락하면 다시 변함', (await mine(헌병)).turned === true);
await ref.next(); await phaseIs('night');
await night([[헌병, cits[2]], [신민회, 헌병]]);
check('변한 헌병이 고른 사람이 탈락', gone() === ks(cits[2]), gone());
check('변한 뒤에도 조사하면 독립운동가', (await log(신민회, room.pub.round)).role === '독립운동가');
await vote(cits[3]); await ref.next(); await phaseIs('night');
await night([[의열단, 헌병]]);
check('변한 헌병에게는 의열단이 통하고 대한민국 팀 승리', gone() === ks(헌병) && room.gm.winner === 'kr', gone());
await ref.next(); await phaseIs('end');
check('끝나면 헌병은 헌병으로 공개', room.pub.winner === 'kr' && room.pub.reveal[헌병.k].role === '헌병');

console.log('\n[다시 하기: 윤봉길이 없는 판, 다른 승리 조건]');
await ref.again(); await until(() => room.pub.phase === 'lobby', '대기실');
await ref.setup({ jpRule: 'power', counts: { ...Object.fromEntries(Object.keys(baseCounts(2)).map((r) => [r, 0])), 친일파: 2, 의열단: 1 } }); await until(() => room.gm.set.jpRule === 'power', '설정');
await ref.next(); await until(() => room.pub.phase === 'role' && room.pub.game === 2, '두 번째 판');
await ref.next(); await phaseIs('night'); check('윤봉길이 없으면 바로 밤', room.pub.round === 1);
const P = room.gm.players, bomb = Object.keys(P).find((k) => P[k].role === '의열단'), sp = st.filter((s) => P[s.k].role === '친일파');
await Promise.all(sp.map((s) => s.db.set(`${base}/picks/g2r1/${s.k}`, bomb))); await until(() => Object.keys(room.picks?.g2r1 || {}).length === 2, '고르기');
await ref.next(); await phaseIs('morning'); check('능력 있는 사람이 없어지면 친일파 팀 승리', room.gm.winner === 'jp');
await ref.close(); await until(() => room === null, '방 닫기');
console.log(`\n버전 2: 통과 ${good}, 실패 ${bad}, ${((Date.now() - t0) / 1000).toFixed(1)}초`);
if (real) await Promise.all(apps.map((p) => deleteUser(p.user).catch(() => console.log('시험 사용자 지우기 실패', p.name))));
await Promise.all(apps.map((p) => deleteApp(p.app)));
process.exit(bad ? 1 : 0);
