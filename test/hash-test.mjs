// 문 페이지 시험: node test/hash-test.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const FIXED = 'https://staff.chunryu-realty.com/app/';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('실패:', m); } };
// CSP 해시가 스크립트와 맞는지
const sha = createHash('sha256').update(js, 'utf8').digest('base64');
ok(html.includes(`script-src 'sha256-${sha}'`), 'CSP 해시 불일치');
ok(html.includes(`src="${FIXED}"`), '고정 src 사라짐');
function run(hash, { framed = false } = {}) {
  const frame = { src: FIXED };
  const self = { location: { hash, href: 'https://nest.chunryu-realty.com/' + hash } };
  const top = framed ? { location: { replace() { self.busted = true; } } } : null;
  const win = { self, location: self.location };
  win.top = framed ? top : win; win.self = framed ? self : win;
  if (!framed) win.location = self.location;
  const document = { getElementById: id => (id === 'nest' ? frame : null), documentElement: {} };
  vm.runInNewContext(js, { window: win, document, String });
  return { frame, self };
}
ok(run('#listing/10001').frame.src === FIXED + '#listing/10001', '허용 해시 통과');
ok(run('#listing/1234').frame.src === FIXED + '#listing/1234', '4자리 통과');
ok(run('#listing/12345678').frame.src === FIXED + '#listing/12345678', '8자리 통과');
for (const bad of ['', '#', '#listing/10001x', '#listing/../x', '#javascript:alert(1)', '#app?x', '#listing/123', '#listing/123456789', '#listing/10001\n', '#listing/１２３４', '#listing/10001#x', '#listing/10001?a=1']) {
  ok(run(bad).frame.src === FIXED, '버려야 함: ' + JSON.stringify(bad));
}
const fr = run('#listing/10001', { framed: true });
ok(fr.frame.src === FIXED && fr.self.busted, '남의 틀 안에서는 빠져나오고 해시 안 붙임');
console.log(`통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
