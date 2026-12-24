// database.rules.json을 만드는 파일입니다. 규칙을 고칠 때는 여기를 고치고 `node tests/make-rules.mjs`를 실행하세요.
import { writeFileSync } from 'node:fs';
const R = "root.child('mafia/rooms/' + $c)";
const at = (p) => `${R}.child(${p}).val()`;
const host = `${at("'meta/host'")} === auth.uid`;
const staff = `auth != null && (${host} || ${at("'admins/' + auth.uid")} === true)`;
const me = at("'uids/' + auth.uid");
const mine = `auth != null && ${me} === $n`;
const phase = at("'pub/phase'");
const game = `'g' + ${at("'pub/game'")}`;
const nowKey = `$r === ${game} + 'r' + ${at("'pub/round'")}`;
const playing = `${phase} !== 'lobby'`;
const alive = (x) => `${at(`'pub/alive/' + ${x}`)} === true`;
const mate = `${R}.child('secret/' + ${game} + '/' + ${me} + '/mates/' + $n).val() === true`; // 같은 역할끼리
const day = 86400000;
const no = { '.validate': false };
const swear = '/(씨발|시발놈|병신|개새끼|지랄|좆|ㅅㅂ|ㅂㅅ|ㅄ|fuck)/i';
// 선생님: 비밀번호(mafia/key)를 맞게 쓴 기기. 비밀번호를 아직 안 정했으면 누구나 방을 만들 수 있음(예전과 같음)
const teacher = "root.child('mafia/teachers/' + auth.uid).val() === root.child('mafia/key').val()";
const sure = `auth != null && root.child('mafia/key').exists() && ${teacher}`;
// 학생끼리 하기: 선생님이 열어 둔 시간(mafia/open)까지만 학생이 만든 방(meta/kid)이 움직임
const kidOpen = "newData.child('meta/kid').val() === true && root.child('mafia/open').val() > now";

// 고르기와 투표: 정해진 단계, 정해진 시간, 살아 있는 사람만
const choose = (p, self) => ({
  '.write': `${mine} && newData.exists() && ${p === 'night' ? `(${phase} === 'night' || ${phase} === 'aim')` : `${phase} === '${p}'`} && ${nowKey} && ${alive('$n')} && ${at("'pub/deadline'")} > now`,
  '.validate': `newData.isString() && newData.val().matches(/^n[0-9]+$/) && ${alive('newData.val()')} && (newData.val() !== $n${self ? ` || ${R}.child('secret/' + ${game} + '/' + $n + '/self').val() === true` : ''})${p === 'vote' ? ` && (!${R}.child('pub/cand').exists() || ${at("'pub/cand/' + newData.val()")} === true)` : ''}`
});
const ownNow = `${mine} && ${playing} && $r.beginsWith(${game} + 'r')`;

