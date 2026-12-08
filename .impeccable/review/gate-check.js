const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const B = 'http://localhost:3300';
  const res = [];
  const ok = (n, c, d = '') => res.push(`${c ? 'PASS' : 'FAIL'} ${n}${d ? ' (' + d + ')' : ''}`);
  const sample = JSON.parse(fs.readFileSync('data/benchmark/sample-illustrative.json', 'utf8'));
  const now = new Date(Date.now() - 3600e3).toISOString();
  const fresh = JSON.parse(JSON.stringify(sample, (k, v) => (k === 'observedAt' ? now : v)));
  // 1. no cookie
  let r = await fetch(`${B}/workspace/benchmarks`, { redirect: 'manual' });
  ok('workspace page without cookie redirects to unlock', r.status >= 300 && r.status < 400 && (r.headers.get('location') || '').includes('/workspace/unlock'), String(r.status));
  r = await fetch(`${B}/workspace/benchmarks/pdf`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ case: fresh }) });
  ok('PDF route without cookie gives no PDF', r.status >= 300 && r.status < 400, String(r.status));
  r = await fetch(`${B}/workspace/benchmarks/pdf`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', cookie: 'rt_ws=v1.a2f171bc.13' }, body: JSON.stringify({ case: fresh }) });
  ok('old-style forged cookie is refused', r.status >= 300 && r.status < 400, String(r.status));
  r = await fetch(`${B}/`, { redirect: 'manual' });
  ok('public home page still open', r.status === 200, String(r.status));
  // 2. unlock in a browser
  const b = await chromium.launch();
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  await p.goto(`${B}/workspace/benchmarks`, { waitUntil: 'networkidle' });
  ok('browser lands on the unlock page', p.url().includes('/workspace/unlock'), p.url());
  await p.fill('input[type=password], input[name=passcode]', 'wrong-guess');
  await p.keyboard.press('Enter');
  await p.getByText(/isn’t right/).waitFor({ timeout: 15000 });
  ok('wrong passcode is refused', p.url().includes('/workspace/unlock'));
  await p.fill('input[type=password], input[name=passcode]', 'gate-test-only');
  await p.keyboard.press('Enter');
  await p.waitForURL((u) => !u.pathname.includes('unlock'), { timeout: 15000 });
  ok('right passcode opens the workspace', p.url().includes('/workspace/benchmarks'), p.url());
  const cookies = await ctx.cookies(`${B}/workspace`);
  const c = cookies.find((x) => x.name === 'rt_ws');
  ok('cookie is a keyed digest, HttpOnly, SameSite Lax, path /workspace', !!c && /^v2\.[0-9a-f]{64}$/.test(c.value) && c.httpOnly && c.sameSite === 'Lax' && c.path === '/workspace');
  // 3. PDF with the cookie
  const pdf = await p.request.post(`${B}/workspace/benchmarks/pdf`, { headers: { 'content-type': 'application/json' }, data: JSON.stringify({ case: fresh }) });
  const buf = await pdf.body();
  ok('PDF route with the cookie returns a final PDF', pdf.status() === 200 && buf.subarray(0, 4).toString() === '%PDF' && pdf.headers()['x-report-draft'] === '0', String(pdf.status()));
  // 4. workspace page works after unlock (server actions run with the cookie)
  await p.goto(`${B}/workspace/ops`, { waitUntil: 'networkidle' });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.waitForTimeout(1500);
  ok('a workspace page that calls server actions loads without errors', errs.length === 0, errs.join('; '));
  await b.close();
  console.log(res.join('\n'));
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
