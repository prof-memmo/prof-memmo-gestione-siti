// js/dashboard/social-calendar-ui.js
// Modulo puramente additivo per la sottotab "Calendario" in Social (IG & FB) dell'Hub Admin Prof. Memmo.
// - Legge in tempo reale i contenuti reali della coda Firestore (passati da SocialUI.posts)
// - Mostra le mini-anteprime reali (foto/video Firebase Storage) dentro ogni giorno
// - Scorrimento orizzontale infinito mese per mese (trackpad/swipe, < >, tastiera, barra mesi, mini-calendario)
// - Integra in sola lettura le campagne Newsletter programmate/inviate da Brevo con reindirizzamento a Brevo e alla vista Newsletter
// - Festività italiane calcolate dinamicamente per qualsiasi anno (incluse Pasqua e Pasquetta)
// - Tema bianco coerente con l'Hub, WCAG 2.1 AA ad alto contrasto, nessuna modifica ad altre sezioni.

(function () {
    'use strict';

    const MONTHS_IT = [
        'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
        'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
    ];
    const MONTHS_SHORT = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

    const FORMAT_META = {
        story:      { label: 'Storia',     color: '#2563eb', soft: '#eff6ff', border: '#bfdbfe', text: '#1e40af', icon: 'fa-clock-rotate-left' },
        reel:       { label: 'Reel',       color: '#db2777', soft: '#fdf2f8', border: '#fbcfe8', text: '#9d174d', icon: 'fa-film' },
        carousel:   { label: 'Carosello',  color: '#d97706', soft: '#fffbeb', border: '#fde68a', text: '#92400e', icon: 'fa-images' },
        post:       { label: 'Post',       color: '#0284c7', soft: '#f0f9ff', border: '#bae6fd', text: '#075985', icon: 'fa-image' },
        newsletter: { label: 'Newsletter', color: '#4f46e5', soft: '#eef2ff', border: '#c7d2fe', text: '#3730a3', icon: 'fa-envelope-open-text' }
    };

    const STATUS_META = {
        scheduled:  { label: 'Programmato',     bg: '#dbeafe', color: '#1e40af', border: '#93c5fd' },
        draft:      { label: 'Bozza',           bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' },
        processing: { label: 'In elaborazione', bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
        published:  { label: 'Pubblicato',      bg: '#d1fae5', color: '#065f46', border: '#6ee7b7' },
        sent:       { label: 'Inviata (Brevo)', bg: '#d1fae5', color: '#065f46', border: '#6ee7b7' },
        failed:     { label: 'Errore',          bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' }
    };

    const pad = n => String(n).padStart(2, '0');
    const toYmd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

    function getTodayParts() {
        const now = new Date();
        return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate(), ymd: toYmd(now.getFullYear(), now.getMonth(), now.getDate()) };
    }

    function shiftYearMonth(y, m, delta) {
        const d = new Date(y, m + delta, 1);
        return { y: d.getFullYear(), m: d.getMonth() };
    }

    // Calcolo Pasqua (algoritmo gregoriano Meeus/Jones/Butcher) per qualsiasi anno
    function computeEasterDate(year) {
        const a = year % 19;
        const b = Math.floor(year / 100);
        const c = year % 100;
        const d = Math.floor(b / 4);
        const e = b % 4;
        const f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4);
        const k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=Marzo, 4=Aprile
        const day = ((h + l - 7 * m + 114) % 31) + 1;
        return new Date(year, month - 1, day);
    }

    function getItalianHolidaysMap(years) {
        const map = {};
        const add = (ymd, title) => {
            if (!map[ymd]) map[ymd] = [];
            map[ymd].push({ date: ymd, title });
        };
        const uniqueYears = Array.from(new Set(years));
        uniqueYears.forEach(y => {
            add(`${y}-01-01`, 'Capodanno');
            add(`${y}-01-06`, 'Epifania');
            add(`${y}-04-25`, 'Liberazione');
            add(`${y}-05-01`, 'Festa dei Lavoratori');
            add(`${y}-06-02`, 'Festa della Repubblica');
            add(`${y}-08-15`, 'Ferragosto');
            add(`${y}-11-01`, 'Ognissanti');
            add(`${y}-12-08`, 'Immacolata');
            add(`${y}-12-25`, 'Natale');
            add(`${y}-12-26`, 'Santo Stefano');
            add(`${y}-12-31`, 'San Silvestro');
            const easter = computeEasterDate(y);
            add(toYmd(easter.getFullYear(), easter.getMonth(), easter.getDate()), 'Pasqua');
            const monday = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + 1);
            add(toYmd(monday.getFullYear(), monday.getMonth(), monday.getDate()), 'Pasquetta');
        });
        return map;
    }

    const SocialCalendarUI = {
        posts: [],
        newsletters: [],
        brevoLoaded: false,
        brevoLoading: false,
        brevoError: null,

        viewYear: getTodayParts().y,
        viewMonth: getTodayParts().m,
        miniYear: getTodayParts().y,
        miniMonth: getTodayParts().m,

        formats: { story: true, reel: true, carousel: true, post: true, newsletter: true },
        areaFilter: 'all',
        statusFilter: 'all',
        searchQuery: '',
        showHolidays: true,
        mobileSidebarOpen: false,

        _stylesInjected: false,
        _keyHandlerBound: false,
        _scrollTimer: null,
        _isRepositioning: false,
        _prevBodyOverflow: '',
        _modalMediaList: [],
        _modalMediaIdx: 0,
        _modalIsVertical: false,
        _modalItemTitle: '',
        _modalFormatIcon: 'fa-image',

        esc: function (str) {
            return String(str == null ? '' : str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        },

        formatItalianDate: function (ymd) {
            if (!ymd || String(ymd).length < 10) return ymd || 'Senza data';
            const parts = String(ymd).slice(0, 10).split('-');
            if (parts.length !== 3) return ymd;
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        },

        extractLocalDateParts: function (iso) {
            if (!iso) return { ymd: null, time: '' };
            const d = new Date(iso);
            if (isNaN(d.getTime())) return { ymd: null, time: '' };
            return {
                ymd: toYmd(d.getFullYear(), d.getMonth(), d.getDate()),
                time: `${pad(d.getHours())}:${pad(d.getMinutes())}`
            };
        },

        classifyArea: function (post) {
            if (window.SocialUI && typeof window.SocialUI.classifyPostArea === 'function') {
                return window.SocialUI.classifyPostArea(post);
            }
            const title = String((post && post.title) || '');
            const cat = String((post && post.category) || '').toLowerCase();
            if (cat === 'oroscopo' || !!(post && post.horoscopeEditionId) || /oroscopo/i.test(title)) return 'oroscopo';
            if (!!(post && post.fantaReleaseId) || /fanta\s*letteratura/i.test(title)) return 'fanta';
            return 'giochi';
        },

        injectStyles: function () {
            if (this._stylesInjected || document.getElementById('social-calendar-scoped-styles')) return;
            this._stylesInjected = true;
            const style = document.createElement('style');
            style.id = 'social-calendar-scoped-styles';
            style.textContent = `
                .soccal-wrap { display: flex; flex-direction: column; gap: 14px; color: #0f172a; }
                .soccal-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
                .soccal-toolbar-left { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
                .soccal-toolbar-right { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
                .soccal-title { margin: 0; font-size: 1.25rem; font-weight: 800; color: #0f172a; line-height: 1.2; }
                .soccal-nav-group { display: inline-flex; align-items: center; border: 1px solid #94a3b8; border-radius: 999px; background: #ffffff; overflow: hidden; }
                .soccal-icon-btn { min-width: 44px; min-height: 44px; border: none; background: #ffffff; color: #0f172a; font-weight: 800; font-size: 0.92rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: background 0.15s ease, transform 0.1s ease; }
                .soccal-icon-btn:hover:not(:disabled) { background: #f1f5f9; }
                .soccal-icon-btn:active:not(:disabled) { transform: scale(0.96); }
                .soccal-icon-btn:focus-visible { outline: 3px solid #2563eb; outline-offset: -3px; }
                .soccal-icon-btn:disabled { opacity: 0.5; cursor: not-allowed; }
                .soccal-icon-btn + .soccal-icon-btn { border-left: 1px solid #cbd5e1; }
                .soccal-pill-btn { min-height: 44px; padding: 8px 16px; border-radius: 999px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-weight: 800; font-size: 0.84rem; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: background 0.15s ease, transform 0.1s ease; }
                .soccal-pill-btn:hover:not(:disabled) { background: #f1f5f9; }
                .soccal-pill-btn:active:not(:disabled) { transform: scale(0.97); }
                .soccal-pill-btn:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
                .soccal-pill-btn:disabled { opacity: 0.55; cursor: not-allowed; }
                .soccal-summary-badge { display: inline-flex; align-items: center; padding: 5px 11px; border-radius: 999px; background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; font-size: 0.78rem; font-weight: 700; }
                .soccal-search-wrap { position: relative; min-width: 200px; max-width: 100%; }
                .soccal-search-wrap i { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #475569; pointer-events: none; font-size: 0.84rem; }
                .soccal-search-input { width: 100%; min-height: 44px; padding: 8px 12px 8px 34px; border-radius: 10px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-size: 0.85rem; font-family: inherit; }
                .soccal-search-input:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }

                .soccal-months-strip { display: flex; align-items: center; gap: 6px; overflow-x: auto; white-space: nowrap; padding: 8px 10px; border-radius: 12px; background: #f8fafc; border: 1px solid #cbd5e1; -webkit-overflow-scrolling: touch; }
                .soccal-month-chip { min-height: 36px; padding: 6px 12px; border-radius: 8px; border: 1px solid #cbd5e1; background: #ffffff; color: #1e293b; font-size: 0.8rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: background 0.15s ease, color 0.15s ease, transform 0.1s ease; flex-shrink: 0; }
                .soccal-month-chip:hover { background: #e2e8f0; }
                .soccal-month-chip:active { transform: scale(0.97); }
                .soccal-month-chip:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
                .soccal-month-chip.active { background: #1d4ed8; border-color: #1d4ed8; color: #ffffff; }
                .soccal-month-chip.active:hover { background: #1e40af; }
                .soccal-month-chip-cnt { padding: 1px 6px; border-radius: 999px; font-size: 0.72rem; font-weight: 800; background: #e2e8f0; color: #0f172a; }
                .soccal-month-chip.active .soccal-month-chip-cnt { background: rgba(255,255,255,0.24); color: #ffffff; }

                .soccal-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; }
                @media (min-width: 1024px) { .soccal-layout { grid-template-columns: 248px minmax(0, 1fr); } }

                .soccal-sidebar { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 14px; display: none; flex-direction: column; gap: 14px; }
                .soccal-sidebar.open { display: flex; }
                @media (min-width: 1024px) { .soccal-sidebar { display: flex; } }
                .soccal-mobile-filter-btn { display: inline-flex; }
                @media (min-width: 1024px) { .soccal-mobile-filter-btn { display: none; } }

                .soccal-mini-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
                .soccal-mini-title { font-size: 0.84rem; font-weight: 800; color: #0f172a; }
                .soccal-mini-nav { display: inline-flex; gap: 4px; }
                .soccal-mini-nav-btn { width: 32px; height: 32px; border-radius: 8px; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; font-size: 0.75rem; }
                .soccal-mini-nav-btn:hover { background: #f1f5f9; }
                .soccal-mini-nav-btn:focus-visible { outline: 3px solid #2563eb; outline-offset: 1px; }
                .soccal-mini-weekdays, .soccal-mini-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); text-align: center; gap: 2px; }
                .soccal-mini-weekdays span { font-size: 0.72rem; font-weight: 800; color: #475569; padding: 2px 0; }
                .soccal-mini-day { width: 28px; height: 28px; margin: 0 auto; border-radius: 50%; border: none; background: transparent; color: #0f172a; font-size: 0.76rem; font-weight: 700; cursor: pointer; position: relative; display: inline-flex; align-items: center; justify-content: center; }
                .soccal-mini-day:hover { background: #e2e8f0; }
                .soccal-mini-day:focus-visible { outline: 2px solid #2563eb; }
                .soccal-mini-day.today { background: #1d4ed8; color: #ffffff; font-weight: 800; }
                .soccal-mini-day.muted { color: #94a3b8; cursor: default; }
                .soccal-mini-dot { position: absolute; bottom: 2px; width: 4px; height: 4px; border-radius: 50%; background: #1d4ed8; }
                .soccal-mini-day.today .soccal-mini-dot { background: #ffffff; }

                .soccal-sec-label { font-size: 0.73rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; margin-bottom: 6px; }
                .soccal-chk-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 2px; font-size: 0.83rem; font-weight: 700; color: #0f172a; cursor: pointer; user-select: none; min-height: 34px; }
                .soccal-chk-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
                .soccal-chk-row input { width: 17px; height: 17px; cursor: pointer; flex-shrink: 0; }
                .soccal-swatch { width: 11px; height: 11px; border-radius: 3px; flex-shrink: 0; display: inline-block; }
                .soccal-chk-cnt { font-size: 0.78rem; font-weight: 700; color: #475569; font-variant-numeric: tabular-nums; }
                .soccal-divider { border: none; border-top: 1px solid #e2e8f0; margin: 0; }
                .soccal-select { width: 100%; min-height: 40px; padding: 6px 10px; border-radius: 8px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-size: 0.83rem; font-weight: 700; font-family: inherit; }
                .soccal-select:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }

                .soccal-board { border: 1px solid #cbd5e1; border-radius: 14px; overflow: hidden; background: #ffffff; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04); }
                .soccal-weekdays { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); background: #f8fafc; border-bottom: 1px solid #cbd5e1; text-align: center; }
                .soccal-weekdays span { padding: 9px 4px; font-size: 0.76rem; font-weight: 800; color: #334155; letter-spacing: 0.03em; }

                .soccal-track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
                .soccal-track::-webkit-scrollbar { display: none; }
                .soccal-slide { flex: 0 0 100%; width: 100%; scroll-snap-align: start; scroll-snap-stop: always; }
                .soccal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }

                .soccal-cell { min-height: 132px; padding: 6px; border-right: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; background: #ffffff; display: flex; flex-direction: column; gap: 5px; min-width: 0; transition: background 0.12s ease; }
                .soccal-cell:nth-child(7n) { border-right: none; }
                .soccal-cell.out-month { background: #f8fafc; }
                .soccal-cell:hover { background: #f8fafc; }
                .soccal-cell-top { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
                .soccal-day-num { display: inline-flex; align-items: center; justify-content: center; font-size: 0.78rem; font-weight: 800; color: #334155; padding: 2px 5px; border-radius: 999px; }
                .soccal-cell.out-month .soccal-day-num { color: #64748b; font-weight: 700; }
                .soccal-day-num.today { width: 26px; height: 26px; padding: 0; background: #1d4ed8; color: #ffffff; }
                .soccal-add-btn { width: 26px; height: 26px; border-radius: 6px; border: 1px solid #cbd5e1; background: #ffffff; color: #334155; font-size: 0.85rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease; }
                .soccal-cell:hover .soccal-add-btn, .soccal-add-btn:focus-visible { opacity: 1; }
                .soccal-add-btn:hover { background: #1d4ed8; color: #ffffff; border-color: #1d4ed8; }
                .soccal-add-btn:focus-visible { outline: 2px solid #2563eb; outline-offset: 1px; }

                .soccal-events { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
                .soccal-holiday { background: #15803d; color: #ffffff; border-radius: 6px; padding: 3px 6px; font-size: 0.74rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

                .soccal-event-card { width: 100%; text-align: left; padding: 4px 6px; border-radius: 8px; border: 1px solid #cbd5e1; border-left-width: 3.5px; display: flex; align-items: center; gap: 6px; cursor: pointer; min-width: 0; font-family: inherit; transition: transform 0.1s ease, box-shadow 0.12s ease, background 0.12s ease; }
                .soccal-event-card:hover { transform: translateY(-1px); box-shadow: 0 3px 8px rgba(15, 23, 42, 0.1); background: #ffffff !important; }
                .soccal-event-card:active { transform: scale(0.98); }
                .soccal-event-card:focus-visible { outline: 3px solid #2563eb; outline-offset: 1px; }
                .soccal-event-card.is-draft { border-style: dashed; border-left-style: solid; }
                .soccal-event-card.is-done { opacity: 0.86; }
                .soccal-event-card.is-failed { box-shadow: inset 0 0 0 1.5px #dc2626; }

                .soccal-thumb { width: 30px; height: 36px; border-radius: 5px; overflow: hidden; flex-shrink: 0; border: 1px solid rgba(15, 23, 42, 0.14); background: #0f172a; position: relative; display: flex; align-items: center; justify-content: center; }
                .soccal-thumb.is-square { width: 32px; height: 34px; }
                .soccal-thumb img, .soccal-thumb video { width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: cover; display: block; }
                .soccal-thumb-play { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(15, 23, 42, 0.28); color: #ffffff; font-size: 0.65rem; pointer-events: none; }
                .soccal-thumb-badge { position: absolute; bottom: 1px; right: 1px; background: rgba(15, 23, 42, 0.86); color: #ffffff; font-size: 0.6rem; font-weight: 800; line-height: 1; padding: 1.5px 3px; border-radius: 3px; }
                .soccal-event-info { min-width: 0; flex: 1 1 auto; }
                .soccal-event-title { font-size: 0.76rem; font-weight: 800; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.25; }
                .soccal-event-sub { font-size: 0.72rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2; margin-top: 1px; }

                .soccal-more-btn { width: 100%; text-align: left; padding: 3px 6px; border: none; border-radius: 6px; background: transparent; color: #1d4ed8; font-size: 0.75rem; font-weight: 800; cursor: pointer; font-family: inherit; }
                .soccal-more-btn:hover { background: #eff6ff; text-decoration: underline; }
                .soccal-more-btn:focus-visible { outline: 2px solid #2563eb; }

                @media (max-width: 768px) {
                    .soccal-cell { min-height: 92px; padding: 4px; }
                    .soccal-add-btn { opacity: 0.85; width: 22px; height: 22px; font-size: 0.75rem; }
                    .soccal-thumb { width: 22px; height: 26px; }
                    .soccal-thumb.is-square { width: 22px; height: 24px; }
                    .soccal-event-card { padding: 3px 4px; gap: 4px; }
                    .soccal-event-title { font-size: 0.7rem; }
                    .soccal-event-sub { display: none; }
                    .soccal-holiday { font-size: 0.68rem; padding: 2px 4px; }
                    .soccal-weekdays span { font-size: 0.7rem; padding: 6px 2px; }
                }

                /* Modale Dettaglio Calendario (isolato, WCAG AA, Escape/Backdrop/X) */
                .soccal-modal-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.56); z-index: 10040; display: flex; align-items: center; justify-content: center; padding: 16px; }
                .soccal-modal-backdrop.hidden { display: none !important; }
                .soccal-modal-dialog { width: 100%; max-width: 620px; max-height: 90vh; overflow: hidden; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 16px; box-shadow: 0 24px 48px rgba(15, 23, 42, 0.25); display: flex; flex-direction: column; }
                .soccal-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 18px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; }
                .soccal-modal-close { min-width: 44px; min-height: 44px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; font-size: 1.05rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
                .soccal-modal-close:hover { background: #e2e8f0; }
                .soccal-modal-close:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
                .soccal-modal-body { padding: 18px; overflow-y: auto; flex: 1 1 auto; }
                .soccal-modal-foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; padding: 14px 18px; border-top: 1px solid #e2e8f0; background: #f8fafc; }
                .soccal-detail-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; }
                @media (min-width: 560px) { .soccal-detail-grid { grid-template-columns: 200px minmax(0, 1fr); } }
                .soccal-detail-media { width: 100%; max-width: 220px; aspect-ratio: 4 / 5; margin: 0 auto; border-radius: 12px; overflow: hidden; border: 1px solid #cbd5e1; background: #0f172a; display: flex; align-items: center; justify-content: center; }
                .soccal-detail-media.is-vertical { aspect-ratio: 9 / 16; max-height: 310px; }
                .soccal-detail-media img, .soccal-detail-media video { width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: contain; display: block; background: #0f172a; }
                .soccal-media-controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; max-width: 220px; margin-left: auto; margin-right: auto; }
                .soccal-slide-btn { min-width: 44px; min-height: 40px; border-radius: 10px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-size: 0.9rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: background 0.15s ease, transform 0.1s ease; }
                .soccal-slide-btn:hover:not(:disabled) { background: #e2e8f0; }
                .soccal-slide-btn:active:not(:disabled) { transform: scale(0.96); }
                .soccal-slide-btn:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
                .soccal-slide-btn:disabled { opacity: 0.42; cursor: not-allowed; }
                .soccal-slide-counter { font-size: 0.84rem; font-weight: 800; color: #0f172a; font-variant-numeric: tabular-nums; text-align: center; flex: 1 1 auto; }
                .soccal-play-btn { width: 100%; max-width: 220px; margin: 8px auto 0 auto; min-height: 42px; padding: 8px 12px; border-radius: 10px; border: 1px solid #1d4ed8; background: #1d4ed8; color: #ffffff; font-size: 0.84rem; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; transition: background 0.15s ease, transform 0.1s ease; }
                .soccal-play-btn:hover { background: #1e40af; }
                .soccal-play-btn:active { transform: scale(0.98); }
                .soccal-play-btn:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
                .soccal-nl-iframe { width: 100%; height: 220px; border: 1px solid #cbd5e1; border-radius: 10px; background: #ffffff; }
            `;
            document.head.appendChild(style);
        },

        onSocialPostsUpdated: function (posts) {
            this.posts = Array.isArray(posts) ? posts : [];
            if (window.SocialUI && window.SocialUI.activeSubtab === 'calendar') {
                this.render(this.posts);
            }
        },

        fetchBrevoCampaigns: async function (force) {
            if (this.brevoLoading) return;
            if (this.brevoLoaded && !force) return;

            const cfg = (window.NewsletterService && typeof window.NewsletterService.getBrevoConfig === 'function')
                ? window.NewsletterService.getBrevoConfig()
                : null;
            if (!cfg || !cfg.apiKey) {
                this.brevoLoaded = true;
                this.brevoError = 'Chiave API Brevo non configurata.';
                return;
            }

            this.brevoLoading = true;
            this.brevoError = null;
            try {
                const headers = { 'api-key': cfg.apiKey, 'Accept': 'application/json' };
                const statuses = ['queued', 'sent'];
                const results = await Promise.all(statuses.map(async st => {
                    const resp = await fetch(`https://api.brevo.com/v3/emailCampaigns?status=${st}&limit=50&offset=0`, { headers });
                    if (!resp.ok) return [];
                    const json = await resp.json().catch(() => ({}));
                    return Array.isArray(json.campaigns) ? json.campaigns : [];
                }));

                const seen = new Set();
                const normalized = [];
                results.flat().forEach(c => {
                    if (!c || seen.has(c.id)) return;
                    seen.add(c.id);
                    const rawDate = c.scheduledAt || c.sentDate || c.modifiedAt || null;
                    const parts = this.extractLocalDateParts(rawDate);
                    normalized.push({
                        id: `brevo_${c.id}`,
                        brevoId: c.id,
                        source: 'brevo',
                        format: 'newsletter',
                        area: 'newsletter',
                        status: c.status === 'sent' ? 'sent' : 'scheduled',
                        title: c.name || c.subject || `Newsletter #${c.id}`,
                        subject: c.subject || '',
                        caption: c.previewText || c.subject || '',
                        htmlContent: c.htmlContent || '',
                        scheduledAt: rawDate,
                        ymd: parts.ymd,
                        time: parts.time,
                        platforms: ['brevo'],
                        media: [],
                        brevoUrl: `https://app.brevo.com/campaigns/listing`
                    });
                });

                this.newsletters = normalized;
                this.brevoLoaded = true;
            } catch (err) {
                console.warn('[SocialCalendarUI] Avviso lettura campagne Brevo:', err);
                this.brevoError = 'Impossibile leggere le campagne Brevo al momento.';
            } finally {
                this.brevoLoading = false;
                if (window.SocialUI && window.SocialUI.activeSubtab === 'calendar') {
                    this.render(this.posts);
                }
            }
        },

        getAllNormalizedItems: function () {
            const socialItems = (this.posts || []).map(p => {
                const parts = this.extractLocalDateParts(p.scheduledAt);
                return {
                    id: p.id,
                    source: 'social',
                    raw: p,
                    format: p.format || 'post',
                    area: this.classifyArea(p),
                    status: p.status || 'draft',
                    title: p.title || (FORMAT_META[p.format] || FORMAT_META.post).label,
                    caption: p.caption || '',
                    scheduledAt: p.scheduledAt || null,
                    ymd: parts.ymd,
                    time: parts.time,
                    platforms: Array.isArray(p.platforms) ? p.platforms : [],
                    media: Array.isArray(p.media) ? p.media : []
                };
            });

            return socialItems.concat(this.newsletters || []);
        },

        getFilteredItems: function (allItems) {
            const q = (this.searchQuery || '').trim().toLowerCase();
            return allItems.filter(it => {
                if (!this.formats[it.format]) return false;
                if (this.areaFilter !== 'all' && it.area !== this.areaFilter) return false;
                if (this.statusFilter !== 'all') {
                    if (this.statusFilter === 'published') {
                        if (it.status !== 'published' && it.status !== 'sent') return false;
                    } else if (it.status !== this.statusFilter) {
                        return false;
                    }
                }
                if (q) {
                    const hay = `${it.title || ''} ${it.subject || ''} ${it.caption || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });
        },

        buildDateMap: function (items) {
            const map = {};
            items.forEach(it => {
                if (!it.ymd) return;
                if (!map[it.ymd]) map[it.ymd] = [];
                map[it.ymd].push(it);
            });
            Object.keys(map).forEach(k => {
                map[k].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
            });
            return map;
        },

        renderThumbHtml: function (item) {
            const fmt = FORMAT_META[item.format] || FORMAT_META.post;
            const isSquare = item.format === 'post' || item.format === 'carousel' || item.format === 'newsletter';
            const sqCls = isSquare ? 'is-square' : '';

            if (item.format === 'newsletter') {
                return `
                    <div class="soccal-thumb ${sqCls}" style="background:${fmt.soft}; border-color:${fmt.border}; color:${fmt.color};">
                        <i class="fa-solid ${fmt.icon}" style="font-size:0.85rem;"></i>
                    </div>
                `;
            }

            const mediaArr = Array.isArray(item.media) ? item.media : [];
            const first = mediaArr[0] || null;
            if (!first || !first.url) {
                return `
                    <div class="soccal-thumb ${sqCls}" style="background:${fmt.soft}; border-color:${fmt.border}; color:${fmt.color};">
                        <i class="fa-solid ${fmt.icon}" style="font-size:0.82rem;"></i>
                    </div>
                `;
            }

            const isVideo = first.mediaKind === 'video' || String(first.contentType || '').startsWith('video/');
            const videoSrc = first.url.includes('#') ? first.url : `${first.url}#t=0.5`;
            const countBadge = mediaArr.length > 1 ? `<span class="soccal-thumb-badge">${mediaArr.length}</span>` : '';

            return `
                <div class="soccal-thumb ${sqCls}">
                    ${isVideo
                        ? `<video src="${this.esc(videoSrc)}" muted playsinline preload="metadata"></video><span class="soccal-thumb-play"><i class="fa-solid fa-play"></i></span>`
                        : `<img src="${this.esc(first.url)}" alt="${this.esc(item.title)}" loading="lazy">`}
                    ${countBadge}
                </div>
            `;
        },

        renderEventCardHtml: function (item) {
            const fmt = FORMAT_META[item.format] || FORMAT_META.post;
            const extraCls = item.status === 'draft'
                ? 'is-draft'
                : (item.status === 'failed'
                    ? 'is-failed'
                    : ((item.status === 'published' || item.status === 'sent') ? 'is-done' : ''));
            const donePrefix = (item.status === 'published' || item.status === 'sent')
                ? '<i class="fa-solid fa-check" style="color:#047857; margin-right:3px; font-size:0.68rem;"></i>'
                : (item.status === 'failed' ? '<i class="fa-solid fa-triangle-exclamation" style="color:#b91c1c; margin-right:3px; font-size:0.68rem;"></i>' : '');

            return `
                <button type="button" class="soccal-event-card ${extraCls}" data-cal-item-id="${this.esc(item.id)}"
                    style="background:${fmt.soft}; border-color:${fmt.border}; border-left-color:${fmt.color};"
                    title="${this.esc(fmt.label)}${item.time ? ` · ${item.time}` : ''} · ${this.esc(item.title)}">
                    ${this.renderThumbHtml(item)}
                    <div class="soccal-event-info">
                        <div class="soccal-event-title">${donePrefix}${this.esc(item.title)}</div>
                        <div class="soccal-event-sub" style="color:${fmt.text};">${this.esc(fmt.label)}${item.time ? ` <span style="color:#475569; font-weight:600;">· ${this.esc(item.time)}</span>` : ''}</div>
                    </div>
                </button>
            `;
        },

        renderMonthSlideHtml: function (y, m, dateMap, holidayMap) {
            const todayYmd = getTodayParts().ymd;
            const firstDay = new Date(y, m, 1);
            const startOffset = (firstDay.getDay() + 6) % 7; // Lunedì = 0
            const daysInMonth = new Date(y, m + 1, 0).getDate();
            const prevDays = new Date(y, m, 0).getDate();

            const cells = [];
            for (let i = startOffset - 1; i >= 0; i--) {
                const pd = new Date(y, m - 1, prevDays - i);
                cells.push({ y: pd.getFullYear(), m: pd.getMonth(), d: pd.getDate(), inMonth: false });
            }
            for (let d = 1; d <= daysInMonth; d++) {
                cells.push({ y, m, d, inMonth: true });
            }
            while (cells.length % 7 !== 0) {
                const nd = new Date(y, m + 1, cells.length - (startOffset + daysInMonth) + 1);
                cells.push({ y: nd.getFullYear(), m: nd.getMonth(), d: nd.getDate(), inMonth: false });
            }

            const maxVisible = 3;
            const cellsHtml = cells.map(c => {
                const ymd = toYmd(c.y, c.m, c.d);
                const isToday = ymd === todayYmd;
                const dayItems = dateMap[ymd] || [];
                const dayHols = holidayMap[ymd] || [];
                const dayLabel = c.d === 1 ? `1 ${MONTHS_SHORT[c.m].toLowerCase()}` : String(c.d);

                const holsHtml = dayHols.map(h => `<div class="soccal-holiday" title="${this.esc(h.title)}">${this.esc(h.title)}</div>`).join('');
                const visible = dayItems.slice(0, maxVisible);
                const extra = dayItems.length - visible.length;

                return `
                    <div class="soccal-cell ${c.inMonth ? '' : 'out-month'}">
                        <div class="soccal-cell-top">
                            <span class="soccal-day-num ${isToday ? 'today' : ''}">${this.esc(dayLabel)}</span>
                            <button type="button" class="soccal-add-btn" data-cal-add-date="${ymd}" title="Nuovo contenuto il ${this.formatItalianDate(ymd)}" aria-label="Nuovo contenuto il ${this.formatItalianDate(ymd)}">+</button>
                        </div>
                        <div class="soccal-events">
                            ${holsHtml}
                            ${visible.map(it => this.renderEventCardHtml(it)).join('')}
                            ${extra > 0 ? `<button type="button" class="soccal-more-btn" data-cal-more-date="${ymd}">+ altri ${extra}</button>` : ''}
                        </div>
                    </div>
                `;
            }).join('');

            return `<section class="soccal-slide" data-slide-ym="${y}-${m}"><div class="soccal-grid">${cellsHtml}</div></section>`;
        },

        renderMiniCalendarHtml: function (dateMap) {
            const y = this.miniYear;
            const m = this.miniMonth;
            const todayYmd = getTodayParts().ymd;
            const firstDay = new Date(y, m, 1);
            const startOffset = (firstDay.getDay() + 6) % 7;
            const daysInMonth = new Date(y, m + 1, 0).getDate();
            const prevDays = new Date(y, m, 0).getDate();

            let cells = '';
            for (let i = startOffset - 1; i >= 0; i--) {
                cells += `<span class="soccal-mini-day muted">${prevDays - i}</span>`;
            }
            for (let d = 1; d <= daysInMonth; d++) {
                const ymd = toYmd(y, m, d);
                const isToday = ymd === todayYmd;
                const hasItems = !!(dateMap[ymd] && dateMap[ymd].length);
                cells += `
                    <button type="button" class="soccal-mini-day ${isToday ? 'today' : ''}" data-mini-jump="${y}-${m}" aria-label="${d} ${MONTHS_IT[m]} ${y}">
                        ${d}${hasItems ? '<span class="soccal-mini-dot"></span>' : ''}
                    </button>
                `;
            }
            const trailing = (7 - ((startOffset + daysInMonth) % 7)) % 7;
            for (let d = 1; d <= trailing; d++) {
                cells += `<span class="soccal-mini-day muted">${d}</span>`;
            }

            return `
                <div>
                    <div class="soccal-mini-head">
                        <span class="soccal-mini-title">${this.esc(MONTHS_IT[m])} ${y}</span>
                        <div class="soccal-mini-nav">
                            <button type="button" class="soccal-mini-nav-btn" id="soccal-mini-prev" aria-label="Mese precedente"><i class="fa-solid fa-chevron-left"></i></button>
                            <button type="button" class="soccal-mini-nav-btn" id="soccal-mini-next" aria-label="Mese successivo"><i class="fa-solid fa-chevron-right"></i></button>
                        </div>
                    </div>
                    <div class="soccal-mini-weekdays"><span>L</span><span>M</span><span>M</span><span>G</span><span>V</span><span>S</span><span>D</span></div>
                    <div class="soccal-mini-grid">${cells}</div>
                </div>
            `;
        },

        renderMonthStripHtml: function (dateMap) {
            // Finestra scorrevole dinamica di 9 mesi centrata sul mese attivo (nessun limite fisso!)
            const pills = [];
            for (let offset = -2; offset <= 6; offset++) {
                const ym = shiftYearMonth(this.viewYear, this.viewMonth, offset);
                const dim = new Date(ym.y, ym.m + 1, 0).getDate();
                let count = 0;
                for (let d = 1; d <= dim; d++) {
                    const arr = dateMap[toYmd(ym.y, ym.m, d)];
                    if (arr) count += arr.length;
                }
                const isActive = ym.y === this.viewYear && ym.m === this.viewMonth;
                pills.push(`
                    <button type="button" class="soccal-month-chip ${isActive ? 'active' : ''}" data-strip-ym="${ym.y}-${ym.m}">
                        ${MONTHS_SHORT[ym.m]} ${String(ym.y).slice(2)}
                        <span class="soccal-month-chip-cnt">${count}</span>
                    </button>
                `);
            }
            return pills.join('');
        },

        ensureModalShell: function () {
            if (document.getElementById('soccal-modal-backdrop')) return;
            const el = document.createElement('div');
            el.id = 'soccal-modal-backdrop';
            el.className = 'soccal-modal-backdrop hidden';
            el.setAttribute('role', 'dialog');
            el.setAttribute('aria-modal', 'true');
            el.innerHTML = `
                <div class="soccal-modal-dialog">
                    <div class="soccal-modal-head">
                        <div id="soccal-modal-badges" style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;"></div>
                        <button type="button" id="soccal-modal-close" class="soccal-modal-close" aria-label="Chiudi finestra">&times;</button>
                    </div>
                    <div id="soccal-modal-body" class="soccal-modal-body"></div>
                    <div id="soccal-modal-foot" class="soccal-modal-foot"></div>
                </div>
            `;
            document.body.appendChild(el);

            el.addEventListener('click', e => {
                if (e.target === el) this.closeModal();
            });
            document.getElementById('soccal-modal-close').addEventListener('click', () => this.closeModal());

            if (!this._keyHandlerBound) {
                this._keyHandlerBound = true;
                document.addEventListener('keydown', e => {
                    const modal = document.getElementById('soccal-modal-backdrop');
                    if (modal && !modal.classList.contains('hidden')) {
                        if (e.key === 'Escape') {
                            this.closeModal();
                        } else if (this._modalMediaList.length > 1) {
                            if (e.key === 'ArrowRight') this.stepModalSlide(1);
                            else if (e.key === 'ArrowLeft') this.stepModalSlide(-1);
                        }
                        return;
                    }
                    if (!window.SocialUI || window.SocialUI.activeSubtab !== 'calendar') return;
                    const viewSocial = document.getElementById('view-social');
                    if (!viewSocial || !viewSocial.classList.contains('active')) return;
                    const tag = document.activeElement && document.activeElement.tagName;
                    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
                    if (e.key === 'ArrowRight') this.stepMonth(1);
                    else if (e.key === 'ArrowLeft') this.stepMonth(-1);
                });
            }
        },

        openModal: function (badgesHtml, bodyHtml, footHtml) {
            this.ensureModalShell();
            const backdrop = document.getElementById('soccal-modal-backdrop');
            document.getElementById('soccal-modal-badges').innerHTML = badgesHtml;
            document.getElementById('soccal-modal-body').innerHTML = bodyHtml;
            document.getElementById('soccal-modal-foot').innerHTML = footHtml || '';
            this._prevBodyOverflow = document.body.style.overflow || '';
            document.body.style.overflow = 'hidden';
            backdrop.classList.remove('hidden');
        },

        closeModal: function () {
            const backdrop = document.getElementById('soccal-modal-backdrop');
            if (!backdrop) return;
            const activeVideo = backdrop.querySelector('video');
            if (activeVideo && typeof activeVideo.pause === 'function') {
                try { activeVideo.pause(); } catch (e) {}
            }
            this._modalMediaList = [];
            this._modalMediaIdx = 0;
            backdrop.classList.add('hidden');
            document.body.style.overflow = this._prevBodyOverflow || '';
        },

        stepModalSlide: function (delta) {
            const total = this._modalMediaList.length;
            if (total <= 1) return;
            const next = this._modalMediaIdx + delta;
            if (next < 0 || next >= total) return;
            this._modalMediaIdx = next;
            this.renderModalMediaStage();
        },

        renderModalMediaStage: function () {
            const slot = document.getElementById('soccal-detail-media-slot');
            if (!slot) return;

            const prevVideo = slot.querySelector('video');
            if (prevVideo && typeof prevVideo.pause === 'function') {
                try { prevVideo.pause(); } catch (e) {}
            }

            const list = this._modalMediaList || [];
            const total = list.length;
            const idx = total > 0 ? Math.max(0, Math.min(this._modalMediaIdx, total - 1)) : 0;
            this._modalMediaIdx = idx;
            const current = total > 0 ? list[idx] : null;
            const isVideo = !!(current && (current.mediaKind === 'video' || String(current.contentType || '').startsWith('video/')));

            const mediaBoxHtml = current && current.url
                ? `<div class="soccal-detail-media ${this._modalIsVertical ? 'is-vertical' : ''}">
                        ${isVideo
                            ? `<video id="soccal-detail-video" src="${this.esc(current.url)}" controls playsinline preload="metadata"></video>`
                            : `<img src="${this.esc(current.url)}" alt="${this.esc(this._modalItemTitle)}">`}
                   </div>`
                : `<div class="soccal-detail-media" style="background:#f1f5f9; color:#475569;">
                        <i class="fa-solid ${this.esc(this._modalFormatIcon)}" style="font-size:2rem;"></i>
                   </div>`;

            const arrowsHtml = total > 1
                ? `<div class="soccal-media-controls">
                        <button type="button" id="soccal-slide-prev" class="soccal-slide-btn" ${idx === 0 ? 'disabled' : ''} aria-label="Contenuto precedente">
                            <i class="fa-solid fa-chevron-left"></i>
                        </button>
                        <span class="soccal-slide-counter">${idx + 1} / ${total}</span>
                        <button type="button" id="soccal-slide-next" class="soccal-slide-btn" ${idx === total - 1 ? 'disabled' : ''} aria-label="Contenuto successivo">
                            <i class="fa-solid fa-chevron-right"></i>
                        </button>
                   </div>`
                : '';

            const playBtnHtml = (current && current.url && isVideo)
                ? `<button type="button" id="soccal-video-toggle" class="soccal-play-btn">
                        <i class="fa-solid fa-play"></i> Riproduci
                   </button>`
                : '';

            slot.innerHTML = `${mediaBoxHtml}${arrowsHtml}${playBtnHtml}`;

            const prevBtn = document.getElementById('soccal-slide-prev');
            const nextBtn = document.getElementById('soccal-slide-next');
            if (prevBtn) prevBtn.addEventListener('click', () => this.stepModalSlide(-1));
            if (nextBtn) nextBtn.addEventListener('click', () => this.stepModalSlide(1));

            const vid = document.getElementById('soccal-detail-video');
            const playBtn = document.getElementById('soccal-video-toggle');
            if (vid && playBtn) {
                const syncPlayLabel = () => {
                    if (vid.paused || vid.ended) {
                        playBtn.innerHTML = '<i class="fa-solid fa-play"></i> Riproduci';
                    } else {
                        playBtn.innerHTML = '<i class="fa-solid fa-pause"></i> Pausa';
                    }
                };
                playBtn.addEventListener('click', () => {
                    if (vid.paused || vid.ended) {
                        const p = vid.play();
                        if (p && typeof p.catch === 'function') p.catch(() => {});
                    } else {
                        vid.pause();
                    }
                });
                vid.addEventListener('play', syncPlayLabel);
                vid.addEventListener('pause', syncPlayLabel);
                vid.addEventListener('ended', syncPlayLabel);
            }
        },

        openItemDetail: function (item) {
            if (!item) return;
            const fmt = FORMAT_META[item.format] || FORMAT_META.post;
            const st = STATUS_META[item.status] || STATUS_META.draft;
            const isNewsletter = item.format === 'newsletter';

            const badgesHtml = `
                <span class="social-badge" style="background:${fmt.color}; color:#ffffff; border-color:${fmt.color};">
                    <i class="fa-solid ${fmt.icon}"></i> ${this.esc(fmt.label)}
                </span>
                <span class="social-badge" style="background:${st.bg}; color:${st.color}; border-color:${st.border};">
                    ${this.esc(st.label)}
                </span>
            `;

            const dateStr = item.ymd
                ? `${this.formatItalianDate(item.ymd)}${item.time ? ` alle ${item.time}` : ''}`
                : 'Senza data (Bozza)';

            if (isNewsletter) {
                const previewHtml = item.htmlContent
                    ? `<iframe class="soccal-nl-iframe" sandbox="" title="Anteprima Newsletter" srcdoc="${this.esc(item.htmlContent)}"></iframe>`
                    : `<div style="padding:12px; border-radius:10px; background:#f8fafc; border:1px solid #cbd5e1; font-size:0.86rem; color:#334155;">${this.esc(item.caption || 'Nessun testo di anteprima disponibile.')}</div>`;

                const bodyHtml = `
                    <div style="display:flex; flex-direction:column; gap:12px;">
                        <h3 style="margin:0; font-size:1.05rem; font-weight:800; color:#0f172a;">${this.esc(item.title)}</h3>
                        ${item.subject && item.subject !== item.title ? `<div style="font-size:0.86rem; color:#334155;"><strong>Oggetto:</strong> ${this.esc(item.subject)}</div>` : ''}
                        <div style="display:flex; flex-wrap:wrap; gap:12px; font-size:0.82rem; font-weight:700; color:#475569;">
                            <span><i class="fa-regular fa-clock"></i> ${this.esc(dateStr)}</span>
                            <span><i class="fa-solid fa-paper-plane" style="color:#4f46e5;"></i> Brevo Campagne</span>
                        </div>
                        ${previewHtml}
                    </div>
                `;
                const footHtml = `
                    <button type="button" id="soccal-go-nl-hub" class="social-btn social-btn-secondary">
                        <i class="fa-solid fa-paper-plane"></i> Vai a Newsletter (Hub)
                    </button>
                    <a href="${this.esc(item.brevoUrl || 'https://app.brevo.com/campaigns/listing')}" target="_blank" rel="noopener noreferrer" class="social-btn social-btn-primary" style="text-decoration:none;">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i> Apri su Brevo
                    </a>
                `;
                this.openModal(badgesHtml, bodyHtml, footHtml);
                const nlHubBtn = document.getElementById('soccal-go-nl-hub');
                if (nlHubBtn) {
                    nlHubBtn.addEventListener('click', () => {
                        this.closeModal();
                        if (typeof window.switchView === 'function') window.switchView('view-newsletter');
                    });
                }
                return;
            }

            const mediaArr = Array.isArray(item.media) ? item.media : [];
            this._modalMediaList = mediaArr.slice();
            this._modalMediaIdx = 0;
            this._modalIsVertical = item.format === 'reel' || item.format === 'story';
            this._modalItemTitle = item.title || fmt.label;
            this._modalFormatIcon = fmt.icon || 'fa-image';

            const platformsStr = (item.platforms || []).map(p => p === 'instagram' ? 'Instagram' : 'Facebook').join(' + ') || 'IG / FB';
            const bodyHtml = `
                <div class="soccal-detail-grid">
                    <div id="soccal-detail-media-slot"></div>
                    <div style="display:flex; flex-direction:column; gap:10px; min-width:0;">
                        <h3 style="margin:0; font-size:1.05rem; font-weight:800; color:#0f172a; word-break:break-word;">${this.esc(item.title)}</h3>
                        <div style="display:flex; flex-direction:column; gap:4px; font-size:0.83rem; font-weight:700; color:#475569;">
                            <span><i class="fa-regular fa-clock"></i> ${this.esc(dateStr)}</span>
                            <span><i class="fa-solid fa-share-nodes"></i> ${this.esc(platformsStr)}</span>
                        </div>
                        <div style="padding:12px; border-radius:10px; background:#f8fafc; border:1px solid #cbd5e1; font-size:0.84rem; color:#1e293b; line-height:1.45; white-space:pre-line; max-height:200px; overflow-y:auto; word-break:break-word;">
                            ${this.esc(item.caption || 'Nessuna didascalia.')}
                        </div>
                    </div>
                </div>
            `;

            const canEdit = item.status === 'draft' || item.status === 'scheduled' || item.status === 'failed';
            const footHtml = `
                <button type="button" id="soccal-go-queue" class="social-btn social-btn-secondary">
                    <i class="fa-solid fa-list-check"></i> Vedi nella Coda
                </button>
                ${canEdit ? `
                    <button type="button" id="soccal-pub-now" class="social-btn social-btn-success">
                        <i class="fa-solid fa-paper-plane"></i> Pubblica ora
                    </button>
                    <button type="button" id="soccal-edit-post" class="social-btn social-btn-primary">
                        <i class="fa-solid fa-pen"></i> Modifica
                    </button>
                ` : ''}
            `;

            this.openModal(badgesHtml, bodyHtml, footHtml);
            this.renderModalMediaStage();

            const qBtn = document.getElementById('soccal-go-queue');
            if (qBtn) {
                qBtn.addEventListener('click', () => {
                    this.closeModal();
                    if (window.SocialUI) {
                        window.SocialUI.searchQuery = String(item.title || '').toLowerCase();
                        const sInput = document.getElementById('social-queue-search');
                        if (sInput) sInput.value = item.title || '';
                        window.SocialUI.switchSubtab('queue');
                        window.SocialUI.renderQueue();
                    }
                });
            }
            const pubBtn = document.getElementById('soccal-pub-now');
            if (pubBtn) {
                pubBtn.addEventListener('click', () => {
                    this.closeModal();
                    if (window.SocialUI) window.SocialUI.handlePublishNow(item.id, pubBtn);
                });
            }
            const editBtn = document.getElementById('soccal-edit-post');
            if (editBtn) {
                editBtn.addEventListener('click', () => {
                    this.closeModal();
                    if (window.SocialUI) window.SocialUI.startEdit(item.id);
                });
            }
        },

        openListModal: function (badgeText, items, emptyText) {
            const badgesHtml = `<span class="social-badge" style="background:#1d4ed8; color:#ffffff; border-color:#1d4ed8;">${this.esc(badgeText)}</span>`;
            const bodyHtml = items.length === 0
                ? `<div style="padding:18px; text-align:center; color:#475569; font-size:0.88rem;">${this.esc(emptyText)}</div>`
                : `<div style="display:flex; flex-direction:column; gap:8px;">${items.map(it => this.renderEventCardHtml(it)).join('')}</div>`;
            this.openModal(badgesHtml, bodyHtml, '');

            const bodyEl = document.getElementById('soccal-modal-body');
            if (bodyEl) {
                bodyEl.querySelectorAll('[data-cal-item-id]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const found = items.find(x => x.id === btn.getAttribute('data-cal-item-id'));
                        if (found) this.openItemDetail(found);
                    });
                });
            }
        },

        jumpToYearMonth: function (y, m) {
            this.viewYear = y;
            this.viewMonth = m;
            this.miniYear = y;
            this.miniMonth = m;
            this.render(this.posts);
        },

        stepMonth: function (delta) {
            const track = document.getElementById('soccal-months-track');
            if (track && track.clientWidth > 0) {
                const targetIdx = delta > 0 ? 2 : 0;
                track.scrollTo({ left: targetIdx * track.clientWidth, behavior: 'smooth' });
            } else {
                const next = shiftYearMonth(this.viewYear, this.viewMonth, delta);
                this.jumpToYearMonth(next.y, next.m);
            }
        },

        render: function (posts) {
            this.injectStyles();
            if (Array.isArray(posts)) this.posts = posts;

            const root = document.getElementById('social-subtab-panel-calendar');
            if (!root) return;

            if (!this.brevoLoaded && !this.brevoLoading) {
                this.fetchBrevoCampaigns(false);
            }

            const allItems = this.getAllNormalizedItems();
            const filtered = this.getFilteredItems(allItems);
            const dateMap = this.buildDateMap(filtered);

            const prevYm = shiftYearMonth(this.viewYear, this.viewMonth, -1);
            const curYm = { y: this.viewYear, m: this.viewMonth };
            const nextYm = shiftYearMonth(this.viewYear, this.viewMonth, 1);
            const holidayMap = this.showHolidays
                ? getItalianHolidaysMap([prevYm.y - 1, prevYm.y, curYm.y, nextYm.y, nextYm.y + 1])
                : {};

            // Conteggi per mese attivo
            const dim = new Date(curYm.y, curYm.m + 1, 0).getDate();
            let monthSocial = 0;
            let monthNews = 0;
            for (let d = 1; d <= dim; d++) {
                (dateMap[toYmd(curYm.y, curYm.m, d)] || []).forEach(it => {
                    if (it.format === 'newsletter') monthNews++;
                    else monthSocial++;
                });
            }
            const monthSummary = monthNews > 0
                ? `${monthSocial} social · ${monthNews} newsletter`
                : `${monthSocial} ${monthSocial === 1 ? 'contenuto' : 'contenuti'}`;

            const undatedItems = allItems.filter(it => !it.ymd);
            const countsByFormat = { story: 0, reel: 0, carousel: 0, post: 0, newsletter: 0 };
            allItems.forEach(it => {
                if (countsByFormat[it.format] != null) countsByFormat[it.format]++;
            });

            root.innerHTML = `
                <div class="glass-panel" style="padding:18px; background:#ffffff;">
                    <div class="soccal-wrap">
                        <!-- Toolbar Principale -->
                        <div class="soccal-toolbar">
                            <div class="soccal-toolbar-left">
                                <button type="button" id="soccal-btn-today" class="soccal-pill-btn">Oggi</button>
                                <div class="soccal-nav-group">
                                    <button type="button" id="soccal-btn-prev" class="soccal-icon-btn" title="Mese precedente" aria-label="Mese precedente">
                                        <i class="fa-solid fa-chevron-left"></i>
                                    </button>
                                    <button type="button" id="soccal-btn-next" class="soccal-icon-btn" title="Mese successivo" aria-label="Mese successivo">
                                        <i class="fa-solid fa-chevron-right"></i>
                                    </button>
                                </div>
                                <h3 class="soccal-title">${this.esc(MONTHS_IT[curYm.m])} ${curYm.y}</h3>
                                <span class="soccal-summary-badge">${this.esc(monthSummary)}</span>
                            </div>

                            <div class="soccal-toolbar-right">
                                <div class="soccal-search-wrap">
                                    <i class="fa-solid fa-magnifying-glass"></i>
                                    <input type="search" id="soccal-search" class="soccal-search-input" value="${this.esc(this.searchQuery)}" placeholder="Cerca post o newsletter...">
                                </div>
                                <button type="button" id="soccal-btn-undated" class="soccal-pill-btn">
                                    <i class="fa-regular fa-note-sticky"></i> Bozze senza data
                                    <span class="social-tab-count">${undatedItems.length}</span>
                                </button>
                                <button type="button" id="soccal-btn-mobile-filters" class="soccal-pill-btn soccal-mobile-filter-btn">
                                    <i class="fa-solid fa-sliders"></i> Filtri
                                </button>
                            </div>
                        </div>

                        <!-- Striscia Rapida Mesi (dinamica, senza limite annuale) -->
                        <div class="soccal-months-strip" id="soccal-months-strip">
                            ${this.renderMonthStripHtml(dateMap)}
                        </div>

                        <!-- Layout: Sidebar Filtri + Griglia Calendario Scorrevole Orizzontalmente -->
                        <div class="soccal-layout">
                            <aside class="soccal-sidebar ${this.mobileSidebarOpen ? 'open' : ''}" id="soccal-sidebar">
                                <button type="button" id="soccal-btn-new" class="social-btn social-btn-primary" style="width:100%;">
                                    <i class="fa-solid fa-plus"></i> Nuovo contenuto
                                </button>

                                ${this.renderMiniCalendarHtml(dateMap)}

                                <hr class="soccal-divider">

                                <div>
                                    <div class="soccal-sec-label">Contenuti</div>
                                    ${['story', 'reel', 'carousel', 'post', 'newsletter'].map(key => {
                                        const fm = FORMAT_META[key];
                                        const label = key === 'newsletter' ? 'Newsletter (Brevo)' : (key === 'story' ? 'Storie' : (key === 'carousel' ? 'Caroselli' : fm.label));
                                        return `
                                            <label class="soccal-chk-row" ${key === 'newsletter' ? 'style="border-top:1px solid #f1f5f9; margin-top:4px; padding-top:8px;"' : ''}>
                                                <span class="soccal-chk-left">
                                                    <input type="checkbox" data-cal-fmt="${key}" ${this.formats[key] ? 'checked' : ''} style="accent-color:${fm.color};">
                                                    <span class="soccal-swatch" style="background:${fm.color};"></span>
                                                    <span>${this.esc(label)}</span>
                                                </span>
                                                <span class="soccal-chk-cnt">${countsByFormat[key]}</span>
                                            </label>
                                        `;
                                    }).join('')}
                                    ${this.brevoLoading ? '<div style="font-size:0.74rem; color:#475569; margin-top:4px;"><i class="fa-solid fa-spinner fa-spin"></i> Caricamento Brevo...</div>' : ''}
                                    ${this.brevoError ? `<div style="font-size:0.74rem; color:#92400e; margin-top:4px;">${this.esc(this.brevoError)}</div>` : ''}
                                </div>

                                <hr class="soccal-divider">

                                <div style="display:flex; flex-direction:column; gap:10px;">
                                    <div>
                                        <label for="soccal-flt-area" class="soccal-sec-label" style="display:block;">Rubrica</label>
                                        <select id="soccal-flt-area" class="soccal-select">
                                            <option value="all" ${this.areaFilter === 'all' ? 'selected' : ''}>Tutte le rubriche</option>
                                            <option value="fanta" ${this.areaFilter === 'fanta' ? 'selected' : ''}>Fantaletteratura</option>
                                            <option value="oroscopo" ${this.areaFilter === 'oroscopo' ? 'selected' : ''}>Oroscopo</option>
                                            <option value="giochi" ${this.areaFilter === 'giochi' ? 'selected' : ''}>Portale &amp; Giochi</option>
                                            <option value="newsletter" ${this.areaFilter === 'newsletter' ? 'selected' : ''}>Newsletter</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label for="soccal-flt-status" class="soccal-sec-label" style="display:block;">Stato</label>
                                        <select id="soccal-flt-status" class="soccal-select">
                                            <option value="all" ${this.statusFilter === 'all' ? 'selected' : ''}>Tutti gli stati</option>
                                            <option value="scheduled" ${this.statusFilter === 'scheduled' ? 'selected' : ''}>Solo Programmati</option>
                                            <option value="published" ${this.statusFilter === 'published' ? 'selected' : ''}>Solo Pubblicati / Inviati</option>
                                            <option value="draft" ${this.statusFilter === 'draft' ? 'selected' : ''}>Solo Bozze</option>
                                            <option value="failed" ${this.statusFilter === 'failed' ? 'selected' : ''}>Solo Errori</option>
                                        </select>
                                    </div>
                                </div>

                                <hr class="soccal-divider">

                                <div>
                                    <div class="soccal-sec-label">Altri calendari</div>
                                    <label class="soccal-chk-row">
                                        <span class="soccal-chk-left">
                                            <input type="checkbox" id="soccal-chk-holidays" ${this.showHolidays ? 'checked' : ''} style="accent-color:#15803d;">
                                            <span class="soccal-swatch" style="background:#15803d;"></span>
                                            <span>Festività in Italia</span>
                                        </span>
                                    </label>
                                </div>

                                <button type="button" id="soccal-refresh-brevo" class="social-btn social-btn-secondary" style="width:100%; font-size:0.8rem;" ${this.brevoLoading ? 'disabled' : ''}>
                                    <i class="fa-solid fa-arrows-rotate ${this.brevoLoading ? 'fa-spin' : ''}"></i> Aggiorna Newsletter Brevo
                                </button>
                            </aside>

                            <div class="soccal-board">
                                <div class="soccal-weekdays">
                                    <span>LUN</span><span>MAR</span><span>MER</span><span>GIO</span><span>VEN</span><span>SAB</span><span>DOM</span>
                                </div>
                                <div class="soccal-track" id="soccal-months-track" aria-label="Calendario mensile">
                                    ${this.renderMonthSlideHtml(prevYm.y, prevYm.m, dateMap, holidayMap)}
                                    ${this.renderMonthSlideHtml(curYm.y, curYm.m, dateMap, holidayMap)}
                                    ${this.renderMonthSlideHtml(nextYm.y, nextYm.m, dateMap, holidayMap)}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            this.bindEvents(root, allItems, dateMap, undatedItems);

            // Centra immediatamente la track sulla slide centrale (mese corrente) per lo scorrimento infinito laterale
            const track = document.getElementById('soccal-months-track');
            if (track) {
                this._isRepositioning = true;
                requestAnimationFrame(() => {
                    track.scrollLeft = track.clientWidth;
                    setTimeout(() => { this._isRepositioning = false; }, 60);
                });
            }
        },

        bindEvents: function (root, allItems, dateMap, undatedItems) {
            const byId = {};
            allItems.forEach(it => { byId[it.id] = it; });

            const btnToday = document.getElementById('soccal-btn-today');
            const btnPrev = document.getElementById('soccal-btn-prev');
            const btnNext = document.getElementById('soccal-btn-next');
            const btnNew = document.getElementById('soccal-btn-new');
            const btnUndated = document.getElementById('soccal-btn-undated');
            const btnMobFilt = document.getElementById('soccal-btn-mobile-filters');
            const btnMiniPrev = document.getElementById('soccal-mini-prev');
            const btnMiniNext = document.getElementById('soccal-mini-next');
            const btnRefreshBrevo = document.getElementById('soccal-refresh-brevo');
            const searchInput = document.getElementById('soccal-search');
            const areaSel = document.getElementById('soccal-flt-area');
            const statusSel = document.getElementById('soccal-flt-status');
            const holChk = document.getElementById('soccal-chk-holidays');
            const track = document.getElementById('soccal-months-track');

            if (btnToday) {
                btnToday.addEventListener('click', () => {
                    const t = getTodayParts();
                    this.jumpToYearMonth(t.y, t.m);
                });
            }
            if (btnPrev) btnPrev.addEventListener('click', () => this.stepMonth(-1));
            if (btnNext) btnNext.addEventListener('click', () => this.stepMonth(1));
            if (btnNew) {
                btnNew.addEventListener('click', () => {
                    if (window.SocialUI) window.SocialUI.switchSubtab('publish');
                });
            }
            if (btnUndated) {
                btnUndated.addEventListener('click', () => {
                    this.openListModal(
                        `Bozze senza data (${undatedItems.length})`,
                        undatedItems,
                        'Tutti i contenuti in coda hanno una data assegnata.'
                    );
                });
            }
            if (btnMobFilt) {
                btnMobFilt.addEventListener('click', () => {
                    this.mobileSidebarOpen = !this.mobileSidebarOpen;
                    const sb = document.getElementById('soccal-sidebar');
                    if (sb) sb.classList.toggle('open', this.mobileSidebarOpen);
                });
            }
            if (btnMiniPrev) {
                btnMiniPrev.addEventListener('click', () => {
                    const p = shiftYearMonth(this.miniYear, this.miniMonth, -1);
                    this.miniYear = p.y;
                    this.miniMonth = p.m;
                    this.render(this.posts);
                });
            }
            if (btnMiniNext) {
                btnMiniNext.addEventListener('click', () => {
                    const n = shiftYearMonth(this.miniYear, this.miniMonth, 1);
                    this.miniYear = n.y;
                    this.miniMonth = n.m;
                    this.render(this.posts);
                });
            }
            if (btnRefreshBrevo) {
                btnRefreshBrevo.addEventListener('click', () => this.fetchBrevoCampaigns(true));
            }
            if (searchInput) {
                searchInput.addEventListener('input', e => {
                    this.searchQuery = e.target.value || '';
                    this.render(this.posts);
                    const restored = document.getElementById('soccal-search');
                    if (restored) {
                        restored.focus();
                        restored.setSelectionRange(restored.value.length, restored.value.length);
                    }
                });
            }
            if (areaSel) {
                areaSel.addEventListener('change', e => {
                    this.areaFilter = e.target.value || 'all';
                    this.render(this.posts);
                });
            }
            if (statusSel) {
                statusSel.addEventListener('change', e => {
                    this.statusFilter = e.target.value || 'all';
                    this.render(this.posts);
                });
            }
            if (holChk) {
                holChk.addEventListener('change', e => {
                    this.showHolidays = !!e.target.checked;
                    this.render(this.posts);
                });
            }

            root.querySelectorAll('[data-cal-fmt]').forEach(chk => {
                chk.addEventListener('change', () => {
                    const k = chk.getAttribute('data-cal-fmt');
                    this.formats[k] = !!chk.checked;
                    this.render(this.posts);
                });
            });

            root.querySelectorAll('[data-strip-ym]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const [yy, mm] = btn.getAttribute('data-strip-ym').split('-').map(Number);
                    this.jumpToYearMonth(yy, mm);
                });
            });

            root.querySelectorAll('[data-mini-jump]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const [yy, mm] = btn.getAttribute('data-mini-jump').split('-').map(Number);
                    this.jumpToYearMonth(yy, mm);
                });
            });

            root.querySelectorAll('[data-cal-item-id]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const item = byId[btn.getAttribute('data-cal-item-id')];
                    if (item) this.openItemDetail(item);
                });
            });

            root.querySelectorAll('[data-cal-add-date]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const ymd = btn.getAttribute('data-cal-add-date');
                    if (window.SocialUI && typeof window.SocialUI.prefillNewContent === 'function') {
                        window.SocialUI.prefillNewContent({ scheduleLocal: `${ymd}T18:00` });
                    }
                });
            });

            root.querySelectorAll('[data-cal-more-date]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const ymd = btn.getAttribute('data-cal-more-date');
                    const list = dateMap[ymd] || [];
                    this.openListModal(`${this.formatItalianDate(ymd)} · ${list.length} contenuti`, list, 'Nessun contenuto in questo giorno.');
                });
            });

            // Scorrimento orizzontale infinito tramite finestra a 3 slide [prev, cur, next]
            if (track) {
                track.addEventListener('scroll', () => {
                    if (this._isRepositioning) return;
                    clearTimeout(this._scrollTimer);
                    this._scrollTimer = setTimeout(() => {
                        if (!track.clientWidth) return;
                        const idx = Math.round(track.scrollLeft / track.clientWidth);
                        if (idx === 0) {
                            const prev = shiftYearMonth(this.viewYear, this.viewMonth, -1);
                            this.jumpToYearMonth(prev.y, prev.m);
                        } else if (idx === 2) {
                            const next = shiftYearMonth(this.viewYear, this.viewMonth, 1);
                            this.jumpToYearMonth(next.y, next.m);
                        }
                    }, 110);
                });
            }
        }
    };

    window.SocialCalendarUI = SocialCalendarUI;
})();
