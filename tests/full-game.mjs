// 가짜 학생 20명이 한 판을 끝까지 하는 시험입니다. 훔쳐보기가 막히는지도 함께 확인합니다.
// 가짜 서버(에뮬레이터)로 돌리기: node tests/full-game.mjs   진짜 Firebase로 돌리기: node tests/full-game.mjs --real
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInAnonymously, connectAuthEmulator, deleteUser } from 'firebase/auth';
import * as D from 'firebase/database';
import { firebaseConfig } from '../js/firebase-config.js';
import { makeDb } from '../js/db.js';
import { createRoom, makeReferee, cleanup, DEFAULTS } from '../js/referee.js';
console.warn = () => {}; // 일부러 막히는 시험이 많아 경고는 숨김
const real = process.argv.includes('--real'), N = 20;
let bad = 0, good = 0;
const check = (name, ok, more = '') => { ok ? good++ : bad++; if (!ok || !name.startsWith('·')) console.log(ok ? '  통과' : '✕ 실패', name, ok ? '' : more); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, name, ms = 8000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) { check(name, false, '시간 초과'); return false; } await wait(20); } return true; };
const denied = (p) => p.then(() => false, (e) => /permission.denied/i.test(e.code + e.message));
const apps = [];
async function person(name) {
  const app = initializeApp(real ? firebaseConfig : { ...firebaseConfig, databaseURL: 'http://127.0.0.1:9100?ns=maeil-math-grader-default-rtdb' }, name);
  const auth = getAuth(app);
  if (!real) connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  const { user } = await signInAnonymously(auth), fdb = D.getDatabase(app);
  const me = { name, app, user, fdb, db: makeDb(D, fdb, user.uid) };
  apps.push(me); return me;
}
const t0 = Date.now();
const host = await person('host');
const st = await Promise.all(Array.from({ length: N }, (_, i) => person('s' + (i + 1))));
const [phone, extra, extraEye] = await Promise.all([person('phone'), person('extra'), person('eye')]);
const code = await createRoom(host.db, DEFAULTS), base = `rooms/${code}`;
let room = null; const watch = (d) => d.on(base, (v) => { room = v; });
let stopWatch = watch(host.db);
await until(() => room?.gm, '교사 화면이 방을 읽음');
let ref = makeReferee(host.db, code, () => room);

console.log('\n[입장]');
const join = (s, k, from) => s.db.update(base, { ...(from ? { [`seats/${from}`]: null } : {}), [`seats/${k}`]: s.db.uid, [`uids/${s.db.uid}`]: k });
const clash = await Promise.allSettled([join(st[0], 'n1'), join(extra, 'n1')]);
check('같은 번호로 두 명이 들어오지 못함', clash.filter((x) => x.status === 'fulfilled').length === 1);
if (clash[1].status === 'fulfilled') { st[0] = [extra, (extra.swap = st[0])][0]; }
const outsider = st.includes(extra) ? extra.swap : extra;
await Promise.all(st.slice(1).map((s, i) => join(s, 'n' + (i + 2))));
st.forEach((s, i) => { s.k = 'n' + (i + 1); });
check('20명 입장', await until(() => Object.keys(room.seats || {}).length === N, '20명 입장'));
check('한 사람이 번호 두 개를 차지할 수 없음', await denied(st[0].db.update(base, { 'seats/n21': st[0].db.uid })));
check('없는 번호로 들어올 수 없음', await denied(join(outsider, 'n21')));
await host.db.set(`${base}/names`, { n1: '민준', n2: '서연' });
check('들어온 학생은 이름을 봄', (await st[2].db.get(`${base}/names`))?.n1 === '민준');
check('방 밖 사람은 이름을 못 봄', await denied(extraEye.db.get(`${base}/names`)));
check('학생은 이름을 바꿀 수 없음', (await denied(st[0].db.set(`${base}/names/n1`, '장난'))) && (await denied(st[0].db.set(`${base}/names`, null))));
check('다른 사람을 내보낼 수 없음', await denied(st[0].db.update(base, { 'seats/n2': null })));
await ref.setup({ absent: { n20: true } }); await until(() => !room.seats.n20, '결석 처리');
check('결석 번호는 들어올 수 없음', await denied(join(st[19], 'n20')));
await ref.setup({ absent: {} }); await join(st[19], 'n20'); await until(() => room.seats.n20, '결석 취소');
check('시작 전에는 역할 칸을 읽을 수 없음', await denied(st[0].db.get(`${base}/secret/g1/n1`)));
await Promise.all(st.map((s) => s.db.presence(`${base}/online/${s.k}/t1`, true, null)));
await until(() => Object.keys(room.online || {}).length === N, '접속 표시');

