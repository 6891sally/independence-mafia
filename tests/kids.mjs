// 학생끼리 하기 시험: 선생님이 열어 준 동안만 학생이 방을 만들고 진행할 수 있는지 확인합니다. 가짜 서버에서만 돌립니다.
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import * as D from 'firebase/database';
import { firebaseConfig } from '../js/firebase-config.js';
import { makeDb } from '../js/db.js';
import { createRoom, makeReferee, suggest, fullCounts, problem, DEFAULTS } from '../js/referee.js';
console.warn = () => {};
const URL9 = 'http://127.0.0.1:9100', NS = 'ns=maeil-math-grader-default-rtdb', apps = [];
let bad = 0, good = 0;
const check = (name, ok) => { ok ? good++ : bad++; console.log(ok ? '  통과' : '✕ 실패', name); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, name) => { const t = Date.now(); while (!f()) { if (Date.now() - t > 8000) { check(name + ' 시간 초과', false); return false; } await wait(20); } return true; };
const denied = (p) => p.then(() => false, (e) => /permission.denied/i.test(e.code + e.message));
const owner = (p, v) => fetch(`${URL9}/mafia/${p}.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(v) });
const reset = () => Promise.all(['key', 'teachers', 'open'].map((p) => owner(p, null)));
async function person(name) {
  const app = initializeApp({ ...firebaseConfig, databaseURL: `${URL9}?${NS}` }, name), auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  const { user } = await signInAnonymously(auth); apps.push(app); return makeDb(D, D.getDatabase(app), user.uid);
}
await reset();
const [T, T2, L, X, ...st] = await Promise.all(Array.from({ length: 11 }, (_, i) => person('k' + i)));
const KID = { ...DEFAULTS, auto: true }, PW = '9731';

console.log('\n[추천 역할 수]');
for (const ver of [1, 2]) check(`버전 ${ver}: 4명부터 30명까지 모두 시작할 수 있음`, Array.from({ length: 27 }, (_, i) => i + 4).every((n) => { const s = { ver, size: n, absent: {}, counts: suggest(ver, n) }; return !problem(s) && fullCounts(s).독립운동가 >= 0; }));
check('버전 1의 20명은 5·2·2', JSON.stringify(suggest(1, 20)) === JSON.stringify({ 친일파: 5, 의사: 2, 독립군: 2 }));

console.log('\n[비밀번호를 정하기 전]');
const r0 = await createRoom(X); check('예전처럼 방을 만들 수 있음', !!r0);
check('학생이 스스로 열 수 없음', await denied(X.set('open', Date.now() + 600000)));
check('정한 비밀번호가 없다고 나옴', await denied(X.get('hasKey')));
check('짧은 비밀번호는 안 됨', await denied(T.update('', { key: '123', [`teachers/${T.uid}`]: '123' })));

console.log('\n[선생님 확인]');
await T.update('', { key: PW, [`teachers/${T.uid}`]: PW });
check('선생님 기기로 확인됨', !(await denied(T.get('isTeacher'))) && !(await denied(X.get('hasKey'))) && await denied(X.get('isTeacher')));
check('비밀번호를 읽을 수 없음', (await denied(X.get('key'))) && (await denied(X.get('teachers'))) && (await denied(X.get(`teachers/${T.uid}`))) && (await denied(X.get(''))));
check('학생이 비밀번호를 바꾸거나 지울 수 없음', (await denied(X.set('key', 'hacked-1'))) && (await denied(X.set('key', null))) && (await denied(X.update('', { key: 'hacked-1', [`teachers/${X.uid}`]: 'hacked-1' }))));
check('틀린 비밀번호는 안 됨', await denied(X.set(`teachers/${X.uid}`, 'wrong-pass')));
check('다른 사람을 선생님으로 만들 수 없음', await denied(T.set(`teachers/${X.uid}`, PW)));
await T2.set(`teachers/${T2.uid}`, PW); check('다른 컴퓨터에서도 비밀번호로 선생님이 됨', !(await denied(T2.get('isTeacher'))));
check('선생님은 방을 만들 수 있음', !!(await createRoom(T)));
check('만들어 둔 방은 계속 진행할 수 있음', !(await denied(X.set(`rooms/${r0}/gm/set/talk`, 100))));

console.log('\n[닫혀 있을 때]');
check('학생은 선생님 방을 만들 수 없음', await denied(createRoom(L)));
check('학생끼리 방도 만들 수 없음', await denied(createRoom(L, KID, true)));
check('학생은 열 수 없음', await denied(L.set('open', Date.now() + 600000)));
check('세 시간 넘게는 못 엶', await denied(T.set('open', Date.now() + 4 * 3600000)));

console.log('\n[열려 있을 때]');
await T.set('open', Date.now() + 600000);
check('선생님 방은 여전히 못 만듦', await denied(createRoom(L)));
const code = await createRoom(L, KID, true), base = `rooms/${code}`; check('학생끼리 방을 만듦', !!code);
let room = null; L.on(base, (v) => { room = v; }); await until(() => room?.gm, '방 읽기');
const ref = makeReferee(L, code, () => room);
await Promise.all(st.map((d, i) => { d.k = 'n' + (i * 3 + 1); return d.update(base, { [`seats/${d.k}`]: d.uid, [`uids/${d.uid}`]: d.k }); }));
await until(() => Object.keys(room.seats || {}).length === st.length, '입장');
check('다른 학생은 진행할 수 없음', (await denied(st[0].set(`${base}/pub/phase`, 'end'))) && (await denied(X.get(`${base}/secret`))));
check('학생끼리 방 표시를 뗄 수 없음', (await denied(L.set(`${base}/meta/kid`, null))) && (await denied(L.set(`${base}/meta/kid`, false))));
const free = 'n2', join = (d, n, name) => d.update(base, { [`seats/${n}`]: d.uid, [`uids/${d.uid}`]: n, [`names/${n}`]: name });
await join(X, free, '민준'); check('이름을 쓰고 들어옴', await until(() => room.names?.[free] === '민준', '이름'));
check('남의 이름을 바꿀 수 없음', (await denied(X.set(`${base}/names/${st[0].k}`, '장난'))) && (await denied(X.set(`${base}/names`, null))));
check('욕설, 긴 이름, 빈 이름은 안 됨', (await denied(X.set(`${base}/names/${free}`, '병신'))) && (await denied(X.set(`${base}/names/${free}`, '아홉글자가넘는이름'))) && (await denied(X.set(`${base}/names/${free}`, ''))));
check('이미 찬 번호로 이름을 못 씀', await denied(join(T2, st[0].k, '가로채기')));
await X.update(base, { [`seats/${free}`]: null, [`uids/${X.uid}`]: null, [`names/${free}`]: null });
check('나가면 이름도 지워짐', await until(() => !room.names?.[free] && !room.seats[free], '나가기'));
await st[0].set(`${base}/names/${st[0].k}`, '서연'); await until(() => room.names?.[st[0].k], '이름');
const absent = {}; for (let i = 1; i <= 20; i++) if (!room.seats['n' + i]) absent['n' + i] = true;
await ref.setup({ absent, counts: suggest(1, st.length) }); await ref.next();
check('들어온 7명으로 시작함', room.pub.phase === 'role' && Object.keys(room.pub.alive).length === 7 && Object.keys(room.gm.players).length === 7);
await Promise.all(st.map(async (d) => { d.role = (await d.get(`${base}/secret/g1/${d.k}`)).role; }));
check('게임 중에는 이름을 바꿀 수 없음', await denied(st[0].set(`${base}/names/${st[0].k}`, '바꾸기')));
check('친일파는 1명', st.filter((d) => d.role === '친일파').length === 1);
check('참여 학생은 남의 역할을 못 봄', await denied(st[0].get(`${base}/secret/g1/${st[1].k}`)));
await ref.next(); const spy = st.find((d) => d.role === '친일파'), cit = st.find((d) => d.role === '독립운동가');
await spy.set(`${base}/picks/g1r1/${spy.k}`, cit.k); await until(() => room.picks?.g1r1?.[spy.k], '고르기');
check('사회자는 고른 번호를 봄', room.picks.g1r1[spy.k] === cit.k);
await ref.next(); check('밤 결과가 나옴', room.pub.phase === 'morning' && !!room.pub.last.out[cit.k]);

console.log('\n[선생님이 닫으면]');
await T.set('open', 0); await wait(100);
check('게임이 멈춤', await denied(ref.next()));
check('표시를 떼서 피할 수 없음', await denied(L.update(base, { 'meta/kid': null, 'pub/phase': 'talk' })));
await T.set('open', Date.now() + 600000); await wait(100);
await ref.next(); check('다시 열면 이어서 함', room.pub.phase === 'talk');
for (let i = 0; i < 3; i++) await ref.next();
await ref.stop(); await ref.again(); await ref.setup({ absent: {} });
check('다시 하면 모든 번호가 열림', room.pub.phase === 'lobby' && Object.keys(room.pub.open).length === 20 && room.pub.kid === true);
await T.set('open', 0); await wait(100); await ref.close(); check('닫힌 뒤에도 자기 방은 지울 수 있음', room === null);
await reset();
console.log(`\n학생끼리: 통과 ${good}, 실패 ${bad}`);
await Promise.all(apps.map((a) => deleteApp(a)));
process.exit(bad ? 1 : 0);
