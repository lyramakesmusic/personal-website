// theme toggle (same as the rest of the site)
(function () {
    const btn = document.getElementById('theme-toggle');
    function apply(dark) {
        document.documentElement.classList.toggle('dark', dark);
        btn.innerHTML = dark ? '<i class="bi bi-sun"></i>' : '<i class="bi bi-moon"></i>';
        localStorage.setItem('theme', dark ? 'dark' : 'light');
    }
    apply(document.documentElement.classList.contains('dark'));
    btn.addEventListener('click', function () { apply(!document.documentElement.classList.contains('dark')); });
})();

// times in the reader's timezone (the html is built in pacific)
function localizeTimes() {
    const f = {
        d: { month: 'short', day: 'numeric' },
        t: { hour: 'numeric', minute: '2-digit' },
        dt: { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' },
    };
    for (const el of document.querySelectorAll('time[data-f]')) {
        el.textContent = new Intl.DateTimeFormat(undefined, f[el.dataset.f]).format(new Date(el.dateTime));
    }
}

// tall figure: first click unfolds it, later clicks open the full image
document.addEventListener('click', function (e) {
    const t = e.target.closest('.ns-tall');
    if (!t || t.classList.contains('open') || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    t.classList.add('open');
});

// #<follow-up id> (rss links) opens its accordion and scrolls to it
function openHash() {
    const el = location.hash && document.getElementById(location.hash.slice(1));
    if (!el) return;
    const d = el.closest('details');
    if (d) d.open = true;
    el.scrollIntoView({ block: 'start' });
}
window.addEventListener('hashchange', openHash);


// search (index only): free text + tag/author pills.  url: ?q=text&tag=a&tag=b&by=x
function initSearch() {
    const page = document.querySelector('.ns-page');
    if (!page) return;
    const facets = JSON.parse(document.getElementById('ns-facets').textContent);
    const field = page.querySelector('.ns-field');
    const input = field.querySelector('input');
    const pillsEl = field.querySelector('.ns-pills');
    const drop = page.querySelector('.ns-drop');
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const find = (kind, slug) => facets.find((f) => f.kind === kind && f.slug === slug);

    const url = new URLSearchParams(location.search);
    let pills = [
        ...url.getAll('tag').map((s) => find('tag', s)),
        ...url.getAll('by').map((s) => find('by', s)),
    ].filter(Boolean);
    input.value = url.get('q') || '';
    const rtBtn = page.querySelector('.ns-rt');
    if (rtBtn) rtBtn.hidden = !page.querySelector('[data-rt]');
    let showRt = url.get('rt') === '1';
    let options = [], active = -1;

    const has = (f) => pills.some((p) => p.kind === f.kind && p.slug === f.slug);
    function toggle(f) {
        pills = has(f) ? pills.filter((p) => !(p.kind === f.kind && p.slug === f.slug)) : [...pills, f];
    }

    function apply() {
        const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
        const tags = pills.filter((p) => p.kind === 'tag').map((p) => p.slug);
        const bys = pills.filter((p) => p.kind === 'by').map((p) => p.slug);
        let any = false;
        for (const day of page.querySelectorAll('.ns-day')) {
            let n = 0;
            for (const it of day.querySelectorAll('.ns-item')) {
                const t = it.dataset.tags.split(',');
                const ok = (showRt || !it.hasAttribute('data-rt'))
                    && tags.every((s) => t.includes(s))
                    && (!bys.length || bys.includes(it.dataset.author))
                    && words.every((w) => it.dataset.search.includes(w));
                it.hidden = !ok;
                if (ok) n++;
            }
            day.hidden = !n;
            if (n) any = true;
        }
        page.querySelector('.ns-empty').hidden = any;
        if (typeof clamp === 'function') requestAnimationFrame(clamp);

        // retweets toggle: follow-up counts and the thread stem follow what's visible
        document.documentElement.classList.toggle('ns-show-rt', showRt);
        if (rtBtn) rtBtn.setAttribute('aria-pressed', showRt);
        for (const fus of page.querySelectorAll('.ns-fus')) {
            const n = [...fus.querySelectorAll('.ns-fu')].filter((f) => showRt || !f.hasAttribute('data-rt')).length;
            fus.hidden = !n;
            fus.closest('.ns-item').querySelector('.ns-stem')?.toggleAttribute('hidden', !n);
            fus.querySelector('.ns-fus-n').textContent = n + ' follow-up' + (n > 1 ? 's' : '');
        }

        pillsEl.innerHTML = pills.map((p, i) =>
            `<button type="button" class="ns-pill" data-i="${i}" aria-label="remove ${esc(p.name)}">${esc(p.name)}<i class="bi bi-x"></i></button>`).join('');

        const q = new URLSearchParams();
        if (input.value.trim()) q.set('q', input.value.trim());
        if (showRt) q.set('rt', '1');
        for (const p of pills) q.append(p.kind, p.slug);
        history.replaceState(null, '', q.toString() ? '?' + q : location.pathname);
    }

    function openDrop() {
        let q = input.value.trim().toLowerCase();
        const onlyBy = q.startsWith('@');
        if (onlyBy) q = q.slice(1);
        options = facets.filter((f) => !has(f) && (!onlyBy || f.kind === 'by'))
            .map((f) => ({ f, at: f.name.toLowerCase().replace(/^@/, '').indexOf(q) }))
            .filter((o) => !q || o.at >= 0)
            .sort((a, b) => (a.at === 0) === (b.at === 0) ? 0 : a.at === 0 ? -1 : 1)
            .map((o) => o.f);
        active = q && options.length ? 0 : -1;
        renderDrop();
    }
    function renderDrop() {
        const show = document.activeElement === input && options.length > 0;
        drop.hidden = !show;
        input.setAttribute('aria-expanded', show);
        drop.innerHTML = options.map((f, i) =>
            `<li role="option" data-i="${i}"${i === active ? ' class="active" aria-selected="true"' : ''}><span>${esc(f.name)}</span><span class="n">${f.n}</span></li>`).join('');
        drop.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    }
    function closeDrop() { options = []; active = -1; renderDrop(); }

    function choose(f) {
        toggle(f);
        input.value = '';
        apply();
        openDrop();
    }

    input.addEventListener('focus', openDrop);
    input.addEventListener('input', () => { apply(); openDrop(); });
    input.addEventListener('blur', () => setTimeout(closeDrop, 0));
    input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!options.length) return;
            e.preventDefault();
            const d = e.key === 'ArrowDown' ? 1 : -1;
            active = (active + d + options.length) % options.length;
            renderDrop();
        } else if (e.key === 'Enter') {
            if (active >= 0 && options[active]) { e.preventDefault(); choose(options[active]); }
            else closeDrop();
        } else if (e.key === 'Escape') {
            closeDrop();
        } else if (e.key === 'Backspace' && !input.value && pills.length) {
            pills = pills.slice(0, -1);
            apply();
            openDrop();
        }
    });
    // mousedown so the choice lands before the input blurs
    drop.addEventListener('mousedown', (e) => {
        const li = e.target.closest('li');
        if (!li) return;
        e.preventDefault();
        choose(options[+li.dataset.i]);
    });
    pillsEl.addEventListener('click', (e) => {
        const b = e.target.closest('.ns-pill');
        if (!b) return;
        pills.splice(+b.dataset.i, 1);
        apply();
    });
    field.addEventListener('mousedown', (e) => {
        if (e.target === field || e.target === pillsEl) { e.preventDefault(); input.focus(); }
    });

    // tag / author links on the cards add a pill instead of navigating
    page.addEventListener('click', (e) => {
        const a = e.target.closest('.ns-item a[data-tag], .ns-item a[data-by]');
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        const f = a.dataset.tag ? find('tag', a.dataset.tag) : find('by', a.dataset.by);
        if (f) { toggle(f); apply(); }
    });

    rtBtn?.addEventListener('click', () => { showRt = !showRt; apply(); });

    apply();
}

