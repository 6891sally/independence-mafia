// Firebase 설정값입니다. (이 값은 공개되어도 괜찮고, 비밀은 보안 규칙이 지킵니다.)
// 매일수학 자동 채점과 같은 프로젝트를 쓰지만, 데이터베이스와 보안 규칙은 서로 다릅니다.
export const firebaseConfig = {
  apiKey: "AIzaSyDasbOL4Rpty45TNbIA-oFiyY52pwbv5SY",
  authDomain: "maeil-math-grader.firebaseapp.com",
  databaseURL: "https://maeil-math-grader-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "maeil-math-grader",
  storageBucket: "maeil-math-grader.firebasestorage.app",
  messagingSenderId: "456399864820",
  appId: "1:456399864820:web:b80d37310134dc050dafa1"
};
// 로그인 정보를 채점 앱과 따로 저장하려고 붙인 이름입니다. 지우지 마세요.
export const APP_NAME = "mafia";
