import test from 'node:test'; import assert from 'node:assert/strict'; import { parseNames, jo, clean, setNames, no } from '../js/names.js';
test('줄 순서대로 번호를 붙이고 빈 줄은 건너뛴다', () => assert.deepEqual(parseNames('민준\n서연\n\n도윤\n'), { n1: '민준', n2: '서연', n4: '도윤' }));
test('번호가 적혀 있으면 그 번호를 쓴다', () => assert.deepEqual(parseNames('3 민준\n5번 서연\n\n7. 도윤\r\n8\t하은\t여\n9'), { n3: '민준', n5: '서연', n7: '도윤', n8: '하은' }));
test('쉼표로 이어 쓴 한 줄', () => assert.deepEqual(parseNames('민준, 서연, 도윤'), { n1: '민준', n2: '서연', n3: '도윤' }));
test('범위를 넘는 번호와 위험한 글자는 뺀다', () => { assert.deepEqual(parseNames('31 민준\n0 서연'), {}); assert.equal(clean('<b>민준</b>"'), 'b민준b'); });
test('이름과 조사', () => { setNames({ n7: '민수', n8: '민준' }); assert.equal(jo(no('n7'), '을'), '7번 민수를'); assert.equal(jo(no('n8'), '이'), '8번 민준이'); assert.equal(jo(no('n9'), '은'), '9번은'); setNames(null); assert.equal(no('n7'), '7번'); });