// the cards baked into this page are a snapshot; the live feed comes from the desktop (Tailscale Funnel).
// mobile: summaries past 8 lines fold to 8 with a fade and a V to unfold (desktop shows everything)
const narrow = window.matchMedia('(max-width: 760px)');
// whole tweet card (text, images, quote) capped with a fade when html has .ns-cap-cards
const CARD_CAP = 520;
function clampCards() {
    const on = document.documentElement.classList.contains('ns-cap-cards');
    for (const c of document.querySelectorAll('.ns-tw-clip')) {
        if (c.classList.contains('open')) continue;
        c.classList.remove('clamped');
        if (!on || !c.offsetParent || c.scrollHeight <= CARD_CAP + 60) continue;
        c.style.setProperty('--ns-clamp-h', CARD_CAP + 'px');
        c.classList.add('clamped');
        if (!c.nextElementSibling?.classList.contains('ns-unfold')) {
            c.insertAdjacentHTML('afterend', '<button type="button" class="ns-unfold ns-unfold-card" aria-label="show all" aria-expanded="false"><i class="bi bi-chevron-down"></i></button>');
        }
    }
    for (const b of document.querySelectorAll('.ns-unfold-card')) {
        const c = b.previousElementSibling;
        b.hidden = !(c.classList.contains('clamped') || c.classList.contains('open'));
    }
}

