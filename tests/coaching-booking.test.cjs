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
    assert.ok(cards[8].includes('30 consecutive days'));
    assert.ok(cards[8].includes('20-minute daily'));
    assert.ok(cards[8].includes('&#8377;1,999'));
    assert.ok(cards[8].includes("openBooking('coaching','Personalized End-to-End Coaching',1999,20)"));
    for (const claim of ['class="original"', 'session-rating', 'popular']) assert.ok(!cards[8].includes(claim));
    assert.equal(coaching.offer.price * 100, 199900);
    assert.equal(coaching.offer.days, 30);
    assert.equal(coaching.offer.duration, 20);
});

test('coaching dates are anchored to India, including the UTC date boundary', () => {
    assert.equal(coaching.dateKey(new Date('2026-10-13T20:00:00Z')), '2026-10-14');
    const dates = coaching.startDates(new Date('2026-10-13T20:00:00Z'));
    assert.equal(dates.length, 14);
    assert.equal(dates[0].key, '2026-10-14');
    assert.equal(dates.at(-1).key, '2026-10-27');
    assert.throws(() => coaching.dateKey(new Date('invalid')), RangeError);
    assert.throws(() => coaching.addDays('2026-02-30', 1), RangeError);
});

test('thirty consecutive calls end at start plus 29 days across months, years and leap days', () => {
    for (const [start, end] of [
        ['2026-10-14', '2026-11-12'],
        ['2026-12-20', '2027-01-18'],
        ['2028-01-31', '2028-02-29'],
        ['2027-01-31', '2027-03-01'],
    ]) {
        const plan = coaching.schedule(booking(start));
        assert.equal(plan.endDate, end);
        assert.equal(new Date(plan.endDate) - new Date(plan.startDate), 29 * 86400000);
        assert.equal(plan.days, 30);
        assert.equal(plan.minutesPerCall, 20);
    }
});

test('daily slots fit weekdays and weekends and exclude past starts, not whole future slots', () => {
    const today = coaching.slots('2026-10-13', now);
    assert.equal(today[0].minutes, 17 * 60 + 40);
    assert.equal(today.at(-1).minutes, 22 * 60 + 40);
    const weekend = coaching.slots('2026-10-17', now);
    assert.equal(weekend.length, 18);
    assert.equal(weekend[0].minutes, 17 * 60);
    assert.ok(weekend.every(slot => slot.minutes % 20 === 0));
    assert.equal(coaching.slots('2026-10-13', new Date('2026-10-13T17:10:00Z')).length, 0);
    assert.throws(() => coaching.slots('2026-10-12', now), RangeError);
    assert.throws(() => coaching.slots('2026-10-27', now), RangeError);
});

test('payment-time validation rejects stale, missing, altered and nonaligned selections', () => {
    assert.equal(coaching.assertBookable(booking(), now).startDate, '2026-10-14');
    for (const change of [
        { slotMinutes: null }, { slotMinutes: 17 * 60 + 10 }, { slotMinutes: 9 * 60 },
        { time: 'not a slot' }, { price: 1 }, { duration: 60 }, { dateRaw: '2026-02-30' },
    ]) assert.throws(() => coaching.assertBookable({ ...booking(), ...change }, now), RangeError);
    assert.throws(() => coaching.assertBookable(booking('2026-10-13'), now), /passed/);
});

test('calendar has exactly thirty daily occurrences, twenty-minute UTC instants and stable safe fields', () => {
    const input = booking();
    input.userName = 'Learner, One; Two\nBEGIN:VEVENT';
    input.userMsg = 'Review \u{1F680} '.repeat(40);
    const calendar = coaching.calendar(input, now);
    const unfolded = calendar.replace(/\r\n /g, '');
    assert.equal((calendar.match(/^BEGIN:VEVENT\r?$/gm) || []).length, 1);
    assert.equal((calendar.match(/^RRULE:/gm) || []).length, 1);
    assert.ok(calendar.includes('RRULE:FREQ=DAILY;COUNT=30\r\n'));
    assert.ok(calendar.includes('DTSTART:20261014T113000Z'));
    assert.ok(calendar.includes('DTEND:20261014T115000Z'));
    assert.ok(unfolded.includes('Learner\\, One\\; Two\\nBEGIN:VEVENT'));
    assert.ok(unfolded.includes('INR 1\\,999 total\\, one payment'));
    assert.ok(unfolded.includes('20 minutes each'));
    for (const line of calendar.trimEnd().split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75);
    assert.equal(calendar.match(/^UID:.+$/m)[0], coaching.calendar(input, new Date('2026-10-13T13:00:00Z')).match(/^UID:.+$/m)[0]);
    assert.throws(() => coaching.calendar({ ...input, paymentId: '' }, now), /reference/);
});

test('Teams deep link is explicitly the first call with correct IST-to-UTC conversion', () => {
    const url = new URL(coaching.teamsUrl(booking()));
    assert.equal(url.origin, 'https://teams.microsoft.com');
    assert.equal(url.searchParams.get('startTime'), '2026-10-14T11:30:00.000Z');
    assert.equal(url.searchParams.get('endTime'), '2026-10-14T11:50:00.000Z');
    assert.match(url.searchParams.get('content'), /first call only/);
    assert.match(url.searchParams.get('content'), /30 daily follow-ups/);
    assert.match(url.searchParams.get('subject'), /first follow-up/);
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
    assert.match(response, /30 consecutive daily 20-minute/);
    assert.match(response, /personalized-coaching/);
    assert.match(response, /no automatic renewal/);
});
