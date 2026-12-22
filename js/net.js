// 브라우저에서 Firebase에 연결하는 파일입니다.
import { firebaseConfig, APP_NAME } from './firebase-config.js';
import { makeDb } from './db.js';
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';

export async function connect() {
  const [P, A, D] = await Promise.all(['app', 'auth', 'database'].map((n) => import(`${SDK}${n}.js`)));
  const q = new URLSearchParams(location.search);
  const emu = ['localhost', '127.0.0.1'].includes(location.hostname) && q.has('emu'); // 개발할 때만 쓰는 가짜 서버
  const app = P.initializeApp(emu ? { ...firebaseConfig, databaseURL: 'http://127.0.0.1:9100?ns=maeil-math-grader-default-rtdb' } : firebaseConfig, APP_NAME + (emu ? q.get('emu') : ''));
  const auth = A.getAuth(app), fdb = D.getDatabase(app);
  if (emu) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true }); }
  await auth.authStateReady();
  // 같은 태블릿은 새로고침해도 같은 사람으로 이어짐
  const user = auth.currentUser || (await A.signInAnonymously(auth)).user;
  const db = makeDb(D, fdb, user.uid);
  let hidden = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hidden = Date.now();
    else { if (hidden && Date.now() - hidden > 5000) db.refresh(); awake(); }
  });
  awake();
  return db;
}
// 게임하는 동안 화면이 저절로 꺼지지 않게 함 (안 되는 기기에서는 넘어감)
async function awake() { try { await navigator.wakeLock?.request('screen'); } catch {} }
