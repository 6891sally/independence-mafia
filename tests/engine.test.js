import test from 'node:test';
import assert from 'node:assert/strict';
import { deal, resolveNight, resolveVote, tally, winner, chooseKills, killLimit, checkCounts, key } from '../js/engine.js';
import { A, B } from '../js/roles.js';

// team('친일파 의사 독립군') → n1 친일파, n2 의사, n3 독립군
const team = (s, ver = 1) => {
  const players = {}, alive = {};
  s.split(' ').forEach((role, i) => { players[key(i + 1)] = { role, life: ver === 2 && role === '독립군' ? 2 : 1 }; alive[key(i + 1)] = true; });
  return { ver, round: 1, players, alive };
};
const P = '독립운동가';
const first = () => 0;

test('기본 인원은 두 버전 모두 20명이고 역할이 인원대로 나뉜다', () => {
  for (const [ver, R] of [[1, A], [2, B]]) {
    const counts = Object.fromEntries(Object.keys(R).map((r) => [r, R[r].d]));
    assert.equal(Object.values(counts).reduce((a, b) => a + b), 20);
    const keys = Array.from({ length: 20 }, (_, i) => key(i + 1)), d = deal(keys, counts, R, ver);
    for (const r in counts) assert.equal(Object.values(d).filter((x) => x.role === r).length, counts[r]);
    const who = Object.values(d).map((x) => x.who).filter(Boolean);
    assert.equal(new Set(who.filter((w) => w !== '알렌')).size, who.filter((w) => w !== '알렌').length);
    assert.equal(checkCounts(ver, counts, 20), '');
  }
});
test('역할 수가 학생 수와 다르면 나누지 않는다', () => assert.throws(() => deal(['n1'], { 친일파: 2 }, A, 1)));

test('친일파가 고른 사람이 탈락한다', () => {
  const r = resolveNight({ ...team(`친일파 의사 ${P} ${P} ${P}`), picks: { n1: 'n3' } });
  assert.deepEqual(r.out, ['n3']); assert.equal(r.alive.n3, undefined);
});
test('지킴 성공: 의사가 지키면 살아남는다', () => {
  const r = resolveNight({ ...team(`친일파 의사 ${P} ${P} ${P}`), picks: { n1: 'n3', n2: 'n3' } });
  assert.deepEqual(r.out, []); assert.deepEqual(r.saved, ['n3']); assert.equal(r.alive.n3, true);
});
test('의사는 자신도 지킬 수 있다', () => {
  assert.deepEqual(resolveNight({ ...team(`친일파 의사 ${P} ${P}`), picks: { n1: 'n2', n2: 'n2' } }).out, []);
});
test('능력은 동시에: 그날 탈락한 의사의 지킴도, 독립군의 확인도 적용된다', () => {
  const s = team(`친일파 친일파 친일파 친일파 의사 독립군 ${P} ${P} ${P} ${P}`);
  const r = resolveNight({ ...s, picks: { n1: 'n5', n2: 'n5', n3: 'n7', n4: 'n7', n5: 'n7', n6: 'n1' } });
  assert.deepEqual(r.out, ['n5']); assert.deepEqual(r.saved, ['n7']);
  const q = resolveNight({ ...s, picks: { n1: 'n6', n6: 'n1' } });
  assert.deepEqual(q.out, ['n6']); assert.deepEqual(q.results.n6, { t: 'n1', spy: true });
});
test('버전 1 독립군은 친일파인지 아닌지 안다', () => {
  const r = resolveNight({ ...team(`친일파 독립군 독립군 ${P} ${P}`), picks: { n2: 'n1', n3: 'n4' } });
  assert.deepEqual(r.results, { n2: { t: 'n1', spy: true }, n3: { t: 'n4', spy: false } });
});
test('능력 없는 학생의 선택은 결과에 영향이 없다', () => {
  const r = resolveNight({ ...team(`친일파 ${P} ${P} ${P}`), picks: { n2: 'n1', n3: 'n1', n4: 'n1' } });
  assert.deepEqual(r.out, []); assert.deepEqual(r.results, {});
});
test('아무도 안 고르면 아무 일도 없다', () => assert.deepEqual(resolveNight(team(`친일파 의사 ${P} ${P}`)).out, []));

