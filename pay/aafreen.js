/* Checkout relay for aafreennaaz.github.io. Razorpay only accepts payments started on this account's
   approved website, so her site sends the booking here and gets the customer back with the payment ID. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else api.start(root);
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';
    const KEY = 'rzp_live_SdMpxrq9I6XhNj';
    const RETURN = 'https://aafreennaaz.github.io/';
    const SESSIONS = Object.freeze({
        accent: ['Learn Accent (VC)', 499, 60],
        chat: ['Quick Chat', 99, 15],
        keynote: ['Keynote Speaking Engagement', 1999, 0],
        leadership: ['Leadership Coaching (VC)', 249, 30],
        presentation: ['Presentation Review (VC)', 499, 60],
        publicspeaking: ['Public Speaking (VC)', 249, 30],
        speaking: ['Speaking Coaching (VC)', 499, 60],
        training: ['Corporate Training Program', 3999, 0],
    });
    const text = (value, max) => typeof value === 'string' && value.trim().length <= max ? value.trim() : null;

    function parse(hash) {
        let data;
        try { data = JSON.parse(decodeURIComponent(String(hash || '').replace(/^#?b=/, ''))); } catch { return null; }
        const session = data && SESSIONS[data.type];
        if (!session) return null;
        const booking = {
            type: data.type, name: session[0], price: session[1], duration: session[2],
            date: text(data.date, 40), time: text(data.time, 40), userName: text(data.userName, 100),
            userEmail: text(data.userEmail, 254), userPhone: text(data.userPhone, 30), userMsg: text(data.userMsg || '', 1000),
        };
        if (!booking.date || !booking.time || !booking.userName || !booking.userPhone || booking.userMsg === null) return null;
        if (!booking.userEmail || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(booking.userEmail)) return null;
        return booking;
    }

    const returnUrl = (paymentId, booking) => RETURN + '#paid=' + encodeURIComponent(paymentId) + '&b=' + encodeURIComponent(JSON.stringify(booking));

    function options(booking, onPaid) {
        return {
            key: KEY, amount: booking.price * 100, currency: 'INR',
            name: 'Aafreen Naaz',
            description: booking.name + (booking.duration ? ' (' + booking.duration + ' min)' : '') + ' — ' + booking.date + ' ' + booking.time,
            image: 'https://aafreennaaz.github.io/profile.jpg',
            prefill: { name: booking.userName, email: booking.userEmail, contact: booking.userPhone },
            theme: { color: '#ec4899' },
            handler: response => onPaid(response.razorpay_payment_id),
            notes: { site_id: 'aafreen-naaz', product_id: booking.type, session: booking.name, date: booking.date, time: booking.time,
                customer_name: booking.userName, customer_email: booking.userEmail },
        };
    }

    function start(win) {
        const doc = win.document;
        const msg = doc.getElementById('msg');
        const booking = parse(win.location.hash);
        if (!booking) { msg.textContent = 'This payment link is incomplete. Please go back and book again.'; return; }
        const rows = [['Session', booking.name], ...(booking.duration ? [['Duration', booking.duration + ' mins']] : []),
            ['Date', booking.date], ['Time', booking.time], ['Name', booking.userName], ['Total', '₹' + booking.price]];
        const summary = doc.getElementById('summary');
        for (const [label, value] of rows) {
            const row = doc.createElement('div');
            row.className = 'row' + (label === 'Total' ? ' total' : '');
            for (const part of [label, value]) { const span = doc.createElement('span'); span.textContent = part; row.append(span); }
            summary.append(row);
        }
        const button = doc.getElementById('payBtn');
        button.textContent = 'Pay ₹' + booking.price;
        button.hidden = false;
        const pay = () => {
            if (typeof win.Razorpay !== 'function') { msg.textContent = 'Secure checkout could not load. Please refresh this page.'; return; }
            msg.textContent = '';
            const checkout = new win.Razorpay(options(booking, paymentId => {
                if (!/^pay_[A-Za-z0-9]{6,40}$/.test(paymentId || '')) { msg.textContent = 'Payment reference missing. Contact Aafreen before paying again.'; return; }
                button.disabled = true;
                msg.style.color = '#15803d';
                msg.textContent = 'Payment successful (' + paymentId + '). Returning to Aafreen\'s website…';
                win.location.replace(returnUrl(paymentId, booking));
            }));
            checkout.on('payment.failed', response => { msg.textContent = 'Payment failed: ' + (response?.error?.description || 'please try again') + '.'; });
            checkout.open();
        };
        button.addEventListener('click', pay);
        pay();
    }

    return { SESSIONS, parse, returnUrl, options, start };
});