console.log('\n[역할 확인]');
await ref.next();
await Promise.all(st.map(async (s) => { s.secret = await s.db.get(`${base}/secret/g1/${s.k}`); }));
const role = (r) => st.filter((s) => s.secret.role === r);
check('역할 인원 5·2·2·11', [5, 2, 2, 11].every((n, i) => role(['친일파', '의사', '독립군', '독립운동가'][i]).length === n));
check('친일파는 우리 편 4명을 앎', role('친일파').every((s) => Object.keys(s.secret.mates).length === 4 && Object.keys(s.secret.mates).every((k) => st.find((x) => x.k === k).secret.role === '친일파')));
check('의사와 독립군은 같은 역할끼리만 앎', ['의사', '독립군'].every((r) => role(r).length === 2 && role(r).every((s, i, a) => Object.keys(s.secret.mates).join() === a[1 - i].k)));
check('독립운동가는 아는 사람이 없음', role('독립운동가').every((s) => !s.secret.mates));

console.log('\n[훔쳐보기 막기]');
const spy = role('친일파')[0], cit = role('독립운동가')[0], peeks = ['', '/secret', '/secret/g1', `/secret/g1/${spy.k}`, `/secret/g1/${spy.k}/role`, '/gm', '/gm/players', '/picks', '/votes', '/picks/g1r1', '/online', '/uids', '/admins', '/meta'];
for (const p of peeks) check(`학생이 ${p || '방 전체'} 읽기 막힘`, await denied(cit.db.get(base + p)));
check('방 밖 사람도 역할 읽기 막힘', await denied(outsider.db.get(`${base}/secret/g1/n1`)));
check('전체 방 목록에서도 읽기 막힘', await denied(cit.db.get('rooms')));
for (const [p, v] of [['pub/phase', 'end'], ['pub/alive/' + cit.k, true], [`secret/g1/${cit.k}/spy`, true], [`secret/g1/${cit.k}/mates`, { [spy.k]: true }], ['gm/winner', 'kr'], [`admins/${cit.db.uid}`, true], ['meta/host', cit.db.uid], ['cmd/x', { type: 'revive', n: cit.k }]])
  check(`학생이 ${p.split('/').slice(0, 2).join('/').replace(cit.db.uid, '나')} 고치기 막힘`, await denied(cit.db.set(`${base}/${p}`, v)));
check('게임 중에 방을 지울 수 없음', await denied(cit.db.update('', { [base]: null })));
check('공개된 칸에 역할이 없음', !JSON.stringify(await cit.db.get(base + '/pub')).match(/친일파|의사|독립군/));

console.log('\n[선생님 휴대폰]');
await phone.db.set(`${base}/adminReq/${phone.db.uid}`, 123);
check('허락 전에는 막힘', await denied(phone.db.get(`${base}/secret`)));
await until(() => room.adminReq, '휴대폰 요청'); await ref.allowPhone(phone.db.uid);
check('허락하면 전체 역할이 보임', Object.keys((await phone.db.get(`${base}/secret/g1`)) || {}).length === N);