test('자동 인원: 친일파 4명 이상이면 2명, 3명 이하면 1명', () => {
  const s = team(`친일파 친일파 친일파 친일파 ${P} ${P} ${P} ${P} ${P}`);
  assert.equal(killLimit(s.players, s.alive, 'auto'), 2);
  delete s.alive.n1;
  assert.equal(killLimit(s.players, s.alive, 'auto'), 1);
  assert.equal(killLimit(s.players, s.alive, 2), 2);
});
test('표가 많은 순서로 정하고, 같으면 그중 무작위', () => {
  const s = team(`친일파 친일파 친일파 친일파 친일파 ${P} ${P} ${P} ${P} ${P} ${P}`);
  assert.deepEqual(chooseKills(s.players, s.alive, { n1: 'n6', n2: 'n6', n3: 'n7', n4: 'n7', n5: 'n8' }, 2).sort(), ['n6', 'n7']);
  const seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(chooseKills(s.players, s.alive, { n1: 'n6', n2: 'n7', n3: 'n8' }, 1)[0]);
  assert.deepEqual([...seen].sort(), ['n6', 'n7', 'n8']);
});
test('모두 같은 사람을 고르면 2명을 고르는 밤에도 1명만', () => {
  const s = team(`친일파 친일파 친일파 친일파 ${P} ${P} ${P} ${P} ${P}`);
  assert.deepEqual(resolveNight({ ...s, picks: { n1: 'n5', n2: 'n5', n3: 'n5', n4: 'n5' } }).out, ['n5']);
});
test('친일파끼리나 탈락한 사람은 대상이 되지 않고, 탈락한 친일파의 선택은 세지 않는다', () => {
  const s = team(`친일파 친일파 ${P} ${P} ${P}`); delete s.alive.n5;
  assert.deepEqual(resolveNight({ ...s, picks: { n1: 'n2', n2: 'n5' } }).out, []);
  delete s.alive.n1;
  assert.deepEqual(resolveNight({ ...s, picks: { n1: 'n3' } }).out, []);
});

test('투표: 가장 많은 표를 받은 사람이 탈락', () => {
  const r = resolveVote({ ...team(`친일파 의사 ${P} ${P}`), votes: { n2: 'n1', n3: 'n1', n1: 'n2' } });
  assert.deepEqual(r.out, ['n1']); assert.equal(r.voted, 3);
});
test('동점 투표: 아무도 탈락하지 않는다', () => {
  const r = resolveVote({ ...team(`친일파 의사 ${P} ${P}`), votes: { n1: 'n2', n2: 'n1' } });
  assert.deepEqual(r.out, []); assert.equal(r.tie, true); assert.deepEqual(r.tied, ['n1', 'n2']);
});
test('모두 기권하면 아무도 탈락하지 않고, 탈락한 사람의 표는 세지 않는다', () => {
  const s = team(`친일파 ${P} ${P}`);
  assert.deepEqual(tally(s.alive, {}), { top: null, tie: false, tied: [], voted: 0 });
  delete s.alive.n3;
  assert.equal(tally(s.alive, { n3: 'n1' }).top, null);
});

test('버전 1 승패', () => {
  const s = team(`친일파 친일파 ${P} ${P} ${P}`), w = (dead) => { const a = { ...s.alive }; dead.forEach((k) => delete a[k]); return winner(1, s.players, a); };
  assert.equal(w([]), null); assert.equal(w(['n1', 'n2']), 'kr'); assert.equal(w(['n3']), 'jp'); assert.equal(w(['n3', 'n4', 'n5']), 'jp');
});
test('동시 승리 조건: 모두 탈락하면 대한민국 팀', () => {
  assert.equal(winner(1, team(`친일파 ${P}`).players, {}), 'kr');
  assert.equal(winner(2, team(`친일파 ${P}`, 2).players, { n2: true }, 'power'), 'kr');
});

