const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const coaching = require('../assets/coaching-booking.js');
const assistant = require('../assets/site-assistant-core.js');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const now = new Date('2026-10-13T12:00:00.000Z');
const booking = (date = '2026-10-14', minutes = 17 * 60) => ({
    ...coaching.offer, dateRaw: date, slotMinutes: minutes,
    time: coaching.slots(date, new Date(date + 'T00:00:00Z')).find(slot => slot.minutes === minutes).label,
    userName: 'Example Learner', userEmail: 'learner@example.test',
    userPhone: '9000000000', userMsg: 'Practice interview preparation.',
    paymentId: 'pay_CoachingTest01',
});

test('the new card follows the roadmap and promises the exact agreed scope without fake discounts', () => {
    const sessions = html.slice(html.indexOf('<section class="section" id="sessions">'), html.indexOf('<!-- Services / Hire Me -->'));
    const cards = sessions.split('<div class="session-card').slice(1);
    assert.equal(cards.length, 9);
    assert.ok(cards[7].includes('Company-Specific Interview Roadmap'));
    assert.ok(cards[8].includes('id="personalized-coaching"'));
    assert.ok(cards[8].includes('4 weeks'));
    assert.ok(cards[8].includes('Wednesday evening &middot; 30 minutes'));
    assert.ok(cards[8].includes('Saturday evening &middot; 30 minutes'));
    assert.ok(cards[8].includes('One payment covers all 8 sessions'));
    assert.ok(cards[8].includes('&#8377;1,999'));
    assert.ok(cards[8].includes("openBooking('coaching','Personalized End-to-End Coaching',1999,30)"));
    for (const claim of ['class="original"', 'session-rating', 'popular']) assert.ok(!cards[8].includes(claim));
    assert.equal(coaching.offer.price * 100, 199900);
    assert.equal(coaching.offer.days, 28);
    assert.equal(coaching.offer.weeks, 4);
    assert.equal(coaching.offer.sessionCount, 8);
    assert.equal(coaching.offer.duration, 30);
    assert.equal(coaching.offer.productId, 'coaching-4-weeks');
    assert.deepEqual(coaching.offer.weekdays, [3, 6]);
});

test('coaching dates are anchored to India, including the UTC date boundary', () => {
    assert.equal(coaching.dateKey(new Date('2026-10-13T20:00:00Z')), '2026-10-14');
    const dates = coaching.startDates(new Date('2026-10-13T20:00:00Z'));
    assert.deepEqual(dates.map(day => day.key), ['2026-10-14', '2026-10-17', '2026-10-21', '2026-10-24']);
    assert.ok(dates.every(day => [3, 6].includes(day.dow)));
    assert.equal(coaching.startDates(new Date('2026-10-15T00:00:00Z'))[0].key, '2026-10-17');
    assert.throws(() => coaching.dateKey(new Date('invalid')), RangeError);
    assert.throws(() => coaching.addDays('2026-02-30', 1), RangeError);
});

test('four weeks contain exactly four Wednesday and four Saturday sessions across calendar boundaries', () => {
    for (const [start, end] of [
        ['2026-10-14', '2026-11-07'],
        ['2026-10-17', '2026-11-11'],
        ['2026-12-30', '2027-01-23'],
        ['2028-02-09', '2028-03-04'],
    ]) {
        const plan = coaching.schedule(booking(start));
        assert.equal(plan.endDate, end);
        assert.equal(new Date(plan.periodEndDate) - new Date(plan.startDate), 27 * 86400000);
        assert.equal(plan.days, 28);
        assert.equal(plan.weeks, 4);
        assert.equal(plan.sessionCount, 8);
        assert.equal(plan.sessions.length, 8);
        assert.equal(plan.minutesPerCall, 30);
        assert.equal(plan.sessions.filter(session => new Date(session.start).getUTCDay() === 3).length, 4);
        assert.equal(plan.sessions.filter(session => new Date(session.start).getUTCDay() === 6).length, 4);
        assert.ok(plan.sessions.every(session => Date.parse(session.end) - Date.parse(session.start) === 30 * 60000));
        assert.ok(plan.sessions.every(session => session.date >= start && session.date <= plan.periodEndDate));
        assert.equal(new Set(plan.sessions.map(session => session.start)).size, 8);
    }
});

test('only Wednesday/Saturday evening slots are bookable and every slot lasts thirty minutes', () => {
    const today = coaching.slots('2026-10-14', new Date('2026-10-14T12:00:00Z'));
    assert.equal(today[0].minutes, 18 * 60);
    assert.equal(today.at(-1).minutes, 22 * 60 + 30);
    const weekend = coaching.slots('2026-10-17', now);
    assert.equal(weekend.length, 12);
    assert.equal(weekend[0].minutes, 17 * 60);
    assert.ok(weekend.every(slot => slot.minutes % 30 === 0));
    assert.equal(coaching.slots('2026-10-14', new Date('2026-10-14T17:00:00Z')).length, 0);
    for (const date of ['2026-10-13', '2026-10-15', '2026-10-16', '2026-10-18']) {
        assert.throws(() => coaching.slots(date, now), /Wednesday or Saturday/);
    }
    assert.throws(() => coaching.slots('2026-10-12', now), RangeError);
    assert.throws(() => coaching.slots('2026-10-27', now), RangeError);
});