console.log('\n[게임]');
const alive = () => st.filter((s) => room.pub.alive?.[s.k]), pick = (a) => a[Math.floor(Math.random() * a.length)];
const phaseIs = (p) => until(() => room.pub.phase === p, `${p} 단계`);
let rounds = 0, didOnce = false;
while (rounds < 25) {
  rounds++;
  await ref.next(); await phaseIs('night');
  const r = `g1r${room.pub.round}`, on = alive(), others = (s) => on.filter((x) => x !== s);
  if (!didOnce) {
    const [a, b] = role('친일파'), doc = role('의사')[0];
    let seen = null; const off = b.db.on(`${base}/picks/${r}/${a.k}`, (v) => { seen = v; });
    await a.db.set(`${base}/picks/${r}/${a.k}`, cit.k);
    check('친일파는 우리 편이 고른 사람을 바로 봄', await until(() => seen === cit.k, '우리 편 선택'));
    off();
    check('다른 학생은 친일파의 선택을 못 봄', await denied(cit.db.get(`${base}/picks/${r}/${a.k}`)));
    check('친일파도 의사의 선택은 못 봄', await denied(a.db.get(`${base}/picks/${r}/${doc.k}`)));
    check('남의 칸에 대신 고를 수 없음', await denied(cit.db.set(`${base}/picks/${r}/${a.k}`, 'n1')));
    check('자기 자신은 고를 수 없음', await denied(cit.db.set(`${base}/picks/${r}/${cit.k}`, cit.k)));
    check('의사는 자신을 고를 수 있음', !(await denied(doc.db.set(`${base}/picks/${r}/${doc.k}`, doc.k))));
    check('밤에는 투표할 수 없음', await denied(cit.db.set(`${base}/votes/${r}/${cit.k}`, 'n1')));
    check('지난·다음 밤에 고를 수 없음', await denied(cit.db.set(`${base}/picks/g1r2/${cit.k}`, 'n1')));
    await ref.pause(); await until(() => room.pub.paused, '멈춤');
    check('멈춘 동안에는 고를 수 없음', await denied(cit.db.set(`${base}/picks/${r}/${cit.k}`, a.k)));
    const left = room.pub.left; await ref.addTime(); await until(() => room.pub.left > left, '시간 더하기');
    await ref.pause(); await until(() => !room.pub.paused, '다시 시작');
    check('10초 더하기', Math.abs(room.pub.deadline - host.db.now() - left - 10000) < 1500);
  }
  const sent = Object.fromEntries(on.map((s) => [s.k, pick(s.secret.spy ? others(s).filter((x) => !x.secret.spy) : others(s)).k]));
  await Promise.all(on.map((s) => s.db.set(`${base}/picks/${r}/${s.k}`, sent[s.k])));
  await until(() => on.every((s) => room.picks?.[r]?.[s.k] === sent[s.k]), '밤 선택 모임'); // 바꾸기 전 번호가 아니라 마지막에 보낸 번호인지 봄
  const chosen = room.picks[r];
  if (rounds === 1) {
    const see = (x, y) => x.db.get(`${base}/picks/${r}/${y.k}`);
    for (const name of ['친일파', '의사', '독립군']) {
      const [x, y] = role(name), other = st.filter((z) => z.secret.role !== name);
      check(`${name}끼리 고른 번호가 보임`, (await see(x, y)) === chosen[y.k] && (await see(y, x)) === chosen[x.k]);
      check(`다른 역할은 ${name}가 고른 번호를 못 봄`, (await Promise.all(other.map((z) => denied(see(z, x))))).every(Boolean));
      const again = others(x).find((z) => z.k !== chosen[x.k] && z.secret.role !== name);
      await x.db.set(`${base}/picks/${r}/${x.k}`, again.k);
      check(`${name}가 번호를 바꾸면 바뀐 번호가 보임`, (await see(y, x)) === again.k);
      await x.db.set(`${base}/picks/${r}/${x.k}`, chosen[x.k]);
    }
    const [c1, c2] = role('독립운동가'); check('독립운동가끼리는 고른 번호를 못 봄', await denied(see(c1, c2)));
  }
  await ref.next(); await phaseIs('morning');
  const out = Object.keys(room.pub.last.out || {}), spies = on.filter((s) => s.secret.spy), safe = on.filter((s) => s.secret.role === '의사').map((s) => chosen[s.k]);
  check('·밤 탈락 인원과 대상', out.length <= (spies.length >= 4 ? 2 : 1) && out.every((k) => spies.some((s) => chosen[s.k] === k) && !safe.includes(k)), JSON.stringify(out));
  for (const s of on.filter((x) => x.secret.role === '독립군')) {
    const log = await s.db.get(`${base}/secret/g1/${s.k}/log/r${room.pub.round}`);
    check('·독립군 확인 결과', log.t === chosen[s.k] && log.spy === st.find((x) => x.k === log.t).secret.spy);
  }
  if (out.length && !didOnce) {
    const d = st.find((s) => s.k === out[0]);
    check('탈락한 학생은 이길 팀을 예측할 수 있음', !(await denied(d.db.set(`${base}/predict/g1/${d.k}`, 'kr'))));
    check('살아 있는 학생은 예측할 수 없음', await denied(alive()[0].db.set(`${base}/predict/g1/${alive()[0].k}`, 'kr')));
    check('탈락한 학생도 남의 역할은 못 봄', await denied(d.db.get(`${base}/secret/g1/${alive()[0].k}`)));
    await ref.revive(d.k); check('탈락 되돌리기', await until(() => room.pub.alive[d.k], '되돌리기'));
  }
  if (!didOnce) {
    // 새로고침: 교사 화면이 처음부터 다시 읽어도 이어짐, 학생 연결이 끊겼다 돌아옴
    stopWatch(); room = null; stopWatch = watch(host.db); await until(() => room?.gm, '교사 다시 읽기');
    ref = makeReferee(host.db, code, () => room);
    check('교사 화면을 새로 열어도 같은 단계', room.pub.phase === 'morning');
    D.goOffline(st[4].fdb); check('끊긴 학생 표시', await until(() => !room.online?.[st[4].k], '끊김'));
    D.goOnline(st[4].fdb); check('다시 연결됨', await until(() => room.online?.[st[4].k], '재연결'));
    check('다시 연결돼도 같은 역할', (await st[4].db.get(`${base}/secret/g1/${st[4].k}`)).role === st[4].secret.role);
    check('게임 중에 빈자리가 아니면 못 들어옴', await denied(join(outsider, 'n6')));
    await ref.release('n6'); await until(() => !room.seats.n6, '자리 비우기');
    check('앉은 학생이 게임 중에 번호를 바꿀 수 없음', await denied(join(st[6], 'n6', 'n7')));
    await join(outsider, 'n6');
    check('다른 태블릿으로 들어와도 같은 역할', (await outsider.db.get(`${base}/secret/g1/n6`)).role === st[5].secret.role);
    check('예전 태블릿은 더 못 읽음', await denied(st[5].db.get(`${base}/secret/g1/n6`)));
    outsider.k = 'n6'; outsider.secret = st[5].secret; st[5] = outsider;
  }
  didOnce = true;
  await ref.next(); if (room.pub.phase === 'end') break;
  await phaseIs('talk');
  if (rounds === 1) {
    const s = alive()[0], u = alive()[1], dead = st.find((x) => !room.pub.alive[x.k]);
    const say = (p, t, more = {}, id = 'm' + Math.random().toString(36).slice(2)) => p.db.update(base, { [`chat/${r}/${id}`]: { n: p.k, t, at: p.db.TS, ...more }, [`chatAt/${p.k}`]: p.db.TS });
    check('토의 글을 보낼 수 있음', !(await denied(say(s, '7번이 친일파 같아요', {}, 'first'))));
    check('다른 학생이 토의 글을 봄', (await u.db.get(`${base}/chat/${r}/first`))?.t === '7번이 친일파 같아요');
    check('연달아 빠르게 보낼 수 없음', await denied(say(s, '도배')));
    check('다른 번호인 척 쓸 수 없음', await denied(say(u, '안녕', { n: s.k })));
    check('욕설은 보안 규칙도 막음', await denied(say(u, '이 병신아')));
    check('60글자가 넘으면 막음', await denied(say(u, '가'.repeat(61))));
    check('남의 글을 지울 수 없음', await denied(u.db.set(`${base}/chat/${r}/first`, null)));
    if (dead) check('탈락한 학생은 쓸 수 없음', await denied(say(dead, '나는 의사였어요')));
    check('방 밖 사람은 토의를 볼 수 없음', await denied(extraEye.db.get(`${base}/chat/${r}`)));
    await phone.db.set(`${base}/chat/${r}/first`, null); check('선생님은 글을 지울 수 있음', await until(() => !room.chat?.[r]?.first, '글 지우기'));
  }
  await ref.next(); await phaseIs('vote');
  if (rounds === 1) check('투표 시간에는 글을 쓸 수 없음', await denied(alive()[2].db.update(base, { [`chat/${r}/late`]: { n: alive()[2].k, t: '늦은 글', at: alive()[2].db.TS }, [`chatAt/${alive()[2].k}`]: alive()[2].db.TS })));
  const v = alive(), dead = st.find((s) => !room.pub.alive[s.k]);
  if (dead) check('·탈락한 학생은 투표할 수 없음', await denied(dead.db.set(`${base}/votes/${r}/${dead.k}`, v[0].k)));
  // 대한민국 팀이 조금 더 잘 맞히게 해서 판이 끝까지 가게 함
  const target = pick(v);
  await Promise.all(v.map((s) => { const t = Math.random() < .5 && target !== s ? target : pick(v.filter((x) => x !== s)); return s.db.set(`${base}/votes/${r}/${s.k}`, t.k); }));
  if (rounds === 1) check('다른 사람의 투표를 볼 수 없음', await denied(v[0].db.get(`${base}/votes/${r}/${v[1].k}`)));
  await until(() => Object.keys(room.votes?.[r] || {}).length === v.length, '투표 모임');
  await ref.next(); await phaseIs('result');
  check('·투표 탈락은 많아야 1명', Object.keys(room.pub.last.out || {}).length <= 1 && room.pub.last.voted === v.length);
  if (room.gm.winner) { await ref.next(); break; }
}
await phaseIs('end');
const live = alive(), j = live.filter((s) => s.secret.spy).length;
console.log(`  ${rounds}일째에 끝남, 남은 친일파 ${j}명, 나머지 ${live.length - j}명, 이긴 팀: ${room.pub.winner}`);
check('이긴 팀이 맞음', room.pub.winner === (j === 0 ? 'kr' : j >= live.length - j ? 'jp' : '?'));
check('끝나면 모두의 역할이 공개됨', Object.keys((await cit.db.get(`${base}/pub/reveal`)) || {}).length === N);
check('끝난 뒤에는 예측을 바꿀 수 없음', await denied((st.find((s) => !room.pub.alive[s.k])).db.set(`${base}/predict/g1/${st.find((s) => !room.pub.alive[s.k]).k}`, 'jp')));

