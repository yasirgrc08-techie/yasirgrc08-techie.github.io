const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');

async function main() {
    const server = http.createServer((request, response) => {
        const url = new URL(request.url, 'http://localhost');
        const name = decodeURIComponent(url.pathname) === '/' ? 'index.html' : decodeURIComponent(url.pathname).slice(1);
        const file = path.resolve(root, ...name.split('/'));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
            response.writeHead(404); response.end('Not found'); return;
        }
        const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
        response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(response);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        const context = await browser.newContext({ timezoneId: 'America/Los_Angeles', viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
        const historical = {
            id: 1, service: 'Personalized End-to-End Coaching (30 daily follow-ups)',
            client: 'Historical test customer', email: 'historical@example.test', phone: '9000000000',
            amount: 1999, paymentId: 'pay_HistoricalCoaching01', date: '1 October to 30 October 2026',
            time: '5:00 PM - 5:20 PM IST daily', booked: '2026-10-01T10:00:00.000Z', product: 'coaching-30-days',
            program: { days: 30, minutesPerCall: 20, startDate: '2026-10-01', endDate: '2026-10-30' },
        };
        await context.addInitScript(record => {
            if (location.protocol === 'http:' && localStorage.getItem('yas_bookings') === null) {
                localStorage.setItem('yas_bookings', JSON.stringify([record]));
            }
        }, historical);
        await context.route('**/*', async route => {
            const url = route.request().url();
            if (url.startsWith(origin + '/')) return route.continue();
            if (url.startsWith('https://checkout.razorpay.com/')) {
                return route.fulfill({ contentType: 'text/javascript', body: `window.Razorpay = function(options) {
                    window.checkoutOptions = options;
                    this.on = function() {};
                    this.open = function() { window.checkoutOpened = (window.checkoutOpened || 0) + 1; };
                };` });
            }
            if (url.includes('email.min.js')) {
                return route.fulfill({ contentType: 'text/javascript', body: `window.emailjs = {
                    init() {}, send(service, template, data) { window.sentEmail = data; (window.sentEmails = window.sentEmails || []).push(data); return Promise.resolve({status: 200}); }
                };` });
            }
            const type = route.request().resourceType();
            return route.fulfill({ status: 200, contentType: type === 'script' ? 'text/javascript' : type === 'stylesheet' ? 'text/css' : 'text/plain', body: '' });
        });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.clock.setFixedTime(new Date('2026-10-14T12:00:00Z'));
        await page.goto(origin + '/#sessions');
        const card = page.locator('#personalized-coaching');
        await card.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('#sessions .reveal').classList.contains('visible') || getComputedStyle(document.querySelector('#personalized-coaching')).opacity === '1');
        assert.match(await card.textContent(), /1,999/);
        assert.match(await card.textContent(), /Wednesday evening.*30 minutes/);
        assert.match(await card.textContent(), /Saturday evening.*30 minutes/);
        const placement = await card.evaluate(node => {
            const previous = node.previousElementSibling;
            const a = node.getBoundingClientRect(), b = previous.getBoundingClientRect();
            return { previous: previous.querySelector('.session-name').textContent, sameRow: Math.abs(a.top - b.top) < 2, rightOfPrevious: a.left > b.left };
        });
        assert.equal(placement.previous, 'Company-Specific Interview Roadmap');
        assert.ok(placement.sameRow && placement.rightOfPrevious, JSON.stringify(placement));
        await card.getByRole('link', { name: /Book Coaching/ }).click();
        assert.ok(await page.locator('#coachingDateNote').isVisible());
        assert.equal(await page.locator('#dateGrid .date-btn').count(), 4);
        assert.equal(await page.locator('#dateGrid .date-btn').first().getAttribute('data-date'), '2026-10-14');
        const offeredDates = await page.locator('#dateGrid .date-btn').evaluateAll(buttons => buttons.map(button => button.dataset.date));
        assert.ok(offeredDates.every(date => [3, 6].includes(new Date(date + 'T00:00:00Z').getUTCDay())));
        assert.ok(await page.locator('#toStep2Btn').isDisabled());
        assert.ok(await page.locator('#toStep3Btn').isDisabled());
        await page.locator('#dateGrid [data-date="2026-10-14"]').click();
        await page.locator('#toStep2Btn').click();
        assert.equal(await page.locator('#timeGrid .time-btn').first().getAttribute('data-minutes'), '1080');
        await page.locator('#timeGrid .time-btn').first().click();
        await page.locator('#step2 .modal-btn-back').click();
        await page.locator('#dateGrid [data-date="2026-10-17"]').click();
        assert.ok(await page.locator('#toStep3Btn').isDisabled(), 'Changing date must clear the old slot');
        await page.locator('#toStep2Btn').click();
        assert.equal(await page.locator('#timeGrid .time-btn').count(), 12);
        await page.locator('#timeGrid [data-minutes="1020"]').click();
        await page.locator('#toStep3Btn').click();
        assert.match(await page.locator('#bookingSummary').textContent(), /8 dedicated sessions over 4 weeks, 30 minutes each/);
        assert.match(await page.locator('#bookingSummary').textContent(), /11 Nov 2026/);
        assert.match(await page.locator('#bookingSummary').textContent(), /Total, paid once.*1,999/);
        await page.locator('#bookingSummary .coaching-dates summary').click();
        assert.equal(await page.locator('#bookingSummary .coaching-dates li').count(), 8);
        assert.ok((await page.locator('#bookingSummary .coaching-dates li').allTextContents()).every(line => /^(Wed|Sat)/.test(line) && line.includes('5:00 PM') && line.includes('5:30 PM IST')));
        await page.locator('#bookName').fill('Coaching Test Learner');
        await page.locator('#bookEmail').fill('learner@example.test');
        await page.locator('#bookPhone').fill('9000000000');
        await page.locator('#bookMsg').fill('A synthetic test, never sent to a provider.');
        await page.locator('#payBtn').click();
        const checkout = await page.evaluate(() => ({
            amount: checkoutOptions.amount, currency: checkoutOptions.currency, description: checkoutOptions.description,
            notes: checkoutOptions.notes, opened: checkoutOpened,
        }));
        assert.equal(checkout.amount, 199900);
        assert.equal(checkout.currency, 'INR');
        assert.equal(checkout.opened, 1);
        assert.match(checkout.description, /8 sessions over 4 weeks/);
        assert.match(checkout.description, /Wednesdays and Saturdays/);
        assert.equal(checkout.notes.product_id, 'coaching-4-weeks');
        assert.equal(checkout.notes.program_days, '28');
        assert.equal(checkout.notes.program_weeks, '4');
        assert.equal(checkout.notes.session_count, '8');
        assert.equal(checkout.notes.session_days, 'Wednesday, Saturday');
        assert.equal(checkout.notes.minutes_per_call, '30');
        assert.equal(checkout.notes.start_date, '2026-10-17');
        assert.equal(checkout.notes.end_date, '2026-11-11');
        assert.equal(checkout.notes.time_zone, 'Asia/Kolkata');
        assert.ok(Object.keys(checkout.notes).length <= 15);
        assert.ok(Object.values(checkout.notes).every(value => typeof value === 'string' && value.length <= 256));
        await page.evaluate(() => checkoutOptions.handler({ razorpay_payment_id: 'pay_CoachingTest01' }));
        assert.ok(await page.locator('#step4').isVisible());
        assert.match(await page.locator('#successSummary').textContent(), /8 dedicated sessions over 4 weeks, 30 minutes each/);
        assert.match(await page.locator('#bookingTeamsBtn').textContent(), /First Teams Meeting/);
        const saved = await page.evaluate(() => ({
            email: sentEmail,
            record: JSON.parse(localStorage.getItem('yas_bookings')).find(row => row.paymentId === 'pay_CoachingTest01'),
            ledger: SiteOrders.getOrders().find(row => row.paymentId === 'pay_CoachingTest01'),
            historical: JSON.parse(localStorage.getItem('yas_bookings')).find(row => row.paymentId === 'pay_HistoricalCoaching01'),
        }));
        assert.match(saved.email.duration, /8 sessions over 4 weeks, 30 minutes each/);
        assert.match(saved.email.date, /11 Nov 2026/);
        assert.match(saved.email.time, /IST every Wednesday and Saturday/);
        assert.equal(saved.record.program.days, 28);
        assert.equal(saved.record.program.sessionCount, 8);
        assert.equal(saved.record.program.minutesPerCall, 30);
        assert.equal(saved.record.program.sessions.length, 8);
        assert.equal(saved.record.program.endDate, '2026-11-11');
        assert.equal(saved.ledger.amount, 199900);
        assert.equal(saved.ledger.productId, 'coaching-4-weeks');
        assert.deepEqual(saved.historical, historical);
        const status = page.locator('#paymentStatus');
        assert.ok(await status.isVisible());
        assert.match(await status.textContent(), /Booking confirmed/);
        assert.match(await status.textContent(), /pay_CoachingTest01/);
        await page.waitForFunction(() => (window.sentEmails || []).length >= 2);
        const mails = await page.evaluate(() => sentEmails);
        const customerMail = mails.find(mail => mail.to_email === 'learner@example.test');
        assert.ok(customerMail, 'Buyer confirmation email');
        assert.match(customerMail.session, /^Booking confirmed:/);
        assert.match(customerMail.message, /pay_CoachingTest01/);
        assert.equal(customerMail.reply_to, 'yasir.grc08@gmail.com');
        assert.ok(mails.some(mail => mail.to_email === 'yasir.grc08@gmail.com' && mail.reply_to === 'learner@example.test'), 'Owner notification email');
        await page.waitForFunction(() => /Confirmation email sent/.test(document.getElementById('psEmail').textContent));
        await page.locator('#paymentStatus .ps-ok').click();
        assert.equal(await page.locator('#paymentStatus').count(), 0);
        const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#bookingCalendarBtn').click()]);
        assert.equal(await download.failure(), null);
        const calendar = fs.readFileSync(await download.path(), 'utf8');
        assert.match(calendar, /RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=WE,SA;COUNT=8;WKST=MO/);
        assert.match(calendar, /DTSTART:20261017T113000Z/);
        assert.match(calendar, /DTEND:20261017T120000Z/);
        assert.ok(!calendar.includes('FREQ=DAILY'));
        assert.match(download.suggestedFilename(), /8_Sessions/);
        await page.evaluate(() => { window.open = url => { window.testMeetingURL = url; }; });
        await page.locator('#bookingTeamsBtn').click();
        const meeting = new URL(await page.evaluate(() => testMeetingURL));
        assert.equal(meeting.searchParams.get('startTime'), '2026-10-17T11:30:00.000Z');
        assert.equal(meeting.searchParams.get('endTime'), '2026-10-17T12:00:00.000Z');
        assert.match(meeting.searchParams.get('content'), /first session only/);
        await page.evaluate(() => closeBooking());
        await page.evaluate(() => openBooking('career', 'Career Guidance (VC)', 299, 60));
        assert.ok(await page.locator('#coachingDateNote').isHidden());
        assert.equal(await page.locator('#bookingDateLabel').textContent(), 'Select a Date');
        assert.match(await page.locator('#selectedTag').textContent(), /60 mins.*299/);
        assert.ok(!(await page.locator('#selectedTag').textContent()).includes('8 sessions'));
        assert.ok(await page.locator('#toStep2Btn').isDisabled());
        assert.ok(await page.locator('#toStep3Btn').isDisabled());
        await page.locator('#dateGrid .date-btn').nth(1).click();
        await page.locator('#toStep2Btn').click();
        await page.locator('#timeGrid .time-btn').first().click();
        await page.locator('#toStep3Btn').click();
        await page.locator('#payBtn').click();
        assert.equal(await page.evaluate(() => checkoutOptions.amount), 29900);
        assert.equal(await page.evaluate(() => checkoutOptions.notes.product_id), 'session');
        await page.evaluate(() => checkoutOptions.handler({ razorpay_payment_id: 'pay_CareerTest01' }));
        await page.locator('#paymentStatus .ps-ok').click();
        assert.ok(await page.locator('#coachingSuccessNote').isHidden());
        const [singleDownload] = await Promise.all([page.waitForEvent('download'), page.locator('#bookingCalendarBtn').click()]);
        const singleCalendar = fs.readFileSync(await singleDownload.path(), 'utf8');
        assert.ok(!singleCalendar.includes('RRULE:'));
        assert.match(singleCalendar, /DTSTART;TZID=Asia\/Kolkata:20261015T170000/);
        assert.match(singleCalendar, /DTEND;TZID=Asia\/Kolkata:20261015T180000/);
        await page.evaluate(() => closeBooking());
        for (const width of [320, 390, 1440]) {
            await page.setViewportSize({ width, height: 1000 });
            await card.scrollIntoViewIfNeeded();
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Page overflow at ' + width);
            await card.getByRole('link', { name: /Book Coaching/ }).click();
            await page.locator('#dateGrid [data-date="2026-10-17"]').click();
            await page.locator('#toStep2Btn').click();
            await page.locator('#timeGrid [data-minutes="1020"]').click();
            await page.locator('#toStep3Btn').click();
            assert.ok(await page.locator('.modal').evaluate(node => node.scrollWidth <= node.clientWidth + 1), 'Modal overflow at ' + width);
            assert.ok(await page.locator('#bookingSummary .summary-row').first().evaluate(node => {
                const label = node.querySelector('.label').getBoundingClientRect();
                const value = node.querySelector('.value').getBoundingClientRect();
                return value.left - label.right >= 10;
            }), 'Coaching summary labels need a readable gap');
            if (process.env.COACHING_QA_DIR && width === 390) {
                fs.mkdirSync(process.env.COACHING_QA_DIR, { recursive: true });
                await page.locator('.modal').screenshot({ path: path.join(process.env.COACHING_QA_DIR, 'coaching-wed-sat-mobile-booking.png') });
            }
            await page.evaluate(() => closeBooking());
            if (process.env.COACHING_QA_DIR && width === 1440) {
                await page.locator('#themeToggle').click();
                assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
                await page.mouse.move(0, 0);
                await card.screenshot({ path: path.join(process.env.COACHING_QA_DIR, 'coaching-wed-sat-card.png'), animations: 'disabled' });
            }
        }
        assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('yas_bookings')).find(row => row.paymentId === 'pay_HistoricalCoaching01')), historical);
        assert.deepEqual(errors, []);
        console.log(JSON.stringify({ adjacentCard: true, amountPaise: 199900, minutesPerSession: 30, weeks: 4,
            calendarOccurrences: 8, weekdays: ['Wednesday', 'Saturday'], crossTimezoneIST: true, dateChangeClearsTime: true,
            emailAndReceiptScope: true, historicalDailyReceiptPreserved: true, legacySessionPreserved: true, responsiveWidths: [320, 390, 1440],
            realPayments: 0, realEmails: 0 }));
    } finally {
        await browser.close();
        await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
    }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