test('버전 2 독립군은 목숨이 2개: 밤에 한 번, 투표에 한 번이면 탈락', () => {
  const s = team(`친일파 독립군 ${P} ${P}`, 2);
  const n = resolveNight({ ...s, picks: { n1: 'n2' } });
  assert.deepEqual([n.out, n.held, n.players.n2.life], [[], ['n2'], 1]);
  assert.deepEqual(resolveVote({ ...s, players: n.players, alive: n.alive, votes: { n1: 'n2' } }).out, ['n2']);
});
test('버전 2 독립군을 지키면 목숨이 줄지 않는다', () => {
  assert.equal(resolveNight({ ...team(`친일파 독립군 광혜원 ${P}`, 2), picks: { n1: 'n2', n3: 'n2' } }).players.n2.life, 2);
});
test('여러 명이 골라도 하룻밤에 목숨은 1개만 줄어든다', () => {
  const r = resolveNight({ ...team(`친일파 친일파 독립군 ${P} ${P} ${P}`, 2), picks: { n1: 'n3', n2: 'n3' }, killMode: 2 });
  assert.equal(r.players.n3.life, 1);
});
test('의열단은 친일파만 탈락시키고, 변하기 전 헌병에게는 통하지 않는다', () => {
  const s = team(`친일파 친일파 헌병 의열단 ${P} ${P} ${P}`, 2);
  assert.deepEqual(resolveNight({ ...s, picks: { n4: 'n1' } }).out, ['n1']);
  assert.deepEqual(resolveNight({ ...s, picks: { n4: 'n5' } }).out, []);
  assert.deepEqual(resolveNight({ ...s, picks: { n4: 'n3' } }).out, []);
});
test('윤봉길 연쇄 탈락: 지킬 수 없고, 목숨 2개인 독립군도 탈락한다', () => {
  const s = team(`친일파 윤봉길 독립군 광혜원 ${P} ${P}`, 2);
  const r = resolveNight({ ...s, picks: { n1: 'n2', n4: 'n3' }, aim: 'n3' });
  assert.deepEqual([r.out, r.chained], [['n2', 'n3'], 'n3']);
  assert.deepEqual(resolveVote({ ...s, votes: { n1: 'n2' }, aim: 'n1' }).out, ['n1', 'n2']);
});
test('윤봉길이 살았거나 정한 사람이 이미 탈락했으면 연쇄 탈락이 없다', () => {
  const s = team(`친일파 윤봉길 광혜원 ${P} ${P}`, 2);
  assert.deepEqual(resolveNight({ ...s, picks: { n1: 'n2', n3: 'n2' }, aim: 'n1' }).out, []);
  delete s.alive.n4;
  assert.deepEqual(resolveNight({ ...s, picks: { n1: 'n2' }, aim: 'n4' }).out, ['n2']);
});
test('헌병 변신: 친일파가 모두 탈락하면 변하고, 다음 밤부터 고르며 의열단이 통한다', () => {
  const s = team(`친일파 헌병 의열단 ${P} ${P} ${P}`, 2);
  const v = resolveVote({ ...s, votes: { n3: 'n1' } });
  assert.equal(v.turned, 'n2'); assert.equal(winner(2, v.players, v.alive), null);
  const n = resolveNight({ ...s, players: v.players, alive: v.alive, picks: { n2: 'n4', n3: 'n2' } });
  assert.deepEqual(n.out, ['n2', 'n4']); assert.equal(winner(2, n.players, n.alive), 'kr');
});
test('윤봉길이 마지막 친일파와 함께 탈락해도 헌병이 변한다', () => {
  const r = resolveVote({ ...team(`친일파 헌병 윤봉길 ${P} ${P}`, 2), votes: { n1: 'n3' }, aim: 'n1' });
  assert.deepEqual([r.out, r.turned], [['n1', 'n3'], 'n2']);
});
test('신민회와 서재필: 헌병은 변한 뒤에도 독립운동가로 나오고, 신문은 둘째 날부터', () => {
  const s = team(`친일파 헌병 신민회 서재필 ${P} ${P}`, 2), picks = { n3: 'n2', n4: 'n1' };
  const a = resolveNight({ ...s, picks });
  assert.equal(a.results.n3.role, '독립운동가'); assert.equal(a.news, null);
  s.players.n2.turned = true;
  const b = resolveNight({ ...s, round: 2, picks });
  assert.equal(b.results.n3.role, '독립운동가'); assert.deepEqual(b.news, { t: 'n1', role: '친일파' });
});
test('버전 2 승패 두 가지', () => {
  const s = team(`친일파 헌병 의열단 ${P} ${P}`, 2);
  assert.equal(winner(2, s.players, s.alive), null);
  const a = { ...s.alive }; delete a.n3;
  assert.equal(winner(2, s.players, a, 'count'), 'jp'); assert.equal(winner(2, s.players, a, 'power'), 'jp');
  assert.equal(winner(2, s.players, { n2: true, n3: true }, 'power'), null);
});
test('받은 값은 바꾸지 않는다', () => {
  const s = team(`친일파 독립군 ${P} ${P}`, 2), before = JSON.stringify(s);
  resolveNight({ ...s, picks: { n1: 'n3' } }); resolveVote({ ...s, votes: { n1: 'n3' } });
  assert.equal(JSON.stringify(s), before);
});
test('인원 설정 안내', () => {
  assert.match(checkCounts(1, { 친일파: 10, 독립운동가: 10 }, 20), /적어야/);
  assert.match(checkCounts(1, { 친일파: 0, 독립운동가: 10 }, 10), /한 명은/);
  assert.match(checkCounts(1, { 친일파: 5, 독립운동가: -1 }, 4), /많아요/);
});
