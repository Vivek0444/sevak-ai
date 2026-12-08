// Renders the deck with its real web fonts and local copies of the screenshots.
// Usage: node render.js <deckRoot> <imgDir> <outDir> [pdfPath]
const { chromium } = require('/private/tmp/claude-501/s/245409053244/scratchpad/pw/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');
const [ROOT, IMG, OUT, PDF] = process.argv.slice(2);
const deck = JSON.parse(fs.readFileSync(ROOT + '/project/deck.json', 'utf8'));
const fontLinks = Object.values(deck.faces).map((f) => `<link rel="stylesheet" href="${f.href}">`).join('');
const base = `* { margin: 0 } body { font: 32px/1.2 sans-serif; margin: 0 } body > section { width: 1920px !important; height: 1080px !important; overflow: hidden !important; box-sizing: border-box !important; position: relative; isolation: isolate; break-after: page; page-break-after: always } aside, noscript { display: none !important } h1 { font-size: 96px; font-weight: 600 } h2 { font-size: 64px; font-weight: 600 } h3 { font-size: 44px; font-weight: 600 } table { width: 100%; border-collapse: separate; border-spacing: 0; border: solid #0003; border-width: 2px 0 0 2px } th, td { padding: .35em .6em; text-align: left; border: solid #0003; border-width: 0 2px 2px 0 } x-shape, x-icon { display: block } x-shape[kind="arrow-right"] { clip-path: polygon(0 30%, 60% 30%, 60% 0, 100% 50%, 60% 100%, 60% 70%, 0 70%) } x-shape[kind="arrow-left"] { clip-path: polygon(100% 30%, 40% 30%, 40% 0, 0 50%, 40% 100%, 40% 70%, 100% 70%) } x-shape[kind="arrow-down"] { clip-path: polygon(30% 0, 70% 0, 70% 60%, 100% 60%, 50% 100%, 0 60%, 30% 60%) } *, *::before, *::after { animation: none !important; transition: none !important } @page { size: 1920px 1080px; margin: 0 }`;
const slides = deck.order.map((id) => fs.readFileSync(`${ROOT}/project/slides/${id}.html`, 'utf8')).join('\n');
const html = `<!doctype html><html><head><meta charset="utf-8">${fontLinks}<style>${base}</style><style>${fs.readFileSync(ROOT + '/project/deck.css', 'utf8')}</style></head><body>${slides.replace(/src="\/_blob\/([a-f0-9]+)"/g, (m, id) => `src="file://${IMG}/${id}.png"`)}</body></html>`;
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(OUT + '/deck.html', html);

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto('file://' + OUT + '/deck.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const secs = await page.$$('body > section');
  for (let i = 0; i < secs.length; i++) await secs[i].screenshot({ path: `${OUT}/s${String(i + 1).padStart(2, '0')}.png` });
  const issues = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('body > section').forEach((s, i) => {
      const sr = s.getBoundingClientRect();
      s.querySelectorAll('p,h1,h2,h3,table,img,div').forEach((el) => {
        if (el.closest('.foot') || el.classList.contains('bgmap')) return;
        const r = el.getBoundingClientRect();
        if (r.bottom - sr.top > 924 || r.right - sr.left > 1794) out.push(`slide ${i + 1}: ${el.tagName}.${el.className} bottom ${Math.round(r.bottom - sr.top)} right ${Math.round(r.right - sr.left)}`);
        if (el.scrollWidth > el.clientWidth + 2 && ['P', 'H1', 'H2', 'H3'].includes(el.tagName)) out.push(`slide ${i + 1}: text wider than box ${el.tagName}.${el.className}`);
      });
      const foot = s.querySelector('.foot');
      if (foot) { const fr = foot.getBoundingClientRect(); if (fr.width > 1666) out.push(`slide ${i + 1}: footer too wide`); }
    });
    return out;
  });
  console.log(issues.length ? issues.join('\n') : 'no overflow');
  console.log('fonts:', await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family).filter((v, i, a) => a.indexOf(v) === i).join(', ')));
  if (PDF) { await page.pdf({ path: PDF, width: '1920px', height: '1080px', printBackground: true, preferCSSPageSize: true }); console.log('pdf', PDF, fs.statSync(PDF).size); }
  await browser.close();
})();
