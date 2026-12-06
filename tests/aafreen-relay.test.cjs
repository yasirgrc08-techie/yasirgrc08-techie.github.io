const test = require('node:test');
const assert = require('node:assert/strict');
const relay = require('../pay/aafreen.js');

const booking = { type: 'chat', date: 'Mon, 7 Dec 2026', time: '5:00 PM – 5:15 PM', userName: 'Zainab', userEmail: 'z@example.com', userPhone: '+96599313153', userMsg: 'Hi' };
const hash = value => '#b=' + encodeURIComponent(JSON.stringify(value));

test('prices and session names always come from the whitelist, never from the link', () => {
    const parsed = relay.parse(hash({ ...booking, price: 1, name: 'Anything', duration: 999 }));
    assert.equal(parsed.price, 99);
    assert.equal(parsed.name, 'Quick Chat');
    assert.equal(parsed.duration, 15);
    const options = relay.options(parsed, () => {});
    assert.equal(options.amount, 9900);
    assert.equal(options.name, 'Aafreen Naaz');
    assert.equal(options.notes.site_id, 'aafreen-naaz');
    assert.equal(options.notes.product_id, 'chat');
    assert.equal(relay.options(relay.parse(hash({ ...booking, type: 'training' })), () => {}).amount, 399900);
});

test('unknown sessions and incomplete or malformed bookings are rejected', () => {
    assert.equal(relay.parse(hash({ ...booking, type: 'free' })), null);
    assert.equal(relay.parse(hash({ ...booking, userEmail: 'not-an-email' })), null);
    assert.equal(relay.parse(hash({ ...booking, date: '' })), null);
    assert.equal(relay.parse(hash({ ...booking, userMsg: 'x'.repeat(1001) })), null);
    assert.equal(relay.parse('#b=%7Bbroken'), null);
    assert.equal(relay.parse(''), null);
});

test('the return link carries the payment ID and booking back to Aafreen\'s site only', () => {
    const parsed = relay.parse(hash(booking));
    const url = new URL(relay.returnUrl('pay_U8iiSmt617jeZy', parsed));
    assert.equal(url.origin, 'https://aafreennaaz.github.io');
    const params = new URLSearchParams(url.hash.slice(1));
    assert.equal(params.get('paid'), 'pay_U8iiSmt617jeZy');
    assert.deepEqual(JSON.parse(params.get('b')), parsed);
});

test('every session on Aafreen\'s site has a whitelisted price', () => {
    const fs = require('node:fs');
    const file = 'C:\\Users\\yasirsharfi\\aafreennaaz.github.io\\index.html';
    if (!fs.existsSync(file)) return;
    const html = fs.readFileSync(file, 'utf8');
    const offers = [...html.matchAll(/openBooking\('(\w+)','([^']+)',(\d+),(\d+)\)/g)];
    assert.ok(offers.length >= 8);
    for (const [, type, name, price, duration] of offers) assert.deepEqual(relay.SESSIONS[type], [name, Number(price), Number(duration)], type);
});
