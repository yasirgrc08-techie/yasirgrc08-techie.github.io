/* Razorpay only accepts payments from the registered website. Copies of these pages (web archives,
   translation proxies, clones) would start a checkout that is always blocked, so on any other host
   checkout is replaced with a pointer to the same page on the official site. */
(function (root) {
    'use strict';
    const OFFICIAL = 'yasirgrc08-techie.github.io';
    const LOCAL = ['localhost', '127.0.0.1', '[::1]', '::1'];

    function officialUrl(location) {
        let path = location.pathname || '/';
        const archived = /^\/web\/\d+[a-z_]*\/(?:https?:\/\/|https?:\/)?[^/]+(\/.*)?$/i.exec(path);
        if (archived) path = archived[1] || '/';
        return 'https://' + OFFICIAL + path + (location.hash || '');
    }

    function guard(win) {
        const host = String(win.location.hostname || '').toLowerCase();
        if (host === OFFICIAL || LOCAL.includes(host)) return false;
        const target = officialUrl(win.location);
        const doc = win.document;
        function notice() {
            if (!doc || doc.getElementById('officialSiteNotice')) return;
            const bar = doc.createElement('div');
            bar.id = 'officialSiteNotice';
            bar.setAttribute('role', 'alert');
            bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:12px 16px;background:#b91c1c;color:#fff;font:600 15px/1.4 system-ui,sans-serif;text-align:center;box-shadow:0 4px 18px rgba(0,0,0,.35)';
            bar.append('This is a copy of the site. Bookings and payments only work on the official website: ');
            const link = doc.createElement('a');
            link.href = target;
            link.textContent = OFFICIAL;
            link.style.cssText = 'color:#fff;text-decoration:underline;font-weight:800';
            bar.append(link);
            (doc.body || doc.documentElement).append(bar);
        }
        function Blocked() {
            notice();
            return { open: notice, on() {}, close() {} };
        }
        Object.defineProperty(win, 'Razorpay', { configurable: false, get: () => Blocked, set() {} });
        if (doc?.readyState === 'loading') doc.addEventListener('DOMContentLoaded', notice);
        else notice();
        return true;
    }

    const api = { OFFICIAL, officialUrl, guard };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else guard(root);
})(typeof window !== 'undefined' ? window : globalThis);
