const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { OFFICIAL, officialUrl, guard } = require('../assets/official-site.js');

function fakeWindow(hostname, pathname = '/', hash = '') {
    const appended = [];
    const element = () => ({ id: '', style: {}, setAttribute() {}, append(...items) { this.children = (this.children || []).concat(items); } });
    const document = {
        readyState: 'complete',
        getElementById: id => appended.find(node => node.id === id) || null,
        createElement: element,
        body: { append: node => appended.push(node) },
    };
    return { location: { hostname, pathname, hash }, document, appended };
}

test('archived and proxied copies point back to the same page on the official site', () => {
    assert.equal(officialUrl({ pathname: '/web/20260920191621/https://yasirgrc08-techie.github.io/', hash: '#sessions' }), `https://${OFFICIAL}/#sessions`);
    assert.equal(officialUrl({ pathname: '/web/20261128060700id_/https://yasirgrc08-techie.github.io/sheets/dsa.html', hash: '' }), `https://${OFFICIAL}/sheets/dsa.html`);
    assert.equal(officialUrl({ pathname: '/sheets/course.html', hash: '' }), `https://${OFFICIAL}/sheets/course.html`);
});

test('the official site and local previews keep the real checkout', () => {
    for (const host of [OFFICIAL, 'localhost', '127.0.0.1']) {
        const win = fakeWindow(host);
        assert.equal(guard(win), false, host);
        assert.equal('Razorpay' in win, false, host);
        assert.equal(win.appended.length, 0, host);
    }
});

test('copies cannot open checkout and show one link to the official page instead', () => {
    for (const host of ['web.archive.org', 'yasirgrc08--techie-github-io.translate.goog', 'someone.github.io']) {
        const win = fakeWindow(host, '/web/20260920191621/https://yasirgrc08-techie.github.io/', '#sessions');
        assert.equal(guard(win), true, host);
        win.Razorpay = function Real() { throw new Error('real checkout must not load'); };
        const checkout = new win.Razorpay({ key: 'rzp_live_test' });
        checkout.on('payment.failed', () => {});
        checkout.open();
        assert.equal(win.appended.length, 1, host);
        const link = win.appended[0].children.find(node => typeof node === 'object');
        assert.equal(link.href, `https://${OFFICIAL}/#sessions`);
        assert.throws(() => Object.defineProperty(win, 'Razorpay', { value: () => {} }), TypeError);
    }
});

test('every page that loads Razorpay loads the guard first', () => {
    const root = path.join(__dirname, '..');
    for (const file of ['index.html', 'sheets/behavioral.html', 'sheets/course.html', 'sheets/dsa.html', 'sheets/system-design.html', 'cv-studio/index.html']) {
        const html = fs.readFileSync(path.join(root, file), 'utf8');
        const guardAt = html.search(/<script src="(\.\.\/)?assets\/official-site\.js/);
        assert.ok(guardAt > 0, file);
        const checkoutAt = html.indexOf('checkout.razorpay.com');
        assert.ok(checkoutAt === -1 || guardAt < checkoutAt, file);
        assert.ok(guardAt < html.indexOf('</head>'), file);
    }
});
