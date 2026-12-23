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
    index: { '.read': 'auth != null', $c: {
      '.write': `auth != null && (newData.exists() ? newData.parent().parent().child('rooms/' + $c + '/meta/host').val() === auth.uid : (data.val() < now - ${day} || ${host}))`,
      '.validate': 'newData.val() === now' } },
    rooms: { $c: {
      '.read': "auth != null && data.child('meta/host').val() === auth.uid",
      '.write': `auth != null && ((!data.exists() && newData.child('meta/host').val() === auth.uid) || data.child('meta/host').val() === auth.uid || (!newData.exists() && data.child('meta/createdAt').val() < now - ${day}))`,
      '.validate': "$c.matches(/^[0-9][0-9][0-9][0-9]$/) && newData.hasChildren(['meta', 'pub'])",
      meta: { host: { '.validate': 'newData.val() === auth.uid' }, createdAt: { '.validate': 'newData.val() === now || newData.val() === data.val()' }, $other: no },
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
      names: { '.read': `(${staff}) || (auth != null && ${R}.child('uids/' + auth.uid).exists())`, $n: { '.validate': 'newData.isString() && newData.val().length <= 8' } },
      // 토의 글: 살아 있는 사람만, 토의 시간에만, 1.5초에 하나씩. 선생님은 지울 수만 있음
      chat: { '.read': staff, $r: { '.read': `auth != null && ${R}.child('uids/' + auth.uid).exists() && ${playing} && $r.beginsWith(${game} + 'r')`, $id: {
        '.write': `(${staff} && !newData.exists()) || (auth != null && !data.exists() && newData.child('n').val() === ${me} && ${phase} === 'talk' && ${nowKey} && ${alive(me)} && ${at("'pub/deadline'")} > now && newData.parent().parent().parent().child('chatAt/' + ${me}).val() === now && (!${R}.child('chatAt/' + ${me}).exists() || ${at("'chatAt/' + " + me)} < now - 1500))`,
        '.validate': "newData.hasChildren(['n', 't', 'at'])",
        n: { '.validate': 'newData.isString()' }, at: { '.validate': 'newData.val() === now' },
        t: { '.validate': 'newData.isString() && newData.val().length > 0 && newData.val().length <= 60 && !newData.val().matches(/(씨발|시발놈|병신|개새끼|지랄|좆|ㅅㅂ|ㅂㅅ|ㅄ|fuck)/i)' }, $other: no } } },
      chatAt: { $n: { '.write': `${mine} && ${playing}`, '.validate': 'newData.val() === now' } }
    } }
  }
} };
writeFileSync(new URL('../database.rules.json', import.meta.url), JSON.stringify(rules, null, 2) + '\n');
console.log('database.rules.json 만들기 끝');