const rules = { rules: {
  '.read': false, '.write': false,
  wifiTest: { '.read': 'auth != null', $uid: { '.write': 'auth != null && auth.uid === $uid', $tab: {
    '.validate': "newData.hasChildren(['name', 'count', 'at'])",
    name: { '.validate': 'newData.isNumber() && newData.val() >= 10 && newData.val() <= 99' },
    count: { '.validate': 'newData.isNumber() && newData.val() >= 0 && newData.val() <= 9999' },
    at: { '.validate': 'newData.val() === now' }, $other: no } } },
  mafia: {
    key: { '.write': `auth != null && newData.exists() && (!data.exists() || ${teacher})`, '.validate': 'newData.isString() && newData.val().length >= 4 && newData.val().length <= 30' },
    teachers: { $u: { '.write': 'auth != null && auth.uid === $u && newData.exists()', '.validate': "newData.isString() && newData.val() === newData.parent().parent().child('key').val()" } },
    hasKey: { '.read': "auth != null && root.child('mafia/key').exists()" }, // 값은 없음. 읽히면 비밀번호가 정해져 있다는 뜻
    isTeacher: { '.read': sure }, // 값은 없음. 읽히면 선생님 기기라는 뜻
    open: { '.read': 'auth != null', '.write': sure, '.validate': 'newData.isNumber() && newData.val() <= now + 10800000' },
    index: { '.read': 'auth != null', $c: {
      '.write': `auth != null && (newData.exists() ? newData.parent().parent().child('rooms/' + $c + '/meta/host').val() === auth.uid : (data.val() < now - ${day} || ${host}))`,
      '.validate': 'newData.val() === now' } },
    rooms: { $c: {
      '.read': "auth != null && data.child('meta/host').val() === auth.uid",
      '.write': `auth != null && ((!data.exists() && newData.child('meta/host').val() === auth.uid && (${teacher} || (${kidOpen}))) || (data.child('meta/host').val() === auth.uid && (!newData.exists() || data.child('meta/kid').val() !== true || (${kidOpen}))) || (!newData.exists() && data.child('meta/createdAt').val() < now - ${day}))`,
      '.validate': "$c.matches(/^[0-9][0-9][0-9][0-9]$/) && newData.hasChildren(['meta', 'pub'])",
      meta: { host: { '.validate': 'newData.val() === auth.uid' }, createdAt: { '.validate': 'newData.val() === now || newData.val() === data.val()' }, kid: { '.validate': 'newData.val() === true' }, $other: no },
      pub: { '.read': 'auth != null' },
      seats: { '.read': 'auth != null', $n: {
        '.write': `auth != null && ((!data.exists() && newData.val() === auth.uid && ${at("'pub/open/' + $n")} === true && newData.parent().parent().child('uids/' + auth.uid).val() === $n) || (${phase} === 'lobby' && data.val() === auth.uid && !newData.exists()))` } },
      uids: { $u: {
        '.read': 'auth != null && auth.uid === $u',
        '.write': `auth != null && auth.uid === $u && (${phase} === 'lobby' || !data.exists()) && (!newData.exists() || newData.parent().parent().child('seats/' + newData.val()).val() === auth.uid) && (!data.exists() || data.val() === newData.val() || newData.parent().parent().child('seats/' + data.val()).val() !== auth.uid)`,
        '.validate': 'newData.isString() && newData.val().matches(/^n[0-9]+$/)' } },
      online: { '.read': staff, $n: { $id: { '.write': mine, '.validate': 'newData.val() === true && $id.length < 20' } } },
      ack: { '.read': staff, $n: { '.write': `${mine} && ${phase} === 'role'`, '.validate': 'newData.val() === true' } },
      secret: { '.read': staff, $g: { $n: { '.read': `${mine} && ${playing} && $g === ${game}` } } },
      picks: { '.read': staff, $r: { $n: {
        '.read': `auth != null && ${playing} && $r.beginsWith(${game} + 'r') && (${me} === $n || (${mate} && ${alive(me)}))`,
        ...choose('night', true) } } },
      votes: { '.read': staff, $r: { $n: { '.read': ownNow, ...choose('vote', false) } } },
      predict: { '.read': staff, $g: { $n: {
        '.read': `${mine} && ${playing} && $g === ${game}`,
        '.write': `${mine} && ${playing} && ${phase} !== 'end' && $g === ${game} && ${at("'pub/open/' + $n")} === true && ${at("'pub/alive/' + $n")} !== true`,
        '.validate': "newData.val() === 'kr' || newData.val() === 'jp'" } } },
      admins: { $u: { '.read': 'auth != null && auth.uid === $u' } },
      adminReq: { $u: { '.read': 'auth != null && auth.uid === $u', '.write': `auth != null && auth.uid === $u && ${R}.child('meta').exists()`,
        '.validate': 'newData.isNumber() && newData.val() >= 100 && newData.val() <= 999' } },
      cmd: { $id: { '.write': `${staff} && ${R}.child('meta').exists()`, '.validate': "newData.hasChildren(['type', 'n']) && newData.child('type').val() === 'revive'" } },
      gm: { '.read': staff },
      // 학생 이름: 방에 자리를 잡은 태블릿과 선생님만 읽음
      names: { '.read': `(${staff}) || (auth != null && ${R}.child('uids/' + auth.uid).exists())`, $n: {
        // 학생끼리 하는 방에서만, 대기실에서 자기 이름을 스스로 씀
        '.write': `auth != null && ${R}.child('meta/kid').val() === true && ${phase} === 'lobby' && (newData.exists() ? newData.parent().parent().child('uids/' + auth.uid).val() === $n : ${me} === $n)`,
        '.validate': `newData.isString() && newData.val().length > 0 && newData.val().length <= 8 && !newData.val().matches(${swear})` } },
      // 토의 글: 살아 있는 사람만, 토의 시간에만, 1.5초에 하나씩. 선생님은 지울 수만 있음
      chat: { '.read': staff, $r: { '.read': `auth != null && ${R}.child('uids/' + auth.uid).exists() && ${playing} && $r.beginsWith(${game} + 'r')`, $id: {
        '.write': `(${staff} && !newData.exists()) || (auth != null && !data.exists() && newData.child('n').val() === ${me} && ${phase} === 'talk' && ${nowKey} && ${alive(me)} && ${at("'pub/deadline'")} > now && newData.parent().parent().parent().child('chatAt/' + ${me}).val() === now && (!${R}.child('chatAt/' + ${me}).exists() || ${at("'chatAt/' + " + me)} < now - 1500))`,
        '.validate': "newData.hasChildren(['n', 't', 'at'])",
        n: { '.validate': 'newData.isString()' }, at: { '.validate': 'newData.val() === now' },
        t: { '.validate': 'newData.isString() && newData.val().length > 0 && newData.val().length <= 60 && !newData.val().matches(' + swear + ')' }, $other: no } } },
      chatAt: { $n: { '.write': `${mine} && ${playing}`, '.validate': 'newData.val() === now' } }
    } }
  }
} };
writeFileSync(new URL('../database.rules.json', import.meta.url), JSON.stringify(rules, null, 2) + '\n');
console.log('database.rules.json 만들기 끝');
