// Firebase 함수들을 짧은 이름으로 묶은 파일입니다. 화면(net.js)과 시험(tests/)이 함께 씁니다.
export function makeDb(D, fdb, uid) {
  let offset = 0;
  const r = (p) => D.ref(fdb, 'mafia/' + p);
  D.onValue(D.ref(fdb, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
  return {
    uid,
    TS: D.serverTimestamp(),
    now: () => Date.now() + offset,
    get: async (p) => (await D.get(r(p))).val(),
    set: (p, v) => D.set(r(p), v),
    update: (p, o) => D.update(r(p), o),
    // 권한이 없으면 onDenied를 부르고 조용히 끝남
    on: (p, cb, onDenied) => D.onValue(r(p), (s) => cb(s.val()), () => onDenied?.()),
    onConnection: (cb) => D.onValue(D.ref(fdb, '.info/connected'), (s) => cb(s.val() === true)),
    // 연결되어 있는 동안만 on 값, 끊기면 서버가 off 값으로 바꿈
    presence(p, on, off) {
      return D.onValue(D.ref(fdb, '.info/connected'), (s) => {
        if (s.val() !== true) return;
        D.onDisconnect(r(p)).set(off).then(() => D.set(r(p), on)).catch(() => {});
      });
    },
    // 화면이 오래 꺼졌다 켜지면 연결을 새로 맺음
    refresh() { D.goOffline(fdb); D.goOnline(fdb); }
  };
}
