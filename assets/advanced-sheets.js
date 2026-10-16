/* 2026 Advanced Edition renderer for the paid DSA, System Design (HLD + LLD) and Behavioral sheets. */
(function () {
    'use strict';
    const COMPANY_COLORS = {
        Google: '#4285f4', Microsoft: '#00a4ef', Amazon: '#ff9900', Meta: '#0866ff', Apple: '#c7ccd1', Netflix: '#e50914', Cisco: '#049fd9',
        Uber: '#e5e7eb', LinkedIn: '#0a66c2', Adobe: '#ff3b30', Salesforce: '#00a1e0', Oracle: '#f80000', Atlassian: '#2684ff', Flipkart: '#2874f0',
        Nvidia: '#76b900', Stripe: '#635bff', Bloomberg: '#f59e0b', 'Goldman Sachs': '#7399c6', Walmart: '#ffc220', Airbnb: '#ff5a5f', Intuit: '#236cff',
        PayPal: '#1f6fd6', Zomato: '#e23744', Swiggy: '#fc8019', Spotify: '#1db954', Twitter: '#1d9bf0', Snowflake: '#29b5e8', Databricks: '#ff3621',
        OpenAI: '#10a37f', Anthropic: '#d97757'
    };
    const DIFF_CLASS = { Medium: 'med', Hard: 'hard', 'Very Hard': 'vhard', 'Upper moderate': 'med', Advanced: 'hard', Expert: 'vhard', 'Mid-level': 'med', Senior: 'hard', 'Staff+': 'vhard' };
    const PY_KEYWORDS = 'def|class|return|if|elif|else|for|while|in|not|and|or|import|from|as|with|try|except|finally|raise|yield|lambda|None|True|False|self|pass|break|continue|global|nonlocal|is|del|assert|async|await';
    const PY_TOKEN = new RegExp('(#[^\\n]*)|("""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\')|\\b(' + PY_KEYWORDS + ')\\b|\\b(\\d+(?:\\.\\d+)?)\\b|\\b([A-Za-z_]\\w*)(?=\\()', 'g');

    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
    const slug = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-');

    function highlight(code) {
        let out = '', last = 0, match;
        PY_TOKEN.lastIndex = 0;
        while ((match = PY_TOKEN.exec(code))) {
            out += esc(code.slice(last, match.index));
            const cls = match[1] ? 'c' : match[2] ? 's' : match[3] ? 'k' : match[4] ? 'n' : 'f';
            out += `<span class="tok-${cls}">${esc(match[0])}</span>`;
            last = PY_TOKEN.lastIndex;
        }
        return out + esc(code.slice(last));
    }

    const chip = company => `<span class="adv-co" style="--co:${COMPANY_COLORS[company] || '#a78bfa'}">${esc(company)}</span>`;
    const list = (items, cls = '') => `<ul class="adv-list ${cls}">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;
    const steps = items => `<ol class="adv-steps">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ol>`;
    const block = (icon, title, body, tone = '') => `<section class="adv-block ${tone}"><h4><span class="adv-ico" aria-hidden="true">${icon}</span>${esc(title)}</h4>${body}</section>`;
    const codeBlock = (code, label) => `<div class="adv-code"><div class="adv-code-bar"><span class="adv-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(label)}</span><button type="button" class="adv-copy" data-copy>Copy</button></div><pre><code>${highlight(code)}</code></pre></div>`;
    const followUps = items => `<div class="adv-qa">${items.map(item => `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join('')}</div>`;
    const angle = text => block('&#127760;', '2026 angle', `<p>${esc(text)}</p>`, 'tone-angle');

    function dsaBody(r) {
        return [
            block('&#129513;', 'Problem', `<p>${esc(r.problem)}</p>`, 'tone-a'),
            block('&#128269;', 'Examples', `<div class="adv-examples">${r.examples.map(ex => `<div class="adv-example"><div><b>Input</b><code>${esc(ex.input)}</code></div><div><b>Output</b><code>${esc(ex.output)}</code></div><p>${esc(ex.why)}</p></div>`).join('')}</div>`, 'tone-b'),
            block('&#128034;', 'Brute force first', `<p>${esc(r.bruteForce)}</p>`, 'tone-c'),
            block('&#128161;', 'Key insight', `<p class="adv-insight">${esc(r.insight)}</p>`, 'tone-insight'),
            block('&#129692;', 'Step-by-step approach', steps(r.approach), 'tone-d'),
            block('&#128013;', 'Python solution (tested)', codeBlock(r.code, 'solution.py'), 'tone-code'),
            block('&#9201;', 'Complexity', `<div class="adv-cx"><span><b>Time</b>${esc(r.complexity.time)}</span><span><b>Space</b>${esc(r.complexity.space)}</span></div><p>${esc(r.complexity.why)}</p>`, 'tone-e'),
            block('&#129514;', 'Edge cases to test', list(r.edgeCases, 'adv-pills'), 'tone-b'),
            block('&#9888;&#65039;', 'Common pitfalls', list(r.pitfalls), 'tone-warn'),
            block('&#128640;', 'Interviewer follow-ups', followUps(r.followUps), 'tone-a'),
            angle(r.modernAngle)
        ].join('');
    }

    function hldBody(r) {
        return [
            block('&#127919;', 'Problem', `<p>${esc(r.problem)}</p>`, 'tone-a'),
            block('&#10067;', 'Clarify before designing', steps(r.clarify), 'tone-b'),
            `<div class="adv-two">${block('&#9989;', 'Functional requirements', list(r.functional), 'tone-c')}${block('&#9881;&#65039;', 'Non-functional targets', list(r.nonFunctional), 'tone-d')}</div>`,
            block('&#129518;', 'Back-of-envelope estimates', list(r.estimates, 'adv-calc'), 'tone-e'),
            block('&#128268;', 'API design', `<div class="adv-api">${r.api.map(a => `<code>${esc(a)}</code>`).join('')}</div>`, 'tone-a'),
            block('&#128452;&#65039;', 'Data model and storage', list(r.dataModel), 'tone-b'),
            block('&#127959;&#65039;', 'Architecture', `<pre class="adv-diagram">${esc(r.diagram)}</pre>`, 'tone-diagram'),
            block('&#128257;', 'Request and data flow', steps(r.flow), 'tone-c'),
            block('&#128300;', 'Deep dives: the hard parts', `<div class="adv-dives">${r.deepDives.map((d, i) => `<article class="adv-dive dive-${i % 4}"><h5>${esc(d.title)}</h5><p>${esc(d.detail)}</p></article>`).join('')}</div>`, 'tone-insight'),
            `<div class="adv-two">${block('&#128200;', 'Scaling', list(r.scaling), 'tone-d')}${block('&#128736;&#65039;', 'Failures and mitigations', list(r.failures), 'tone-warn')}</div>`,
            block('&#9878;&#65039;', 'Trade-offs to say out loud', list(r.tradeoffs), 'tone-e'),
            block('&#127908;', 'Likely follow-ups', followUps(r.followUps), 'tone-a'),
            block('&#128679;', 'Pitfalls', list(r.pitfalls), 'tone-warn'),
            angle(r.modernAngle)
        ].join('');
    }

    function lldBody(r) {
        return [
            block('&#127919;', 'Problem', `<p>${esc(r.problem)}</p>`, 'tone-a'),
            block('&#10067;', 'Clarify before coding', steps(r.clarify), 'tone-b'),
            block('&#9989;', 'Requirements', list(r.requirements), 'tone-c'),
            block('&#129521;', 'Core classes', `<div class="adv-classes">${r.classes.map((c, i) => `<article class="adv-class cls-${i % 5}"><h5>${esc(c.name)}</h5><p>${esc(c.role)}</p>${c.members.map(m => `<code>${esc(m)}</code>`).join('')}</article>`).join('')}</div>`, 'tone-d'),
            block('&#128506;&#65039;', 'Class diagram', `<pre class="adv-diagram">${esc(r.diagram)}</pre>`, 'tone-diagram'),
            block('&#129504;', 'Design patterns and why', `<div class="adv-patterns">${r.patterns.map(p => `<div><b>${esc(p.name)}</b><p>${esc(p.why)}</p></div>`).join('')}</div>`, 'tone-insight'),
            block('&#128257;', 'Key use-case flow', steps(r.flow), 'tone-e'),
            block('&#128013;', 'Runnable core (tested)', codeBlock(r.code, 'design.py'), 'tone-code'),
            block('&#128300;', 'Deep dives', `<div class="adv-dives">${r.deepDives.map((d, i) => `<article class="adv-dive dive-${i % 4}"><h5>${esc(d.title)}</h5><p>${esc(d.detail)}</p></article>`).join('')}</div>`, 'tone-a'),
            `<div class="adv-two">${block('&#129513;', 'Extensibility', list(r.extensibility), 'tone-c')}${block('&#9878;&#65039;', 'Trade-offs', list(r.tradeoffs), 'tone-e')}</div>`,
            block('&#127908;', 'Likely follow-ups', followUps(r.followUps), 'tone-b'),
            block('&#128679;', 'Pitfalls', list(r.pitfalls), 'tone-warn'),
            angle(r.modernAngle)
        ].join('');
    }

    function behavioralBody(r) {
        const s = r.star;
        return [
            block('&#127919;', 'The question', `<p class="adv-question">&ldquo;${esc(r.question)}&rdquo;</p>`, 'tone-a'),
            block('&#128270;', 'What the interviewer scores', list(r.evaluates, 'adv-pills'), 'tone-b'),
            block('&#11088;', 'Model STAR answer', `<div class="adv-star">
<div class="star-s"><b>S</b><div><h5>Situation</h5><p>${esc(s.situation)}</p></div></div>
<div class="star-t"><b>T</b><div><h5>Task</h5><p>${esc(s.task)}</p></div></div>
<div class="star-a"><b>A</b><div><h5>Action</h5>${steps(s.action)}</div></div>
<div class="star-r"><b>R</b><div><h5>Result</h5><p>${esc(s.result)}</p></div></div></div>`, 'tone-star'),
            block('&#129694;', 'Reflection', `<p>${esc(r.reflection)}</p>`, 'tone-c'),
            block('&#128640;', 'How a senior or staff answer goes further', `<p class="adv-insight">${esc(r.levelUp)}</p>`, 'tone-insight'),
            block('&#127908;', 'Probing follow-ups', followUps(r.followUps), 'tone-d'),
            `<div class="adv-two">${block('&#128681;', 'Red flags to avoid', list(r.redFlags), 'tone-warn')}${block('&#128260;', 'Same question, other phrasings', list(r.variants), 'tone-e')}</div>`,
            angle(r.modernAngle)
        ].join('');
    }

    function card(r, index, sheet, done) {
        const type = r.id.startsWith('hld') ? 'HLD' : r.id.startsWith('lld') ? 'LLD' : '';
        const sub = sheet === 'dsa' ? r.pattern : sheet === 'behavioral' ? r.competency : type;
        const body = sheet === 'dsa' ? dsaBody(r) : sheet === 'behavioral' ? behavioralBody(r) : type === 'HLD' ? hldBody(r) : lldBody(r);
        return `<details class="adv-card diff-${DIFF_CLASS[r.difficulty] || 'med'}${type ? ' type-' + type.toLowerCase() : ''}" id="${esc(r.id)}" data-companies="${esc(r.companies.join('|'))}" data-difficulty="${esc(r.difficulty)}" data-type="${esc(type)}" data-search="${esc([r.title, r.hook, sub, r.companies.join(' '), r.question || '', r.problem || ''].join(' ').toLowerCase())}">
<summary><span class="adv-num">${index + 1}</span><span class="adv-head"><span class="adv-title">${esc(r.title)}</span><span class="adv-meta">${r.companies.map(chip).join('')}<span class="adv-diff">${esc(r.difficulty)}</span>${sub ? `<span class="adv-sub${type ? ' sub-' + type.toLowerCase() : ''}">${esc(sub)}</span>` : ''}</span><span class="adv-hook">${esc(r.hook)}</span></span>
<button type="button" class="adv-done" data-done="${esc(r.id)}" aria-pressed="${done ? 'true' : 'false'}" title="Mark as done">&#10003; Done</button><span class="adv-chev" aria-hidden="true"></span></summary>
<div class="adv-body">${body}</div></details>`;
    }

    const LABELS = {
        dsa: { title: '100 Advanced Company Problems', noun: 'problems', blurb: 'Hard, company-flavored problems with the key insight, a step-by-step approach, a tested Python solution, complexity, edge cases and interviewer follow-ups.' },
        'system-design': { title: '30 HLD + 20 LLD Company Designs', noun: 'designs', blurb: 'High-level architectures and low-level object designs with estimates, diagrams, deep dives, failure handling, trade-offs, runnable LLD cores and follow-ups.' },
        behavioral: { title: '40 Company-Specific Behavioral Questions', noun: 'questions', blurb: 'Bar-raiser level questions for Amazon, Google, Microsoft, Meta, Netflix, Apple, Cisco and more, with model STAR answers, scoring signals, follow-ups and red flags.' }
    };

    function mount(container) {
        const sheet = container.dataset.advancedSheet;
        const records = (window.AdvancedSheetData || {})[sheet];
        if (!Array.isArray(records) || !records.length) return;
        const storeKey = 'adv_done_' + sheet;
        let done;
        try { done = new Set(JSON.parse(localStorage.getItem(storeKey) || '[]')); } catch { done = new Set(); }
        const companies = [...records.reduce((map, r) => { r.companies.forEach(c => map.set(c, (map.get(c) || 0) + 1)); return map; }, new Map())].sort((a, b) => b[1] - a[1]);
        const levels = [...new Set(records.map(r => r.difficulty))];
        const label = LABELS[sheet];
        const hard = records.filter(r => ['hard', 'vhard'].includes(DIFF_CLASS[r.difficulty])).length;
        const types = sheet === 'system-design' ? `<div class="adv-tabs" role="tablist"><button type="button" class="on" data-type-filter="">All</button><button type="button" data-type-filter="HLD">HLD</button><button type="button" data-type-filter="LLD">LLD</button></div>` : '';
        container.innerHTML = `<div class="adv-hero"><span class="adv-badge">&#10024; 2026 ADVANCED EDITION</span><h2>${esc(label.title)}</h2><p>${esc(label.blurb)}</p>
<div class="adv-stats"><span><b>${records.length}</b>${esc(label.noun)}</span><span><b>${companies.length}</b>companies</span><span><b>${hard}</b>hard or expert</span><span><b class="adv-done-count">${done.size}</b>done</span></div>
<div class="adv-progress" aria-hidden="true"><i style="width:${Math.round(done.size / records.length * 100)}%"></i></div></div>
<div class="adv-tools">${types}<input type="search" class="adv-search" placeholder="Search ${esc(label.noun)}, companies, patterns..." aria-label="Search the advanced edition">
<div class="adv-chips" aria-label="Filter by company"><button type="button" class="on" data-company="">All companies</button>${companies.map(([c, n]) => `<button type="button" data-company="${esc(c)}" style="--co:${COMPANY_COLORS[c] || '#a78bfa'}">${esc(c)} <small>${n}</small></button>`).join('')}</div>
<div class="adv-chips adv-levels" aria-label="Filter by level"><button type="button" class="on" data-level="">All levels</button>${levels.map(l => `<button type="button" class="lvl-${DIFF_CLASS[l]}" data-level="${esc(l)}">${esc(l)}</button>`).join('')}<button type="button" class="adv-expand">Expand all</button></div></div>
<p class="adv-count" aria-live="polite"></p><div class="adv-list-wrap">${records.map((r, i) => card(r, i, sheet, done.has(r.id))).join('')}</div>
<p class="adv-note">Company tags reflect topics commonly reported in public candidate interview experiences. They are not official question banks. All explanations and code are original; every code solution was executed against tests before publishing.</p>`;

        const state = { company: '', level: '', type: '', query: '' };
        const cards = [...container.querySelectorAll('.adv-card')];
        const count = container.querySelector('.adv-count');
        function apply() {
            let shown = 0;
            for (const el of cards) {
                const ok = (!state.company || el.dataset.companies.split('|').includes(state.company)) && (!state.level || el.dataset.difficulty === state.level)
                    && (!state.type || el.dataset.type === state.type) && (!state.query || el.dataset.search.includes(state.query));
                el.hidden = !ok;
                if (ok) shown++;
            }
            count.textContent = `Showing ${shown} of ${records.length} ${label.noun}`;
        }
        const toggleGroup = (selector, button) => { container.querySelectorAll(selector).forEach(b => b.classList.toggle('on', b === button)); };
        container.addEventListener('click', event => {
            const company = event.target.closest('[data-company]');
            if (company) { state.company = company.dataset.company; toggleGroup('[data-company]', company); apply(); return; }
            const level = event.target.closest('[data-level]');
            if (level) { state.level = level.dataset.level; toggleGroup('[data-level]', level); apply(); return; }
            const type = event.target.closest('[data-type-filter]');
            if (type) { state.type = type.dataset.typeFilter; toggleGroup('[data-type-filter]', type); apply(); return; }
            const expand = event.target.closest('.adv-expand');
            if (expand) {
                const open = expand.textContent === 'Expand all';
                cards.filter(c => !c.hidden).forEach(c => { c.open = open; });
                expand.textContent = open ? 'Collapse all' : 'Expand all';
                return;
            }
            const copy = event.target.closest('[data-copy]');
            if (copy) {
                const text = copy.closest('.adv-code').querySelector('code').textContent;
                navigator.clipboard?.writeText(text).then(() => { copy.textContent = 'Copied!'; setTimeout(() => { copy.textContent = 'Copy'; }, 1500); }).catch(() => {});
                return;
            }
            const box = event.target.closest('[data-done]');
            if (!box) return;
            event.preventDefault();
            const on = box.getAttribute('aria-pressed') !== 'true';
            box.setAttribute('aria-pressed', String(on));
            if (on) done.add(box.dataset.done); else done.delete(box.dataset.done);
            try { localStorage.setItem(storeKey, JSON.stringify([...done])); } catch {}
            container.querySelector('.adv-done-count').textContent = done.size;
            container.querySelector('.adv-progress i').style.width = Math.round(done.size / records.length * 100) + '%';
        });
        container.querySelector('.adv-search').addEventListener('input', event => { state.query = event.target.value.trim().toLowerCase(); apply(); });
        apply();
        if (location.hash && container.querySelector(location.hash.replace(/[^#\w-]/g, ''))) container.querySelector(location.hash.replace(/[^#\w-]/g, '')).open = true;
        let reopened = [];
        window.addEventListener('beforeprint', () => { reopened = cards.filter(c => !c.open); reopened.forEach(c => { c.open = true; }); cards.forEach(c => { c.hidden = false; }); });
        window.addEventListener('afterprint', () => { reopened.forEach(c => { c.open = false; }); apply(); });
    }

    function storedCode() {
        try { if (typeof CODE_KEY !== 'undefined') return localStorage.getItem(CODE_KEY) || ''; } catch {} // eslint-disable-line no-undef
        return '';
    }

    function blockInAppDownload() {
        if (!window.PaymentStatus?.isInAppBrowser()) return false;
        const code = storedCode();
        const link = location.origin + location.pathname + (code ? '?code=' + encodeURIComponent(code) : '');
        document.getElementById('inAppNotice')?.remove();
        const box = document.createElement('div');
        box.id = 'inAppNotice';
        box.className = 'adv-inapp';
        box.setAttribute('role', 'alertdialog');
        box.setAttribute('aria-modal', 'true');
        box.innerHTML = `<div><h3>&#128241; Open in Chrome or Safari to download</h3><p>This page is open inside an app browser (such as Instagram), which blocks PDF downloads. Your purchase is safe.</p>
<ol><li>Tap <b>Copy my access link</b> below.</li><li>Open <b>Chrome</b> or <b>Safari</b> and paste the link. The sheet unlocks automatically.</li><li>Tap <b>Download PDF</b> there and choose <b>Save as PDF</b>.</li></ol>
<p class="adv-inapp-tip">Tip: in Instagram you can also tap &#8942; (top right) and choose <b>Open in external browser</b>.</p>
<input readonly value="${esc(link)}" aria-label="Your access link"><div class="adv-inapp-actions"><button type="button" data-copy-link>Copy my access link</button><button type="button" data-close>OK</button></div></div>`;
        box.addEventListener('click', event => {
            if (event.target.closest('[data-close]')) box.remove();
            if (event.target.closest('[data-copy-link]')) {
                const input = box.querySelector('input');
                input.select();
                (navigator.clipboard?.writeText(link) || Promise.reject()).then(() => { event.target.textContent = 'Copied!'; }).catch(() => { document.execCommand?.('copy'); event.target.textContent = 'Copied!'; });
            }
        });
        document.body.append(box);
        box.querySelector('[data-copy-link]').focus();
        return true;
    }

    window.SheetTools = { blockInAppDownload, highlight };
    const start = () => document.querySelectorAll('[data-advanced-sheet]').forEach(mount);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
