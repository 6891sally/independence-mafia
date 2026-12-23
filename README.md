# 독립운동가 마피아

초등학교 5학년 교실에서 각자 태블릿으로 하는 실시간 마피아 게임입니다. (버전 1, 버전 2)

| 파일 | 쓰는 곳 |
|---|---|
| `home.html` | 첫 화면. 짧은 주소로 들어가면 나옵니다. |
| `host.html` | 진행 화면. 교실 컴퓨터에서 열어 TV에 띄웁니다. |
| `play.html` | 학생 태블릿 |
| `secret.html` | 선생님 창. 진행 화면의 [더 보기]에서 [선생님 창 열기]를 눌러 같은 컴퓨터에 엽니다. |
| `wifi-test.html` | 와이파이 시험 |

- 밤 결과와 승패 계산: `js/engine.js` (시험: `npm test`)
- 보안 규칙: `tests/make-rules.mjs`를 고친 뒤 실행하면 `database.rules.json`이 만들어집니다. Firebase에 게시해야 적용됩니다.
- 학생 이름: 선생님 창에서 등록 (`js/names.js`). 선생님 브라우저와 그 방에만 저장되고, 이 저장소에는 들어가지 않습니다.
- 토의 때 막을 말: `js/filter.js`
- 가짜 학생 20명 시험: `tests/full-game.mjs` (버전 1), `tests/full-game-v2.mjs` (버전 2)
