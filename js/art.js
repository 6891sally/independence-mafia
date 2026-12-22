// 직접 그린 그림들입니다. 게임 중 학생 화면에는 모든 역할에 똑같은 그림만 씁니다.
const INK = '#2b1d1a', SKIN = '#ffe9dc';
const hairs = {
  short: '<path d="M55 84C46 34 78 26 102 27c32 0 52 20 43 57-4-14-10-22-18-26-20 6-44 6-58 0-7 6-11 14-14 26Z"/>',
  braid: '<path d="M54 92C44 40 74 26 100 26s56 14 46 66c-4-22-20-38-46-42-26 4-42 20-46 42Z"/><path d="M100 27v22" stroke="#fff" stroke-width="2"/><g><circle cx="150" cy="116" r="10"/><circle cx="158" cy="131" r="10"/><circle cx="162" cy="147" r="9"/></g><path d="M155 156l16-3 2 14-9-4-7 7Z" fill="#c8372d"/>',
  cap: '<path d="M55 82c0-10 2-18 5-22h80c3 4 5 12 5 22-6-8-10-10-14-12H69c-5 2-9 5-14 12Z"/><path d="M50 60c-4-30 24-40 50-40s54 10 50 40c-30-10-70-10-100 0Z" fill="#8a7a4f"/><path d="M52 60c28-11 68-11 96 0l6 9c-34-10-74-10-108 0Z" fill="#6b5d38"/><circle cx="100" cy="38" r="7" fill="#ffcb45"/>',
  hat: '<path d="M56 84c-1-10 1-18 4-24h80c3 6 5 14 4 24-5-9-9-12-14-14H70c-5 2-9 5-14 14Z"/><path d="M64 58V8c20-6 52-6 72 0v50Z" fill="#23232b"/><path d="M64 44c22 6 50 6 72 0v12c-22 6-50 6-72 0Z" fill="#8f2a22"/><path d="M40 58c34 12 86 12 120 0 0 10-26 16-60 16S40 68 40 58Z" fill="#23232b"/>',
  slick: '<path d="M55 82C46 38 72 28 98 28c34 0 54 18 47 54-6-18-24-30-62-32-14 6-24 16-28 32Z"/>'
};
const clothes = {
  hanbok: (c, r) => `<path d="M18 216c0-54 34-76 82-76s82 22 82 76Z" fill="${c}"/><path d="M78 141l26 44 26-44-9-3-17 28-17-28Z" fill="#fff"/><path d="M98 180l-16 36h12l12-32ZM106 180l10 36h12l-12-38Z" fill="${r}"/><rect x="93" y="172" width="20" height="15" rx="5" fill="${r}"/>`,
  army: () => '<path d="M18 216c0-54 34-76 82-76s82 22 82 76Z" fill="#a08f5f"/><path d="M76 140l24 20 24-20 6 14-30 22-30-22Z" fill="#8a7a4f"/><path d="M100 176v40"/><path d="M30 178L158 216h-28L26 192Z" fill="#5b4527"/><circle cx="110" cy="186" r="3" fill="#ffcb45"/>',
  suit: () => '<path d="M18 216c0-54 34-76 82-76s82 22 82 76Z" fill="#2f2f3a"/><path d="M80 140l20 60 20-60Z" fill="#fff"/><path d="M80 139l-14 20 28 57 6-16ZM120 139l14 20-28 57-6-16Z" fill="#23232b"/><path d="M100 156l-15-8v16ZM100 156l15-8v16Z" fill="#8f2a22"/><circle cx="146" cy="186" r="7" fill="#ffcb45"/>'
};
const faces = {
  calm: '<circle cx="82" cy="90" r="4" fill="#2b1d1a" stroke="none"/><circle cx="118" cy="90" r="4" fill="#2b1d1a" stroke="none"/><path d="M74 77q8-5 16-1M110 76q8-4 16 1M90 111q10 8 20 0" fill="none"/>',
  sly: '<path d="M72 88h20M108 88h20" fill="none"/><circle cx="84" cy="91" r="4" fill="#2b1d1a" stroke="none"/><circle cx="120" cy="91" r="4" fill="#2b1d1a" stroke="none"/><path d="M72 74l18 7M128 74l-18 7M88 114q14 6 24-5" fill="none"/>'
};
const extras = {
  glasses: '<g fill="none"><circle cx="82" cy="90" r="14"/><circle cx="118" cy="90" r="14"/><path d="M96 88q4-3 8 0"/></g>',
  mustache: '<path d="M100 101c-8-5-18-2-24 5 10 2 18 2 24-1 6 3 14 3 24 1-6-7-16-10-24-5Z" fill="#2b1d1a" stroke="none"/>',
  monocle: '<g fill="none" stroke="#d9a520"><circle cx="119" cy="90" r="13"/><path d="M130 97q8 16 2 32"/></g>'
};
const person = (hair, cloth, face, extra = '', x = 0) => `<g transform="translate(${x} 0)" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${cloth}<path d="M86 122h28v18q-14 12-28 0Z" fill="${SKIN}"/><circle cx="55" cy="92" r="9" fill="${SKIN}"/><circle cx="145" cy="92" r="9" fill="${SKIN}"/><ellipse cx="100" cy="86" rx="45" ry="46" fill="${SKIN}"/><g fill="#f7a79a" stroke="none" opacity=".75"><ellipse cx="70" cy="104" rx="9" ry="6"/><ellipse cx="130" cy="104" rx="9" ry="6"/></g>${faces[face]}<g fill="${INK}">${hairs[hair]}</g>${extra}</g>`;
const PATRIOTS = [
  () => person('short', clothes.hanbok('#5f6670', '#8b929c'), 'calm', extras.glasses),
  () => person('braid', clothes.hanbok('#fdfdfb', '#c8372d'), 'calm'),
  () => person('cap', clothes.army(), 'calm', extras.mustache)
];
const TRAITORS = [
  () => person('hat', clothes.suit(), 'sly', extras.mustache),
  () => person('slick', clothes.suit(), 'sly', extras.monocle)
];
const row = (list, label) => `<svg class="art" viewBox="0 0 ${list.length * 190 + 10} 218" role="img" aria-label="${label}">${list.map((f, i) => `<g transform="translate(${i * 190} 0)">${f()}</g>`).join('')}</svg>`;
export const patriots = () => row(PATRIOTS, '독립운동가들');
export const traitors = () => row(TRAITORS, '친일파들');
// 무궁화: 꽃잎 다섯 장, 가운데는 붉은색
export const flower = () => `<svg class="flower" viewBox="0 0 100 100" aria-hidden="true">${[0, 72, 144, 216, 288].map((a) => `<path d="M50 52C28 40 28 8 50 6c22 2 22 34 0 46Z" fill="#f6b3cf" stroke="#d9789f" stroke-width="1.5" transform="rotate(${a} 50 50)"/>`).join('')}${[0, 72, 144, 216, 288].map((a) => `<path d="M50 50l-6-17 6-7 6 7Z" fill="#b8255f" transform="rotate(${a} 50 50)"/>`).join('')}<circle cx="50" cy="50" r="7" fill="#ffe08a"/></svg>`;

