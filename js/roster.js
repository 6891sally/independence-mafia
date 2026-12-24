// 역할 명단과 지난 기록. 선생님 창(secret.js)과 학생 사회자의 [명단 보기](host.js)가 함께 씁니다.
import { num } from './engine.js';
import { NAMES, jo } from './names.js';
import { keys, no, list, isJp, talkList, esc } from './common.js';
const ORDER = ['친일파', '헌병', '의열단', '광혜원', '신민회', '서재필', '의사', '독립군', '윤봉길', '독립운동가'];

// D: { secret, picks, votes, log, aim, online, chat }  p: 방의 pub
export function tally(p, D) {
  const on = keys(D.secret).filter((k) => p.alive?.[k]), jp = on.filter((k) => isJp(D.secret[k].role)).length;
  return `<p class="panel">친일파 팀 <b>${jp}명</b>, 대한민국 팀 <b>${on.length - jp}명</b> 남음</p>`;
}
export function roster(p, D, byRole) {
  const now = p.phase === 'night' || p.phase === 'aim' ? D.picks : p.phase === 'vote' ? D.votes : null;
  const ks = keys(D.secret); if (byRole) ks.sort((a, b) => ORDER.indexOf(D.secret[a].role) - ORDER.indexOf(D.secret[b].role) || num(a) - num(b));
  const logs = Object.values(D.log || {}).sort((a, b) => b.round - a.round || (b.type === 'vote') - (a.type === 'vote') || (b.again || 0) - (a.again || 0));
  return `<div class="cols"><div class="people">${ks.map((k) => { const s = D.secret[k], a = p.alive?.[k], t = now?.[k]; return `<div class="${isJp(s.role) ? 'jp' : 'kr'}${a ? '' : ' gone'}"><span class="n">${num(k)}</span><p>${NAMES[k] ? `<em>${NAMES[k]}</em> ` : ''}<b>${s.role}</b> ${s.who || ''}${s.turned ? ' (친일파로 변함)' : ''}${s.life ? ` (목숨 ${s.life}개)` : ''}${s.role === '윤봉길' && D.aim ? ` (${jo(no(D.aim), '과')} 함께 탈락)` : ''}<small>${a ? (now ? (t ? `${jo(no(t), '을')} 골랐어요` : '아직 안 골랐어요') : '참여 중') : '탈락'}${D.online?.[k] ? '' : ' · 연결 끊김'}</small></p>${a || p.phase === 'role' ? '' : `<button data-back="${k}">되돌리기</button>`}</div>`; }).join('')}</div>
  <div class="side">${D.chat ? `<h2>토의 글</h2>${talkList(D.chat).reverse().map((m) => `<p class="panel talkrow"><span><b>${no(m.n)}</b> ${esc(m.t)}</span><button data-del="${esc(m.id)}">지우기</button></p>`).join('')}` : ''}
  <h2>지난 기록</h2>${logs.map((l) => `<p class="panel"><b>${l.round}일째 ${l.type === 'night' ? '밤' : l.again ? '재투표' : '투표'}</b><br>${l.type === 'night' ? `친일파가 고른 사람: ${list(keys(l.kills)) || '없음'}<br>살려 준 사람: ${list(keys(l.saved)) || '없음'}<br>` : l.tie ? `표가 같았어요${keys(l.tied).length ? ': ' + list(keys(l.tied)) : ''}<br>` : ''}탈락: ${list(keys(l.out)) || '없음'}${keys(l.held).length ? `<br>목숨이 줄었지만 버틴 사람: ${list(keys(l.held))}` : ''}${l.chained ? `<br>윤봉길과 함께 탈락: ${no(l.chained)}` : ''}${l.turned ? `<br>헌병 ${jo(no(l.turned), '이')} 친일파로 변함` : ''}${l.news ? `<br>신문: ${no(l.news.t)} ${l.news.role}` : ''}</p>`).join('') || '<p class="small">아직 기록이 없어요.</p>'}</div></div>`;
}
