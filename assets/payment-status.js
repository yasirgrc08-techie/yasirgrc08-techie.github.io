/* Shared post-payment confirmation: a status screen that stays until the buyer acknowledges it,
   plus confirmation emails to the buyer and to the owner. */
(function (root, factory) {
    const api = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PaymentStatus = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
    'use strict';
    const STORE_KEY = 'yas_payment_status_v1';
    const EMAIL = Object.freeze({ publicKey: '97FdG6E2hT9AYtA_4', serviceId: 'service_phdrjfp', templateId: 'template_k2ysz6k', owner: 'yasir.grc08@gmail.com' });
    const SDK_URL = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';
    const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
    let sdkPromise = null;
    let current = null;

    const validPayment = id => /^pay_[A-Za-z0-9]{6,40}$/.test(id || '');
    const validEmail = value => typeof value === 'string' && value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value.trim());
    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
    const storage = () => { try { return root.localStorage || null; } catch { return null; } };

    function readAll() {
        try {
            const list = JSON.parse(storage()?.getItem(STORE_KEY) || '[]');
            return Array.isArray(list) ? list.filter(item => item && validPayment(item.paymentId) && Date.now() - Date.parse(item.createdAt) < MAX_AGE_MS) : [];
        } catch { return []; }
    }
    function writeAll(list) { try { storage()?.setItem(STORE_KEY, JSON.stringify(list.slice(-10))); } catch {} }
    function save(status) { writeAll(readAll().filter(item => item.paymentId !== status.paymentId).concat(status)); }
    function forget(paymentId) { writeAll(readAll().filter(item => item.paymentId !== paymentId)); }

    function formatWhen(iso) {
        const date = new Date(iso);
        try { return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) + ' IST'; }
        catch { return date.toString(); }
    }

    function loadSdk() {
        if (root.emailjs?.send) return Promise.resolve(root.emailjs);
        if (sdkPromise) return sdkPromise;
        sdkPromise = new Promise((resolve, reject) => {
            if (!root.document) { reject(new Error('Email service unavailable')); return; }
            const script = root.document.createElement('script');
            const timer = setTimeout(() => { script.remove(); reject(new Error('Email service timed out')); }, 20000);
            script.src = SDK_URL;
            script.onload = () => { clearTimeout(timer); root.emailjs?.send ? resolve(root.emailjs) : reject(new Error('Email service did not start')); };
            script.onerror = () => { clearTimeout(timer); reject(new Error('Email service could not load')); };
            root.document.head.append(script);
        }).catch(error => { sdkPromise = null; throw error; });
        return sdkPromise;
    }

    function customerMessage(status) {
        const lines = [
            'Hi ' + (status.name || 'there') + ',',
            '',
            status.kind === 'booking'
                ? 'Your booking is confirmed. Thank you for choosing a session with Yasir Arafat Sharfi.'
                : 'Your purchase is confirmed. Thank you for buying ' + status.product + '.',
            '',
            ...(status.details || []).map(([label, value]) => label + ': ' + value),
            ...(status.accessCode ? ['Access code: ' + status.accessCode] : []),
            ...(status.accessLink ? ['Open on any device or browser: ' + status.accessLink] : []),
            '',
            ...(status.nextSteps?.length ? ['What happens next:', ...status.nextSteps.map((step, index) => (index + 1) + '. ' + step), ''] : []),
            'Amount paid: ' + status.amount,
            'Payment ID: ' + status.paymentId,
            'Date: ' + formatWhen(status.createdAt),
            '',
            'Keep this email as your receipt. Reply to this email or write to ' + EMAIL.owner + ' if you need any help.',
            '',
            'Yasir Arafat Sharfi'
        ];
        return lines.join('\n');
    }

    async function sendEmails(status, ownerParams) {
        const emailjs = await loadSdk();
        try { emailjs.init(EMAIL.publicKey); } catch {}
        const when = new Date(status.createdAt);
        const base = {
            date: when.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }),
            time: when.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }),
            name: status.name || status.email, email: status.email, phone: status.phone || 'N/A',
            amount: status.amount, payment_id: status.paymentId, duration: status.duration || 'N/A'
        };
        const customer = emailjs.send(EMAIL.serviceId, EMAIL.templateId, {
            ...base,
            session: (status.kind === 'booking' ? 'Booking confirmed: ' : 'Purchase confirmed: ') + status.product,
            message: customerMessage(status),
            to_email: status.email,
            reply_to: EMAIL.owner
        });
        const owner = ownerParams ? emailjs.send(EMAIL.serviceId, EMAIL.templateId, { ...base, ...ownerParams, to_email: EMAIL.owner, reply_to: status.email }).catch(() => null) : Promise.resolve(null);
        await customer;
        await owner;
    }

    function styles() {
        if (root.document.getElementById('paymentStatusStyles')) return;
        const style = root.document.createElement('style');
        style.id = 'paymentStatusStyles';
        style.textContent = `
.ps-backdrop{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:radial-gradient(circle at 20% 10%,rgba(124,58,237,.55),transparent 55%),radial-gradient(circle at 90% 90%,rgba(13,148,136,.5),transparent 55%),rgba(8,10,25,.82);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:psFade .25s ease}
.ps-card{width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:22px;background:#fff;color:#1e1b4b;box-shadow:0 40px 90px -30px rgba(0,0,0,.7);font-family:Inter,Manrope,system-ui,sans-serif;animation:psRise .35s cubic-bezier(.2,.8,.2,1)}
.ps-top{padding:26px 26px 20px;text-align:center;color:#fff;background:linear-gradient(135deg,#16a34a,#0d9488 55%,#4f46e5);border-radius:22px 22px 0 0;position:relative;overflow:hidden}
.ps-top::after{content:"";position:absolute;inset:auto -40px -60px auto;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.12)}
.ps-check{width:66px;height:66px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:#fff;color:#16a34a;font-size:36px;font-weight:900;box-shadow:0 0 0 8px rgba(255,255,255,.25);animation:psPop .5s .1s both cubic-bezier(.2,1.4,.4,1)}
.ps-top h2{margin:0 0 4px;font-size:1.45rem;line-height:1.25}
.ps-top p{margin:0;opacity:.95;font-size:.95rem}
.ps-body{padding:20px 24px 8px}
.ps-rows{display:grid;gap:8px;margin:0 0 14px}
.ps-row{display:flex;justify-content:space-between;gap:14px;padding:10px 14px;border-radius:12px;background:linear-gradient(90deg,#f5f3ff,#ecfeff);font-size:.9rem}
.ps-row span:first-child{color:#5b5b7a;font-weight:600}
.ps-row span:last-child{font-weight:700;text-align:right;overflow-wrap:anywhere}
.ps-code{margin:6px 0 14px;padding:14px;border-radius:14px;border:2px dashed #7c3aed;background:#faf5ff;text-align:center}
.ps-code b{display:block;font:800 1.35rem/1.3 'JetBrains Mono',Consolas,monospace;letter-spacing:.06em;color:#6d28d9}
.ps-code small{color:#5b5b7a}
.ps-steps{margin:0 0 14px;padding:0;list-style:none;counter-reset:ps}
.ps-steps li{counter-increment:ps;position:relative;padding:4px 0 10px 40px;font-size:.9rem;color:#33335a}
.ps-steps li::before{content:counter(ps);position:absolute;left:0;top:2px;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:800;font-size:.8rem;background:linear-gradient(135deg,#7c3aed,#0d9488)}
.ps-email{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:12px;font-size:.88rem;margin:0 0 14px}
.ps-email[data-state=sending]{background:#eff6ff;color:#1e40af}
.ps-email[data-state=sent]{background:#ecfdf5;color:#065f46}
.ps-email[data-state=failed]{background:#fff7ed;color:#9a3412}
.ps-email a{color:inherit;font-weight:700}
.ps-dot{flex:0 0 auto;width:10px;height:10px;margin-top:5px;border-radius:50%;background:currentColor}
.ps-email[data-state=sending] .ps-dot{animation:psPulse 1s infinite}
.ps-actions{display:flex;flex-wrap:wrap;gap:10px;padding:6px 24px 24px}
.ps-actions button,.ps-actions a{flex:1 1 160px;min-height:48px;border-radius:999px;border:0;font:700 .95rem Inter,system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;padding:10px 18px}
.ps-ok{background:linear-gradient(135deg,#4f46e5,#0d9488);color:#fff;box-shadow:0 12px 24px -12px #4f46e5}
.ps-return{background:#f1f5f9;color:#1e1b4b}
.ps-extra{background:#fff7ed;color:#9a3412;border:1px solid #fed7aa!important}
.ps-note{padding:0 24px 18px;margin:-10px 0 0;font-size:.78rem;color:#6b6b80;text-align:center}
@keyframes psFade{from{opacity:0}}@keyframes psRise{from{opacity:0;transform:translateY(24px) scale(.97)}}@keyframes psPop{from{transform:scale(0)}}@keyframes psPulse{50%{opacity:.3}}
@media (prefers-reduced-motion:reduce){.ps-backdrop,.ps-card,.ps-check{animation:none}}
@media print{.ps-backdrop{display:none}}`;
        root.document.head.append(style);
    }

    function emailLine(status) {
        if (status.emailState === 'sent') return `<div class="ps-email" data-state="sent"><span class="ps-dot"></span><span>Confirmation email sent to <b>${esc(status.email)}</b>. Check your inbox and spam folder.</span></div>`;
        if (status.emailState === 'failed') {
            const subject = encodeURIComponent('Payment confirmation needed: ' + status.paymentId);
            const body = encodeURIComponent('Hi Yasir,\n\nI paid for ' + status.product + ' (' + status.amount + ').\nPayment ID: ' + status.paymentId + '\nEmail: ' + status.email + '\n\nPlease send my confirmation.');
            return `<div class="ps-email" data-state="failed"><span class="ps-dot"></span><span>Your payment is confirmed, but the confirmation email could not be sent right now. Please take a screenshot of this screen or <a href="mailto:${EMAIL.owner}?subject=${subject}&body=${body}">email Yasir</a> with your payment ID.</span></div>`;
        }
        return `<div class="ps-email" data-state="sending"><span class="ps-dot"></span><span>Sending your confirmation email to <b>${esc(status.email)}</b>...</span></div>`;
    }

    function render(status) {
        if (!root.document?.body) return;
        styles();
        root.document.getElementById('paymentStatus')?.remove();
        const wrap = root.document.createElement('div');
        wrap.id = 'paymentStatus';
        wrap.className = 'ps-backdrop';
        wrap.setAttribute('role', 'alertdialog');
        wrap.setAttribute('aria-modal', 'true');
        wrap.setAttribute('aria-labelledby', 'psTitle');
        wrap.setAttribute('aria-describedby', 'psSummary');
        const rows = [['Item', status.product], ...(status.details || []), ['Amount paid', status.amount], ['Payment ID', status.paymentId], ['Date', formatWhen(status.createdAt)]];
        const extras = (status.actions || []).map((action, index) => action.href
            ? `<a class="ps-extra" href="${esc(action.href)}" data-ps-action="${index}"${action.newTab ? ' target="_blank" rel="noopener"' : ''}>${esc(action.label)}</a>`
            : `<button type="button" class="ps-extra" data-ps-action="${index}">${esc(action.label)}</button>`).join('');
        wrap.innerHTML = `<div class="ps-card">
<div class="ps-top"><div class="ps-check" aria-hidden="true">&#10003;</div><h2 id="psTitle">${esc(status.kind === 'booking' ? 'Booking confirmed!' : 'Payment successful!')}</h2><p id="psSummary">${esc(status.kind === 'booking' ? 'Your session is booked and your payment is received.' : 'Your purchase is complete and unlocked.')}</p></div>
<div class="ps-body"><div class="ps-rows">${rows.map(([label, value]) => `<div class="ps-row"><span>${esc(label)}</span><span>${esc(value)}</span></div>`).join('')}</div>
${status.accessCode ? `<div class="ps-code"><small>Your access code (works on any device)</small><b>${esc(status.accessCode)}</b><small>Also sent to your email. Keep it safe.</small></div>` : ''}
${status.nextSteps?.length ? `<ol class="ps-steps">${status.nextSteps.map(step => `<li>${esc(step)}</li>`).join('')}</ol>` : ''}
<div id="psEmail">${emailLine(status)}</div></div>
<div class="ps-actions">${extras}<button type="button" class="ps-return" data-ps="return">${esc(status.returnLabel || 'Return to page')}</button><button type="button" class="ps-ok" data-ps="ok">OK, got it</button></div>
<p class="ps-note">This message stays until you tap OK or Return.</p></div>`;
        wrap.addEventListener('click', event => {
            const close = event.target.closest('[data-ps]');
            if (close) { acknowledge(status.paymentId, close.dataset.ps); return; }
            const action = event.target.closest('[data-ps-action]');
            if (action) {
                const handler = status.actions?.[Number(action.dataset.psAction)]?.onClick;
                if (typeof handler === 'function') { event.preventDefault(); try { handler(); } catch {} }
            }
        });
        wrap.addEventListener('keydown', event => {
            if (event.key === 'Escape') { event.preventDefault(); return; }
            if (event.key !== 'Tab') return;
            const focusable = [...wrap.querySelectorAll('button,a[href]')];
            const first = focusable[0], last = focusable[focusable.length - 1];
            if (event.shiftKey && root.document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && root.document.activeElement === last) { event.preventDefault(); first.focus(); }
        });
        root.document.body.append(wrap);
        root.document.documentElement.style.overflow = 'hidden';
        wrap.querySelector('.ps-ok').focus({ preventScroll: true });
        wrap.querySelector('.ps-card').scrollTop = 0;
    }

    function updateEmail(status) {
        const target = root.document?.getElementById('psEmail');
        if (target && current?.paymentId === status.paymentId) target.innerHTML = emailLine(status);
    }

    function acknowledge(paymentId, how) {
        forget(paymentId);
        const status = current;
        root.document?.getElementById('paymentStatus')?.remove();
        if (root.document) root.document.documentElement.style.overflow = '';
        current = null;
        try { status?.onClose?.(how); } catch {}
        const next = readAll().at(-1);
        if (next) show(next, { resume: true });
    }

    function deliver(status, ownerParams) {
        if (!validEmail(status.email)) { status.emailState = 'failed'; save(status); updateEmail(status); return Promise.resolve(false); }
        return sendEmails(status, ownerParams).then(() => {
            status.emailState = 'sent';
            if (readAll().some(item => item.paymentId === status.paymentId)) save(status);
            updateEmail(status);
            return true;
        }).catch(() => {
            status.emailState = 'failed';
            if (readAll().some(item => item.paymentId === status.paymentId)) save(status);
            updateEmail(status);
            return false;
        });
    }

    /* show({ kind: 'purchase'|'booking', product, amount, paymentId, email, name, phone, details: [[label, value]],
              accessCode, accessLink, nextSteps: [], actions: [{label, href|onClick}], ownerEmail: {session, message, ...}, returnLabel, onClose }) */
    function show(input, { resume = false } = {}) {
        if (!validPayment(input?.paymentId)) return null;
        const status = {
            kind: input.kind === 'booking' ? 'booking' : 'purchase', product: String(input.product || 'Your order'), amount: String(input.amount || ''),
            paymentId: input.paymentId, email: String(input.email || '').trim(), name: input.name ? String(input.name) : '', phone: input.phone ? String(input.phone) : '',
            duration: input.duration ? String(input.duration) : '', details: (input.details || []).filter(row => row && row[1]).map(([a, b]) => [String(a), String(b)]),
            accessCode: input.accessCode ? String(input.accessCode) : '', accessLink: input.accessLink ? String(input.accessLink) : '',
            nextSteps: (input.nextSteps || []).map(String), returnLabel: input.returnLabel ? String(input.returnLabel) : '',
            createdAt: input.createdAt || new Date().toISOString(), emailState: input.emailState || 'sending', ownerEmail: input.ownerEmail || null,
            emailAttempts: Number(input.emailAttempts) || 0
        };
        const live = { ...status, actions: input.actions || [], onClose: input.onClose };
        save(status);
        current = live;
        render(live);
        if (status.emailState === 'sending' && status.emailAttempts < 2) {
            status.emailAttempts += 1;
            save(status);
            deliver(status, status.ownerEmail);
        } else if (status.emailState === 'sending') {
            status.emailState = 'failed';
            save(status);
            updateEmail(status);
        }
        return live;
    }

    function resumePending() {
        const pending = readAll().at(-1);
        if (pending && !current) show(pending, { resume: true });
    }
    if (root.document) {
        if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', resumePending);
        else setTimeout(resumePending, 0);
    }

    function isInAppBrowser(ua = root.navigator?.userAgent || '') {
        return /Instagram|FBAN|FBAV|FB_IAB|Line\/|LinkedInApp|Snapchat|Twitter|; wv\)/i.test(ua);
    }

    return { show, acknowledge, pending: readAll, isInAppBrowser, customerMessage, config: EMAIL };
});