// 배경: 태극기의 네 괘(왼쪽 위 건, 오른쪽 위 감, 왼쪽 아래 리, 오른쪽 아래 곤)와 기와지붕, 별
const gwae = (lines, cls) => `<svg class="gwae ${cls}" viewBox="0 0 120 84" aria-hidden="true">${lines.map((solid, i) => (solid ? `<rect y="${i * 30}" width="120" height="22"/>` : `<rect y="${i * 30}" width="55" height="22"/><rect x="65" y="${i * 30}" width="55" height="22"/>`)).join('')}</svg>`;
const roof = (x, y, w) => `<path d="M${x} ${y}q${w * .12} -4 ${w * .2} -34h${w * .6}q${w * .08} 30 ${w * .2} 34l-8 12h${-(w - 16)}Z"/><rect x="${x + w * .14}" y="${y + 10}" width="${w * .72}" height="90"/><rect class="lamp" x="${x + w * .3}" y="${y + 28}" width="${w * .12}" height="24"/><rect class="lamp" x="${x + w * .56}" y="${y + 28}" width="${w * .12}" height="24"/>`;
export function backdrop() {
  const d = document.createElement('div'); d.id = 'bg'; d.setAttribute('aria-hidden', 'true');
  const stars = Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 397) % 1600}" cy="${(i * 211) % 520}" r="${1.2 + (i % 3) * .7}"/>`).join('');
  d.innerHTML = `<svg class="sky" viewBox="0 0 1600 520" preserveAspectRatio="xMidYMin slice">${stars}</svg>${gwae([1, 1, 1], 'tl')}${gwae([0, 1, 0], 'tr')}${gwae([1, 0, 1], 'bl')}${gwae([0, 0, 0], 'br')}<svg class="town" viewBox="0 0 1600 150" preserveAspectRatio="xMidYMax slice">${roof(-20, 78, 260)}${roof(230, 96, 200)}${roof(440, 66, 300)}${roof(760, 98, 190)}${roof(960, 74, 270)}${roof(1240, 94, 180)}${roof(1400, 70, 260)}</svg>`;
  document.body.prepend(d);
}