function clamp() {
    clampCards();
    for (const c of document.querySelectorAll('.ns-clamp')) {
        if (c.classList.contains('open')) continue;
        c.classList.remove('clamped');
        c.style.removeProperty('--ns-clamp-h');
        if (!narrow.matches || !c.offsetParent) continue;
        const p = c.querySelector('p');
        const lh = p ? parseFloat(getComputedStyle(p).lineHeight) : 24;
        const max = Math.round(lh * 8);
        if (c.scrollHeight <= max + lh) continue; // a 9th line isn't worth folding
        c.style.setProperty('--ns-clamp-h', max + 'px');
        c.classList.add('clamped');
        if (!c.nextElementSibling?.classList.contains('ns-unfold')) {
            c.insertAdjacentHTML('afterend', '<button type="button" class="ns-unfold" aria-label="read more" aria-expanded="false"><i class="bi bi-chevron-down"></i></button>');
        }
    }
    for (const b of document.querySelectorAll('.ns-unfold')) {
        const c = b.previousElementSibling;
        b.hidden = !(c.classList.contains('clamped') || c.classList.contains('open'));
    }
}
document.addEventListener('click', function (e) {
    const b = e.target.closest('.ns-unfold');
    if (!b) return;
    const c = b.previousElementSibling;
    const open = !c.classList.contains('open');
    c.classList.toggle('open', open);
    c.classList.toggle('clamped', !open);
    b.setAttribute('aria-expanded', open);
    b.setAttribute('aria-label', open ? 'show less' : 'read more');
});
let clampTimer;
window.addEventListener('resize', () => { clearTimeout(clampTimer); clampTimer = setTimeout(clamp, 150); });
document.addEventListener('toggle', clamp, true); // follow-up accordions opening reveal more summaries

// every link off the site opens in a new tab
function outbound(root = document) {
    for (const l of root.querySelectorAll('a[href^="http"]')) {
        if (l.host === location.host) continue;
        l.target = '_blank';
        l.rel = 'noopener';
    }
}

(function start() {
    outbound();
    localizeTimes();
    if (document.querySelector('.ns-page')) initSearch();
    clamp();
    if (document.fonts) document.fonts.ready.then(clamp);
    openHash();
})();

// the tweet card is a link to its tweet (a quoted tweet to the quoted one); images (unfold / full size), links in
// the text, the handle and video controls keep their own behavior
document.addEventListener('click', function (e) {
    const card = e.target.closest('.ns-tw-quote[data-href], .ns-tw[data-href]');
    if (!card || e.defaultPrevented) return;
    const a = e.target.closest('a, button, video, summary');
    if (a) return;
    e.preventDefault();
    window.open(card.dataset.href, '_blank', 'noopener');
});
document.addEventListener('auxclick', function (e) {
    const card = e.target.closest('.ns-tw-quote[data-href], .ns-tw[data-href]');
    if (!card || e.button !== 1 || e.target.closest('a, button, video')) return;
    e.preventDefault();
    window.open(card.dataset.href, '_blank', 'noopener');
});
