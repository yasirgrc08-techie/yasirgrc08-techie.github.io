(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.MonthlyCoaching = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const offer = Object.freeze({
        type: 'coaching',
        name: 'Personalized End-to-End Coaching',
        price: 1999,
        duration: 30,
        days: 28,
        weeks: 4,
        sessionCount: 8,
        weekdays: Object.freeze([3, 6]),
        productId: 'coaching-4-weeks',
        timeZone: 'Asia/Kolkata',
        scope: '8 sessions over 4 weeks / 30 minutes each',
    });
    const pad = value => String(value).padStart(2, '0');

    function parseDate(value) {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Choose a valid program start date.');
        const date = new Date(value + 'T00:00:00.000Z');
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new RangeError('Choose a valid program start date.');
        return date;
    }

    function addDays(value, count) {
        if (!Number.isSafeInteger(count)) throw new RangeError('Invalid program day count.');
        const date = parseDate(value);
        date.setUTCDate(date.getUTCDate() + count);
        return date.toISOString().slice(0, 10);
    }

    function dateKey(now = new Date()) {
        if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new RangeError('The current date is unavailable. Please reload before booking.');
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
            timeZone: offer.timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
        }).formatToParts(now).map(part => [part.type, part.value]));
        return parts.year + '-' + parts.month + '-' + parts.day;
    }

    function displayDate(value) {
        return new Intl.DateTimeFormat('en-GB', {
            timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
        }).format(parseDate(value));
    }

    function startDates(now = new Date()) {
        const today = dateKey(now);
        return Array.from({ length: 14 }, (_, index) => {
            const key = addDays(today, index);
            return { key, display: displayDate(key), dow: parseDate(key).getUTCDay() };
        }).filter(day => offer.weekdays.includes(day.dow));
    }

    function clock(minutes) {
        const hours = Math.floor(minutes / 60);
        return (hours % 12 || 12) + ':' + pad(minutes % 60) + (hours >= 12 ? ' PM' : ' AM');
    }

    function slotLabel(minutes) {
        return clock(minutes) + ' \u2013 ' + clock(minutes + offer.duration);
    }

    function firstStart(date, minutes) {
        if (!offer.weekdays.includes(parseDate(date).getUTCDay())) {
            throw new RangeError('Choose a Wednesday or Saturday for your first coaching session.');
        }
        if (!Number.isSafeInteger(minutes) || minutes < 17 * 60 || minutes > 23 * 60 - offer.duration || minutes % offer.duration !== 0) {
            throw new RangeError('Choose a 30-minute evening slot between 5 PM and 11 PM IST.');
        }
        return new Date(date + 'T' + pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60) + ':00+05:30');
    }

    function slots(date, now = new Date()) {
        const today = dateKey(now);
        parseDate(date);
        if (date < today || date > addDays(today, 13)) throw new RangeError('Choose a program start within the next 14 days.');
        const result = [];
        for (let minutes = 17 * 60; minutes <= 23 * 60 - offer.duration; minutes += offer.duration) {
            if (firstStart(date, minutes).getTime() > now.getTime()) result.push({ minutes, label: slotLabel(minutes) });
        }
        return result;
    }

    function schedule(booking) {
        if (booking.type !== offer.type || booking.price !== offer.price || booking.duration !== offer.duration) {
            throw new RangeError('The coaching offer has changed. Close this booking and select it again.');
        }
        const start = firstStart(booking.dateRaw, booking.slotMinutes);
        const time = slotLabel(booking.slotMinutes);
        if (booking.time !== time) throw new RangeError('Choose the Wednesday/Saturday coaching time again.');
        const sessions = Array.from({ length: offer.days }, (_, index) => addDays(booking.dateRaw, index))
            .filter(date => offer.weekdays.includes(parseDate(date).getUTCDay()))
            .map(date => {
                const starts = firstStart(date, booking.slotMinutes);
                return { date, start: starts.toISOString(), end: new Date(starts.getTime() + offer.duration * 60000).toISOString() };
            });
        if (sessions.length !== offer.sessionCount) throw new Error('The four-week coaching schedule must contain exactly eight sessions.');
        const endDate = sessions[sessions.length - 1].date;
        return {
            days: offer.days, weeks: offer.weeks, sessionCount: sessions.length, weekdays: [...offer.weekdays],
            productId: offer.productId, minutesPerCall: offer.duration, timeZone: offer.timeZone,
            startDate: booking.dateRaw, endDate, slotMinutes: booking.slotMinutes, time,
            periodEndDate: addDays(booking.dateRaw, offer.days - 1), sessions,
            dateRange: displayDate(booking.dateRaw) + ' to ' + displayDate(endDate),
            firstStart: start.toISOString(),
            firstEnd: new Date(start.getTime() + offer.duration * 60000).toISOString(),
        };
    }

    function assertBookable(booking, now = new Date()) {
        const plan = schedule(booking);
        if (!slots(plan.startDate, now).some(slot => slot.minutes === plan.slotMinutes)) {
            throw new RangeError('That start time has passed. Choose a future Wednesday or Saturday evening slot.');
        }
        return plan;
    }

    function description(booking) {
        const plan = schedule(booking);
        return offer.name + ' | ' + offer.scope + ' | ' + plan.dateRange + ' | ' + plan.time + ' IST on Wednesdays and Saturdays | INR 1,999 total, one payment.';
    }

    const escapeICS = value => String(value).replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
    const stamp = value => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

    function foldLine(value) {
        const encoder = new TextEncoder();
        let line = '', size = 0;
        const lines = [];
        for (const character of value) {
            const bytes = encoder.encode(character).length;
            if (size + bytes > 75) { lines.push(line); line = ' '; size = 1; }
            line += character;
            size += bytes;
        }
        lines.push(line);
        return lines.join('\r\n');
    }

    function calendar(booking, now = new Date()) {
        const plan = schedule(booking);
        dateKey(now);
        if (!/^pay_[A-Za-z0-9]{6,40}$/.test(booking.paymentId || '')) throw new RangeError('A successful booking reference is required for this calendar.');
        const details = description(booking) + '\nBooked by: ' + booking.userName + '\nEmail: ' + booking.userEmail +
            '\nPhone: ' + booking.userPhone + '\nGoals: ' + (booking.userMsg || 'Not supplied') +
            '\nMeeting link: Yasir will coordinate it with you. This calendar does not create a Teams meeting.';
        return [
            'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//YasirSharfi//MonthlyCoaching//EN', 'CALSCALE:GREGORIAN',
            'BEGIN:VEVENT', 'UID:coaching-' + booking.paymentId + '@yasirgrc08-techie.github.io',
            'DTSTAMP:' + stamp(now), 'DTSTART:' + stamp(plan.firstStart), 'DTEND:' + stamp(plan.firstEnd),
            'RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=WE,SA;COUNT=8;WKST=MO',
            'SUMMARY:' + escapeICS(offer.name + ' - ' + booking.userName),
            'DESCRIPTION:' + escapeICS(details),
            'ORGANIZER;CN=Yasir Arafat Sharfi:mailto:yasir.grc08@gmail.com',
            'STATUS:CONFIRMED', 'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY',
            'DESCRIPTION:30-minute coaching session in 15 minutes', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
        ].map(foldLine).join('\r\n') + '\r\n';
    }

    function teamsUrl(booking) {
        const plan = schedule(booking);
        const parameters = new URLSearchParams({
            subject: offer.name + ' - first session - ' + booking.userName,
            startTime: plan.firstStart, endTime: plan.firstEnd, attendees: booking.userEmail,
            content: description(booking) + '\nThis link creates the first session only. Use the eight-session calendar file for the Wednesday and Saturday schedule.',
        });
        return 'https://teams.microsoft.com/l/meeting/new?' + parameters;
    }

    return { offer, addDays, dateKey, displayDate, startDates, slots, schedule, assertBookable, description, calendar, teamsUrl };
});