test('payment-time validation rejects stale, missing, altered and nonaligned selections', () => {
    assert.equal(coaching.assertBookable(booking(), now).startDate, '2026-10-14');
    for (const change of [
        { slotMinutes: null }, { slotMinutes: 17 * 60 + 10 }, { slotMinutes: 9 * 60 },
        { time: 'not a slot' }, { price: 1 }, { duration: 20 }, { duration: 60 },
        { dateRaw: '2026-02-30' }, { dateRaw: '2026-10-15' },
    ]) assert.throws(() => coaching.assertBookable({ ...booking(), ...change }, now), RangeError);
    assert.throws(() => coaching.assertBookable(booking(), new Date('2026-10-14T12:00:00Z')), /passed/);
});

test('weekly calendar expands to the same eight thirty-minute sessions as the booking preview', () => {
    const parseStamp = value => new Date(Date.UTC(Number(value.slice(0, 4)), Number(value.slice(4, 6)) - 1,
        Number(value.slice(6, 8)), Number(value.slice(9, 11)), Number(value.slice(11, 13)), Number(value.slice(13, 15))));
    for (const start of ['2026-10-14', '2026-10-17', '2026-12-30', '2028-02-09']) {
        for (const minutes of [17 * 60, 19 * 60 + 30, 22 * 60 + 30]) {
            const input = booking(start, minutes);
            const calendar = coaching.calendar(input, now).replace(/\r\n /g, '');
            const rule = Object.fromEntries(calendar.match(/^RRULE:(.+)\r?$/m)[1].trim().split(';').map(part => part.split('=')));
            assert.deepEqual(rule, { FREQ: 'WEEKLY', INTERVAL: '1', BYDAY: 'WE,SA', COUNT: '8', WKST: 'MO' });
            const first = parseStamp(calendar.match(/^DTSTART:(.+)\r?$/m)[1].trim());
            const finish = parseStamp(calendar.match(/^DTEND:(.+)\r?$/m)[1].trim());
            assert.equal(finish - first, 30 * 60000);
            const actual = [];
            for (let day = 0; actual.length < Number(rule.COUNT) && day < 40; day++) {
                const candidate = new Date(first.getTime() + day * 86400000);
                if ([3, 6].includes(candidate.getUTCDay())) actual.push(candidate.toISOString());
            }
            assert.deepEqual(actual, coaching.schedule(input).sessions.map(session => session.start));
        }
    }
});

test('calendar retains stable UIDs, safe text and the new package terms', () => {
    const input = booking();
    input.userName = 'Learner, One; Two\nBEGIN:VEVENT';
    input.userMsg = 'Review \u{1F680} '.repeat(40);
    const calendar = coaching.calendar(input, now);
    const unfolded = calendar.replace(/\r\n /g, '');
    assert.equal((calendar.match(/^BEGIN:VEVENT\r?$/gm) || []).length, 1);
    assert.equal((calendar.match(/^RRULE:/gm) || []).length, 1);
    assert.ok(calendar.includes('RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=WE,SA;COUNT=8;WKST=MO\r\n'));
    assert.ok(calendar.includes('DTSTART:20261014T113000Z'));
    assert.ok(calendar.includes('DTEND:20261014T120000Z'));
    assert.ok(unfolded.includes('Learner\\, One\\; Two\\nBEGIN:VEVENT'));
    assert.ok(unfolded.includes('INR 1\\,999 total\\, one payment'));
    assert.ok(unfolded.includes('30 minutes each'));
    assert.ok(unfolded.includes('Wednesdays and Saturdays'));
    assert.ok(!unfolded.includes('FREQ=DAILY'));
    for (const line of calendar.trimEnd().split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75);
    assert.equal(calendar.match(/^UID:.+$/m)[0], coaching.calendar(input, new Date('2026-10-13T13:00:00Z')).match(/^UID:.+$/m)[0]);
    assert.throws(() => coaching.calendar({ ...input, paymentId: '' }, now), /reference/);
});

test('Teams deep link is explicitly the first call with correct IST-to-UTC conversion', () => {
    const url = new URL(coaching.teamsUrl(booking()));
    assert.equal(url.origin, 'https://teams.microsoft.com');
    assert.equal(url.searchParams.get('startTime'), '2026-10-14T11:30:00.000Z');
    assert.equal(url.searchParams.get('endTime'), '2026-10-14T12:00:00.000Z');
    assert.match(url.searchParams.get('content'), /first session only/);
    assert.match(url.searchParams.get('content'), /8 sessions over 4 weeks/);
    assert.match(url.searchParams.get('content'), /Wednesdays and Saturdays/);
    assert.match(url.searchParams.get('subject'), /first session/);
});

test('existing offerings retain their prices and the site helper describes the new offer accurately', () => {
    for (const invocation of [
        "openBooking('roadmap','Company-Specific Interview Roadmap',99,0)",
        "openBooking('career','Career Guidance (VC)',299,60)",
        "openBooking('mock','Mock Interview (VC)',499,60)",
        "openBooking('sd_mock','Mock System Design Interview (VC)',699,60)",
    ]) assert.ok(html.includes(invocation), invocation);
    const response = JSON.stringify(assistant.answer('What is personalized coaching for 1999?'));
    assert.match(response, /1,999 total/);
    assert.match(response, /4 weeks with 8 dedicated/);
    assert.match(response, /30-minute session on Wednesday evening/);
    assert.match(response, /30-minute session on Saturday evening/);
    assert.match(response, /personalized-coaching/);
    assert.match(response, /no automatic renewal/);
});