console.log('\n[다시 하기]');
// 지난 판에 켜 둔 창으로 다음 판의 역할을 훔쳐볼 수 있는지
let leak = null; const a = st[0], b = st[1];
a.db.on(`${base}/secret/g1/n1`, (v) => { if (room.pub.game === 2) leak = v || leak; });
await ref.again(); await until(() => room.pub.phase === 'lobby', '대기실');
await b.db.update(base, { 'seats/n2': null, [`uids/${b.db.uid}`]: null }); await join(a, 'n2', 'n1'); await join(b, 'n1');
check('대기실에서 번호를 바꿀 수 있음', await until(() => room.seats.n1 === b.db.uid && room.seats.n2 === a.db.uid, '번호 바꾸기'));
await ref.next(); await until(() => room.pub.game === 2, '두 번째 판'); await wait(300);
check('지난 판의 창으로 새 역할을 볼 수 없음', !leak && (await denied(a.db.get(`${base}/secret/g2/n1`))));
check('두 번째 판의 내 역할은 보임', !!(await a.db.get(`${base}/secret/g2/n2`))?.role);
check('다시 해도 이름이 남아 있음', room.names?.n2 === '서연');

console.log('\n[방 지우기]');
if (!real) {
  // 관리자 권한으로 만든 지 하루 넘은 방을 만들어 둠
  const old = Date.now() - 86400000 - 60000, put = (p, v) => fetch(`http://127.0.0.1:9100/mafia/${p}.json?ns=maeil-math-grader-default-rtdb`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(v) });
  await put('rooms/0001', { meta: { host: 'someone', createdAt: old }, pub: { phase: 'end' } }); await put('index/0001', old);
  await cleanup(cit.db); const idx = await cit.db.get('index');
  check('하루 지난 방은 지워지고 오늘 방은 남음', !idx['0001'] && !!idx[code]);
}
await ref.close(); check('방 닫기', await until(() => room === null, '방 닫기'));
check('닫은 뒤 남은 자료 없음', (await cit.db.get('index'))?.[code] == null);
console.log(`\n통과 ${good}, 실패 ${bad}, ${((Date.now() - t0) / 1000).toFixed(1)}초`);
if (real) await Promise.all(apps.map((p) => deleteUser(p.user).catch(() => console.log('시험 사용자 지우기 실패', p.name))));
await Promise.all(apps.map((p) => deleteApp(p.app)));
process.exit(bad ? 1 : 0);
