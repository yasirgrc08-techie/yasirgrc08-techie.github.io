// Browser checks for the self-study course checkout. Run: PLAYWRIGHT_MODULE=<path> node tests/course-access.browser.cjs
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.pdf': 'application/pdf', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
});
const fakeRazorpay = `window.Razorpay = function (o) { this.on = function () {}; this.open = function () { window.__opened = o; if (window.__mode === 'success') setTimeout(function () { o.handler({ razorpay_payment_id: 'pay_TestBuyer12345' }); }, 30); }; };`;
const fakeEmail = `window.emailjs = { init: function () {}, send: function (s, t, p) { (window.__sent = window.__sent || []).push(p); return Promise.resolve(); } };`;

(async () => {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port + '/sheets/course.html?id=faang';
    const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge', headless: true });
    const results = {};
    const context = async (ua) => {
        const ctx = await browser.newContext({ ...devices['iPhone 13'], ...(ua ? { userAgent: ua } : {}) });
        await ctx.route(/checkout\.razorpay\.com/, r => r.fulfill({ contentType: 'text/javascript', body: fakeRazorpay }));
        await ctx.route(/email\.min\.js/, r => r.fulfill({ contentType: 'text/javascript', body: fakeEmail }));
        await ctx.route(/unpkg\.com|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '' }));
        return ctx;
    };
    const errors = [];
    const watch = page => page.on('pageerror', error => errors.push(error.message));
    try {
        // 1. Normal checkout: course opens, access link and real PDF are offered, confirmation carries the link.
        let ctx = await context();
        let page = await ctx.newPage(); watch(page);
        await page.addInitScript(() => { window.__mode = 'success'; });
        await page.goto(base);
        await page.fill('#courseEmail', 'buyer@example.com');
        await page.click('#courseBuy');
        await page.locator('#paymentStatus').waitFor();
        const confirmation = await page.locator('#paymentStatus').innerText();
        assert.ok(confirmation.includes('pay_TestBuyer12345'));
        await page.locator('.ps-ok').click();
        assert.ok(await page.locator('#courseReader').isVisible());
        assert.equal(await page.locator('#courseReader .course-lesson').count(), 11);
        const link = await page.locator('#courseAccessLink').getAttribute('href');
        assert.equal(link, 'https://yasirgrc08-techie.github.io/sheets/course.html?id=faang&pay=pay_TestBuyer12345');
        const pdfHref = await page.locator('#coursePdf').getAttribute('href');
        const pdf = await page.request.get(new URL(pdfHref, page.url()).href);
        assert.equal(pdf.status(), 200);
        assert.ok((await pdf.body()).subarray(0, 5).toString() === '%PDF-');
        assert.equal(await page.evaluate(() => localStorage.getItem('yasir-course-pending-v1:faang')), null, 'pending intent cleared after success');
        const sent = await page.evaluate(() => window.__sent || []);
        assert.ok(sent.some(p => p.to_email === 'buyer@example.com' && p.message.includes('course.html?id=faang&pay=pay_TestBuyer12345')), 'buyer email includes the any-device link');
        results.normalCheckout = true;
        await ctx.close();

        // 2. The buyer's case: the tab reloads while paying in a UPI app, so Razorpay's success callback never runs.
        ctx = await context();
        page = await ctx.newPage(); watch(page);
        await page.addInitScript(() => { window.__mode = 'lost'; });
        await page.goto(base);
        await page.fill('#courseEmail', 'buyer@example.com');
        await page.click('#courseBuy');
        await page.waitForFunction(() => window.__opened);
        await page.reload();
        assert.ok(await page.locator('#courseOverview').isVisible(), 'still locked after the lost callback');
        assert.match(await page.locator('#courseStatus').innerText(), /Did you just complete a payment/);
        assert.ok(await page.locator('#courseRestoreForm.course-restore-highlight').isVisible());
        await page.fill('#coursePaymentId', 'nonsense');
        await page.click('#courseRestore');
        assert.ok(await page.locator('#courseOverview').isVisible(), 'invalid IDs do not unlock');
        await page.fill('#coursePaymentId', '  Payment ID: pay_RecoverMe9876  ');
        await page.click('#courseRestore');
        assert.ok(await page.locator('#courseReader').isVisible(), 'payment ID from the receipt unlocks');
        assert.equal(await page.locator('#courseReceipt').innerText(), 'Payment ID: pay_RecoverMe9876');
        await page.waitForFunction(() => (window.__sent || []).some(p => p.to_email === 'yasir.grc08@gmail.com'));
        const note = (await page.evaluate(() => window.__sent)).find(p => p.to_email === 'yasir.grc08@gmail.com');
        assert.ok(note.message.includes('pay_RecoverMe9876') && note.message.includes('buyer@example.com'), 'owner is told which payment opened the course');
        await page.reload();
        assert.ok(await page.locator('#courseReader').isVisible(), 'access persists');
        results.lostCallbackRecovered = true;
        await ctx.close();

        // 3. Access link on a fresh device (e.g. the link from the email, opened on a laptop).
        ctx = await context();
        page = await ctx.newPage(); watch(page);
        await page.goto(base.replace('id=faang', 'id=faang&pay=pay_FromEmailLink01'));
        assert.ok(await page.locator('#courseReader').isVisible());
        assert.ok(await page.locator('#coursePdf').isVisible());
        await page.setViewportSize({ width: 360, height: 760 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow on a small phone');
        results.accessLinkOnNewDevice = true;
        await ctx.close();

        // 4. Instagram's in-app browser gets a tip before paying.
        ctx = await context(devices['iPhone 13'].userAgent + ' Instagram 300.0');
        page = await ctx.newPage(); watch(page);
        await page.goto(base);
        assert.ok(await page.locator('#courseInApp').isVisible());
        results.inAppTip = true;
        await ctx.close();

        // 5. Other courses use their own PDF and keys.
        ctx = await context();
        page = await ctx.newPage(); watch(page);
        await page.goto(base.replace('id=faang', 'id=sql-data&pay=pay_SqlBuyer00001'));
        assert.equal(await page.locator('#coursePdf').getAttribute('href'), 'course-pdf/sql-data-interview-practice.pdf');
        await page.goto(base);
        assert.ok(await page.locator('#courseOverview').isVisible(), 'a SQL purchase does not unlock FAANG');
        results.perCourseIsolation = true;
        await ctx.close();

        assert.deepEqual(errors, []);
        console.log(JSON.stringify(results));
    } finally {
        await browser.close();
        server.close();
    }
})().catch(error => { console.error(error); process.exit(1); });
