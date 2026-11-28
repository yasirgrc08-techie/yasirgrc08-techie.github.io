// Renders a self-study course from assets/course-content.js into a printable A4 PDF.
// Usage: PLAYWRIGHT_MODULE=<path> node tools/build-course-pdfs.cjs [--course faang] [--out file.pdf] [--licensee email]
// Without --course, builds every course into sheets/course-pdf/ (the files linked after purchase).
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
global.window = global.window || {};
require(path.join(root, 'assets', 'course-content.js'));
const courses = window.PREP_COURSES;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const arg = name => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : null; };

// Download names are fixed per course so links stay stable across rebuilds.
const FILES = { faang: 'faang-interview-preparation.pdf', 'ai-ml': 'ai-ml-interview-foundations.pdf', rag: 'rag-llm-engineering.pdf', 'ml-system-design': 'ml-system-design.pdf', 'sql-data': 'sql-data-interview-practice.pdf' };

function html(course, licensee) {
    const lesson = (l, i) => `<section class="lesson"><h2><span>${String(i + 1).padStart(2, '0')}</span>${esc(l.title)}</h2>
${l.notes.map(n => `<p>${esc(n)}</p>`).join('')}
<h3>Interview questions and answers</h3>${l.qa.map(([q, a]) => `<div class="qa"><p class="q">Q. ${esc(q)}</p><p class="a">${esc(a)}</p></div>`).join('')}
<h3>Practice exercise</h3><p>${esc(l.exercise[0])}</p><div class="worked"><b>Worked answer</b><p>${esc(l.exercise[1])}</p></div>
${l.code ? `<h3>${l.code.language === 'sql' ? 'SQL solution' : 'Python example'}</h3><pre>${esc(l.code.body)}</pre>${l.code.tests ? `<h4>Executable checks</h4><pre>${esc(l.code.tests.join('\n'))}</pre>` : `<h4>Example data and expected result</h4><pre>${esc(l.code.fixture)}\n\n${esc(JSON.stringify(l.code.expected, null, 2))}</pre>`}` : ''}</section>`;
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(course.title)}</title><style>
*{box-sizing:border-box}body{margin:0;font-family:"Segoe UI",Manrope,system-ui,sans-serif;color:#13233a;font-size:10.5pt;line-height:1.55}
.cover{height:255mm;display:flex;flex-direction:column;justify-content:space-between;padding:22mm 16mm;border-radius:16px;color:#fff;break-after:page;
background:radial-gradient(circle at 85% 10%,#22d3ee55,transparent 45%),radial-gradient(circle at 0 100%,#a78bfa55,transparent 50%),linear-gradient(150deg,#064e46,#0b3a5c 55%,#111827)}
.kicker{font-size:9pt;letter-spacing:3px;font-weight:700;opacity:.85}.cover h1{font-size:34pt;line-height:1.1;margin:14px 0 12px}.cover .lead{font-size:13pt;opacity:.95;max-width:150mm}
.facts{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}.facts span{padding:6px 12px;border:1px solid #ffffff55;border-radius:20px;font-size:9.5pt;background:#ffffff14}
.owner{font-size:10pt;opacity:.9}.owner b{display:block;font-size:13pt}.licence{margin-top:10px;font-size:9pt;opacity:.8}
h2{font-size:16pt;color:#064e46;margin:0 0 10px;padding-bottom:6px;border-bottom:3px solid #14b8a6;break-after:avoid}h2 span{display:inline-block;min-width:34px;margin-right:8px;color:#0d9488}
h3{font-size:11.5pt;color:#0b3a5c;margin:16px 0 6px;break-after:avoid}h4{font-size:10pt;margin:10px 0 4px;color:#334155}
.lesson,.block{break-before:page}.block.first{break-before:auto}
.toc ol{padding-left:20px}.toc li{margin:3px 0}
.plan{border-left:4px solid #14b8a6;background:#f0fdfa;padding:10px 14px;margin:10px 0;border-radius:0 10px 10px 0;break-inside:avoid}.plan b{color:#064e46;font-size:11.5pt}
.qa{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 14px;margin:8px 0;break-inside:avoid}.qa .q{font-weight:700;margin:0 0 4px;color:#0b3a5c}.qa .a{margin:0}
.worked{background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:10px 14px;break-inside:avoid}.worked p{margin:4px 0 0}
pre{white-space:pre-wrap;font:8.5pt/1.45 Consolas,"JetBrains Mono",monospace;background:#0f172a;color:#e2e8f0;padding:10px 12px;border-radius:8px;break-inside:avoid}
ul.rubric li{margin:4px 0}a{color:#0b5c8a;word-break:break-all}.small{font-size:8.5pt;color:#475569}
</style></head><body>
<section class="cover"><div><div class="kicker">INTERVIEW PREPARATION &middot; SELF-STUDY COURSE</div><h1>${esc(course.title)}</h1><p class="lead">${esc(course.summary)}</p>
<div class="facts"><span>${course.lessons.length} lessons</span><span>${course.lessons.reduce((s, l) => s + l.qa.length, 0)} answered interview questions</span><span>${course.lessons.length} worked exercises</span><span>Final mock + rubric</span></div></div>
<div class="owner"><b>Yasir Arafat Sharfi</b>yasirgrc08-techie.github.io &middot; yasir.grc08@gmail.com${licensee ? `<div class="licence">Licensed to ${esc(licensee)} for personal study. Please do not redistribute.</div>` : ''}</div></section>
<section class="block first toc"><h2>Overview</h2><h3>Who this is for</h3><p>${esc(course.audience)}</p><h3>Prerequisites</h3><p>${esc(course.prerequisites)}</p>
<h3>Learning goals</h3><ul>${course.outcomes.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
<h3>Contents</h3><ol><li>Preparation plan${course.plans.length === 3 ? ' (30 / 60 / 90 days)' : ''}</li>${course.lessons.map(l => `<li>${esc(l.title)}</li>`).join('')}<li>Final interview mock</li><li>References and scope</li></ol>
</section><section class="block"><h2>Preparation plan</h2><p>Pick the plan that matches the time you have before your interviews. Each one ends with mocks and a recovery buffer.</p>${course.plans.map(([period, plan]) => `<div class="plan"><b>${esc(period)}</b><p>${esc(plan)}</p></div>`).join('')}</section>
${course.lessons.map(lesson).join('')}
<section class="block"><h2>Final interview mock</h2><p>${esc(course.assessment.prompt)}</p><h3>Review rubric</h3><ul class="rubric">${course.assessment.rubric.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
<h2 class="spaced">References and scope</h2><p class="small">Original interview-preparation explanations, updated September 15, 2026. These references support the technical concepts and role guidance; they do not verify that a named company asked a specific practice question. Some resources may require an account or separate subscription. Interview formats vary; no offer or placement guarantee.</p>
<ul>${course.sources.map(([title, url]) => `<li>${esc(title)}: <a href="${esc(url)}">${esc(url)}</a></li>`).join('')}</ul></section>
</body></html>`.replace('</style>', '.spaced{margin-top:22px}</style>');
}

async function build(browser, course, out, licensee) {
    const page = await browser.newPage();
    await page.setContent(html(course, licensee), { waitUntil: 'load' });
    await page.pdf({ path: out, format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
        footerTemplate: `<div style="width:100%;font:8px Segoe UI,sans-serif;color:#64748b;padding:0 15mm;display:flex;justify-content:space-between"><span>${esc(course.title)} &middot; Yasir Arafat Sharfi</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
        margin: { top: '16mm', bottom: '18mm', left: '15mm', right: '15mm' } });
    await page.close();
    return out;
}

module.exports = { FILES, html };

if (require.main === module) (async () => {
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        const only = arg('course');
        const targets = only ? courses.filter(c => c.id === only) : courses;
        if (!targets.length) throw new Error('Unknown course: ' + only);
        for (const course of targets) {
            if (!FILES[course.id]) throw new Error('No PDF file name for ' + course.id);
            const out = arg('out') || path.join(root, 'sheets', 'course-pdf', FILES[course.id]);
            fs.mkdirSync(path.dirname(out), { recursive: true });
            await build(browser, course, out, arg('licensee'));
            console.log(course.id, '->', out, fs.statSync(out).size, 'bytes');
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exit(1); });
