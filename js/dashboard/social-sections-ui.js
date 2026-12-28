// js/dashboard/social-sections-ui.js
// Modulo puramente additivo per le sottotab interne di "Social (IG & FB)" nell'Hub Admin:
// - Post: solo i veri Post da Firebase Storage + filtro semplice (Tutti / Fantaletteratura / Oroscopo / Portale & Giochi)
// - Storie: solo le vere Storie da Firebase Storage + filtro semplice + riquadro richiudibile per le 12 nuove Storie Giochi 2027 non ancora caricate
// - Reel: solo i veri Reel da Firebase Storage + filtro semplice + promemoria musica Settembre 2027 + riquadro richiudibile per nuovi Reel non ancora caricati
// - Rubriche, Idee e Caroselli: solo i veri Caroselli da Firebase Storage + filtro semplice + le 8 Palette ufficiali cliccabili
// - Regole & Prompt: Regolamento Social v1.0 + Generatore interattivo dei 4 Prompt Master (Antigravity + Canva)
// Nota: NON modifica SocialService né la pubblicazione su Firestore/Meta. La Newsletter resta separata.

(function () {
    'use strict';

    const ACTIVE_GAMES = [
        { id: 'fantaletteratura', name: 'Fantaletteratura', subject: 'Letteratura', promoReady: true, url: 'https://prof-memmo.github.io/games/fantaletteratura-dettagli.html' },
        { id: 'rotta-eroi', name: 'La Rotta degli Eroi', subject: 'Epica & Mito', promoReady: false, url: 'https://prof-memmo.github.io/games/rotta-eroi-dettagli.html' },
        { id: 'ops', name: 'Ops!', subject: 'Storia Investigativa', promoReady: false, url: 'https://prof-memmo.github.io/games/ops-dettagli.html' },
        { id: 'historygram', name: 'HistoryGram', subject: "Storia ('500 e '800)", promoReady: false, url: 'https://prof-memmo.github.io/games/historygram-dettagli.html' },
        { id: 'ruota-geografica', name: 'La Ruota Geografica', subject: 'Geografia a Squadre', promoReady: false, url: 'https://prof-memmo.github.io/games/ruota-geografica-dettagli.html' },
        { id: 'oratore', name: "L'Oratore", subject: 'Retorica & Debate', promoReady: false, url: 'https://prof-memmo.github.io/games/oratore-dettagli.html' },
        { id: 'palestra', name: 'Palestra di Riflessione', subject: 'Lingua & Pensiero', promoReady: false, url: 'https://prof-memmo.github.io/games/palestra-riflessione-dettagli.html' },
        { id: '15-minuti', name: '15 Minuti di Laboratorio', subject: 'Scrittura & Laboratorio', promoReady: false, url: 'https://prof-memmo.github.io/games/quindici-minuti-scrittura-dettagli.html' },
        { id: 'parla-con-me', name: 'Parla con me', subject: 'Italiano L2 & Inclusione', promoReady: false, url: 'https://prof-memmo.github.io/games/parla-con-me.html' },
        { id: 'quaderno-alternativo', name: 'Il mio quaderno alternativo', subject: 'Etica & Cittadinanza', promoReady: false, url: 'https://prof-memmo.github.io/games/quaderno-alternativo.html' },
        { id: 'fuori-registro', name: 'Fuori Registro', subject: 'Riflessione & Benessere', promoReady: false, url: 'https://prof-memmo.github.io/games/fuori-registro-dettagli.html' }
    ];

    // Solo i nuovi Reel non ancora caricati su Firebase (tutti gli altri 21 Reel sono già nella coda reale!)
    const NEW_UNSCHEDULED_REELS = [
        {
            id: 'reel-portale-2027',
            title: 'Nuovo Reel Portale Giochi — Lancio 5 Gennaio 2027',
            badge: 'Nuovo · 28,1s',
            dateLabel: 'Martedì 5 gennaio 2027 · 18:30',
            scheduleLocal: '2027-01-05T18:30',
            fileName: 'A.S. 2026-2027/Pubblicità/Reel portale - ANTEPRIMA.mp4',
            ctaUrl: 'https://prof-memmo.github.io/games/',
            notes: 'Sostituisce il vecchio "Reel inizio pubblicità" dell\'11 gennaio. Fissare in alto (Pin) sul profilo.',
            caption: `E se imparare iniziasse attraversando un portale? ✨

Dentro l'ecosistema Prof. Memmo – Games&Co. trovi giochi e laboratori digitali didattici e appassionanti per docenti, studenti e viandanti curiosi: esperienze attive, cooperative e inclusive pronte su LIM, computer o smartphone.

📚 Letteratura & Epica — Fantaletteratura · La Rotta degli Eroi
🌍 Storia & Geografia — Ops! · HistoryGram · La Ruota Geografica
✍️ Lingua & Scrittura — L'Oratore · Palestra di Riflessione · 15 Minuti di Laboratorio
💬 Inclusione & Cittadinanza — Parla con me · Il mio quaderno alternativo · Fuori Registro

👉 Scoprili e provali subito su prof-memmo.github.io/games

Qual è il primo gioco che proveresti? Scrivimelo nei commenti! 👇

#profmemmo #didatticaludica #impararegiocando #scuola #docenti #didatticainnovativa #giochididattici #scuolamedia #scuolaprimaria #italianoL2 #insegnare`
        },
        {
            id: 'promo-fantaletteratura-2027',
            title: 'Nuovo Video Promo — Fantaletteratura (Modello 5 Slide)',
            badge: 'Nuovo · 25,4s',
            dateLabel: 'Data da definire (organico + Meta Ads)',
            scheduleLocal: '2027-01-19T18:00',
            fileName: 'A.S. 2026-2027/Storie/Storie Giochi - ANTEPRIMA/PROMO_Fantaletteratura_COMPLETO_ANTEPRIMA.mp4',
            ctaUrl: 'https://prof-memmo.github.io/fantaletteratura/',
            notes: 'Standard ufficiale 5 Slide (spazio aperto 9:16, animazione logo originale, giochi non nozionistici con scorrimento e clic).',
            caption: `La letteratura non è mai stata così viva! ✨📚

Con Fantaletteratura scegli la tua squadra di autori, raccogli punti tra missioni e bonus, scali la classifica e metti alla prova il tuo spirito critico.

Non solo quiz: ti aspettano anche sfide di ragionamento, collegamenti e difesa del tuo autore per andare oltre il nozionismo e appassionarti davvero ai capolavori! 🪶💡

Un gioco didattico e appassionante pensato per docenti, studenti e viandanti curiosi.

👉 Provalo subito su prof-memmo.github.io/games

#ProfMemmo #Fantaletteratura #GiochiDidattici #DidatticaInnovativa #LetteraturaItaliana #Scuola #Gamification #ImparareGiocando`
        },
        {
            id: 'reel-gioco-rotta',
            title: 'Reel Gioco — La Rotta degli Eroi',
            badge: 'Non ancora in coda',
            dateLabel: 'Lunedì 22 marzo 2027 · 09:00 (consigliato)',
            scheduleLocal: '2027-03-22T09:00',
            fileName: 'A.S. 2026-2027/Reel giochi/IG - La rotta degli eroi - reel.mp4',
            ctaUrl: 'https://prof-memmo.github.io/games/rotta-eroi-dettagli.html',
            notes: 'Reel pronto in cartella Reel giochi (al momento non presente nella coda Hub).',
            caption: ''
        }
    ];

    // Solo le 12 nuove Storie Giochi 2027 non ancora caricate su Firebase (le 12 Storie Quiz e Oroscopo sono già in coda!)
    const NEW_STORIES_2027 = [
        { code: '00', dateLabel: '05/01/2027 · 18:30', scheduleLocal: '2027-01-05T18:30', title: 'Storia Portale Giochi (Rilancio)', theme: 'Subito dopo il Reel Portale', file: '00_2027-01-05_Storia_Portale_Giochi.mp4', url: 'https://prof-memmo.github.io/games/' },
        { code: '01', dateLabel: '12/01/2027 · 18:00', scheduleLocal: '2027-01-12T18:00', title: 'Storia — 15 Minuti di Laboratorio', theme: 'Ripresa ritmo quotidiano dopo le feste', file: '01_2027-01-12_Storia_15_Minuti_di_Laboratorio.mp4', url: 'https://prof-memmo.github.io/games/quindici-minuti-scrittura-dettagli.html' },
        { code: '02', dateLabel: '19/01/2027 · 18:30', scheduleLocal: '2027-01-19T18:30', title: 'Storia — Fantaletteratura', theme: 'In spalla al Reel Fantaletteratura', file: '02_2027-01-19_Storia_Fantaletteratura.mp4', url: 'https://prof-memmo.github.io/games/fantaletteratura-dettagli.html' },
        { code: '03', dateLabel: '02/02/2027 · 18:00', scheduleLocal: '2027-02-02T18:00', title: 'Storia — Palestra di Riflessione', theme: 'Avvio caroselli "Trova il tuo metodo"', file: '03_2027-02-02_Storia_Palestra_di_Riflessione.mp4', url: 'https://prof-memmo.github.io/games/palestra-riflessione-dettagli.html' },
        { code: '04', dateLabel: '16/02/2027 · 18:00', scheduleLocal: '2027-02-16T18:00', title: 'Storia — Parla con me', theme: 'Italiano L2 & Inclusione', file: '04_2027-02-16_Storia_Parla_con_me.mp4', url: 'https://prof-memmo.github.io/games/parla-con-me.html' },
        { code: '05', dateLabel: '02/03/2027 · 18:00', scheduleLocal: '2027-03-02T18:00', title: "Storia — L'Oratore", theme: 'Retorica & Debate', file: '05_2027-03-02_Storia_L_Oratore.mp4', url: 'https://prof-memmo.github.io/games/oratore-dettagli.html' },
        { code: '06', dateLabel: '16/03/2027 · 18:00', scheduleLocal: '2027-03-16T18:00', title: 'Storia — HistoryGram', theme: "Storia ('500 e '800)", file: '06_2027-03-16_Storia_HistoryGram.mp4', url: 'https://prof-memmo.github.io/games/historygram-dettagli.html' },
        { code: '07', dateLabel: '30/03/2027 · 18:00', scheduleLocal: '2027-03-30T18:00', title: 'Storia — Ops!', theme: 'Storia investigativa (prima di Pasqua)', file: '07_2027-03-30_Storia_Ops.mp4', url: 'https://prof-memmo.github.io/games/ops-dettagli.html' },
        { code: '08', dateLabel: '13/04/2027 · 18:00', scheduleLocal: '2027-04-13T18:00', title: 'Storia — La Rotta degli Eroi', theme: 'Epica & Mito (ripresa dopo Pasqua)', file: '08_2027-04-13_Storia_La_Rotta_degli_Eroi.mp4', url: 'https://prof-memmo.github.io/games/rotta-eroi-dettagli.html' },
        { code: '09', dateLabel: '27/04/2027 · 18:00', scheduleLocal: '2027-04-27T18:00', title: 'Storia — La Ruota Geografica', theme: 'Geografia a squadre', file: '09_2027-04-27_Storia_La_Ruota_Geografica.mp4', url: 'https://prof-memmo.github.io/games/ruota-geografica-dettagli.html' },
        { code: '10', dateLabel: '11/05/2027 · 18:00', scheduleLocal: '2027-05-11T18:00', title: 'Storia — Il mio quaderno alternativo', theme: 'Etica & Cittadinanza', file: '10_2027-05-11_Storia_Il_mio_quaderno_alternativo.mp4', url: 'https://prof-memmo.github.io/games/quaderno-alternativo.html' },
        { code: '11', dateLabel: '25/05/2027 · 18:00', scheduleLocal: '2027-05-25T18:00', title: 'Storia — Fuori Registro', theme: 'Riflessione & Benessere (chiusura anno)', file: '11_2027-05-25_Storia_Fuori_Registro.mp4', url: 'https://prof-memmo.github.io/games/fuori-registro-dettagli.html' }
    ];

    const HUB_PALETTES = [
        { name: 'Grigio Perla', bg: '#e6e8ee', text: '#111827', accent: '#3730a3' },
        { name: 'Sabbia / Avorio', bg: '#efe7d6', text: '#1c1914', accent: '#7c4d12' },
        { name: 'Lavanda', bg: '#cbb8f6', text: '#141024', accent: '#361873' },
        { name: 'Bianco', bg: '#ffffff', text: '#14141c', accent: '#4c1d95' },
        { name: 'Verde Prof. Memmo', bg: '#7fe068', text: '#111827', accent: '#14532d' },
        { name: 'Giallo Prof. Memmo', bg: '#fde047', text: '#111827', accent: '#854d0e' },
        { name: 'Celeste Prof. Memmo', bg: '#bae6fd', text: '#0f172a', accent: '#0369a1' },
        { name: 'Rosso Prof. Memmo', bg: '#ef4444', text: '#ffffff', accent: '#fef08a' }
    ];

    const SOCIAL_PILLARS = [
        { num: '01', title: 'Font DynaPuff', text: 'Font ufficiale social su tutti i formati (Post, Caroselli, Storie, Reel).' },
        { num: '02', title: 'Spazio aperto 9:16', text: 'Nessuna cornice rettangolare chiusa e nessuna card bianca gigante nei video; sfondo arioso con stelline fino ai margini laterali.' },
        { num: '03', title: 'Logo Prof. Memmo centrato', text: "Logo circolare centrato al millimetro sull'asse orizzontale sia in apertura (Slide 1) sia in chiusura (Slide 5)." },
        { num: '04', title: 'ZERO numeri fissi', text: 'Mai scrivere numeri fissi di giochi, autori o minigiochi: ogni asset resta evergreen negli anni.' },
        { num: '05', title: 'Target sempre inclusivo', text: 'Rivolgersi sempre a docenti, studenti e viandanti curiosi. Formula chiave: "giochi didattici e appassionanti".' },
        { num: '06', title: 'ZERO riferimenti a Sanremo', text: 'Identità autonoma al 100%: mai citare Sanremo o Fantasanremo in grafiche, video o testi.' },
        { num: '07', title: 'Solo giochi attivi', text: 'Verificare sempre main:giochi.html ed escludere automaticamente i giochi nascosti o in lavorazione.' },
        { num: '08', title: '100% Promo-ready & Safe Zone', text: 'Mai "Link in bio" né finti bottoni cliccabili. Liberi i primi 140px in alto e gli ultimi 380px in basso per CTA Meta Ads. URL pulito: prof-memmo.github.io/games.' },
        { num: '09', title: 'Gameplay reali & Oltre il nozionismo', text: 'Mai schermate di login. Scorrimento reale, clic ben visibili (~3s a dinamica), Prof. Memmo a mezzobusto centrato nel cerchio, ritratti 1:1 senza schiacciamenti.' },
        { num: '10', title: 'Sonic Branding & Rinnovo Settembre', text: "Musica coerente per l'intero anno scolastico; promemoria obbligatorio cambio firma musicale ogni settembre (prossimo: Settembre 2027)." }
    ];

    const SocialSectionsUI = {
        posts: [],
        rubricFilter: {
            stories: 'all',
            reels: 'all',
            rubriche: 'all'
        },
        promptGame: 'Fantaletteratura',
        promptSubject: 'Letteratura',
        promptFormatMode: 'Video Promo / Reel 25-28s (5 Slide)',
        promptExtra: '',
        _stylesInjected: false,

        esc: function (str) {
            return String(str == null ? '' : str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        },

        injectStyles: function () {
            if (this._stylesInjected || document.getElementById('social-sections-scoped-styles')) return;
            this._stylesInjected = true;
            const style = document.createElement('style');
            style.id = 'social-sections-scoped-styles';
            style.textContent = `
                .socsec-stack { display: flex; flex-direction: column; gap: 18px; }
                .socsec-hero { padding: 18px 20px; border-radius: 12px; border: 1px solid #cbd5e1; background: #ffffff; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }
                .socsec-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 12px; }
                .socsec-grid-2 { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
                @media (min-width: 820px) { .socsec-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
                .socsec-card { padding: 14px 16px; border-radius: 12px; border: 1px solid #cbd5e1; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
                .socsec-card-muted { background: #f8fafc; }
                .socsec-alert { padding: 14px 16px; border-radius: 10px; border-left: 4px solid #d97706; background: #fffbeb; border-top: 1px solid #fde68a; border-right: 1px solid #fde68a; border-bottom: 1px solid #fde68a; color: #78350f; font-size: 0.86rem; line-height: 1.45; }
                .socsec-code-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; background: #f1f5f9; border: 1px solid #cbd5e1; color: #0f172a; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.75rem; word-break: break-all; }
                .socsec-palette-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; }
                @media (min-width: 960px) { .socsec-palette-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
                .socsec-swatch { padding: 12px; border-radius: 10px; border: 1px solid #cbd5e1; cursor: pointer; text-align: left; min-height: 76px; display: flex; flex-direction: column; justify-content: space-between; transition: transform 0.12s ease; }
                .socsec-swatch:hover { transform: translateY(-2px); }
                .socsec-pillar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
                .socsec-pillar { padding: 14px; border-radius: 10px; border: 1px solid #cbd5e1; background: #f8fafc; }
                .socsec-prompt-box { width: 100%; min-height: 155px; padding: 12px; border-radius: 8px; border: 1px solid #94a3b8; background: #f8fafc; color: #0f172a; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.8rem; line-height: 1.45; resize: vertical; }
                .socsec-game-chip { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 999px; font-size: 0.8rem; font-weight: 700; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; }
                .socsec-game-chip.ready { background: #ecfdf5; border-color: #6ee7b7; color: #065f46; }
                .socsec-details summary { cursor: pointer; font-weight: 800; color: #0f172a; font-size: 0.96rem; list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 0; }
                .socsec-details summary::-webkit-details-marker { display: none; }
            `;
            document.head.appendChild(style);
        },

        onSocialPostsUpdated: function (posts) {
            this.posts = Array.isArray(posts) ? posts : [];
            if (window.SocialUI && window.SocialUI.activeSubtab) {
                const cur = window.SocialUI.activeSubtab;
                if (['stories', 'reels', 'rubriche', 'rules'].includes(cur)) {
                    this.renderSubtab(cur, this.posts);
                }
            }
        },

        copyText: function (text, label) {
            const done = () => {
                if (window.SocialUI && window.SocialUI.showToast) {
                    window.SocialUI.showToast(`${label || 'Testo'} copiato negli appunti!`);
                }
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(done).catch(() => this.fallbackCopy(text, done));
            } else {
                this.fallbackCopy(text, done);
            }
        },

        fallbackCopy: function (text, cb) {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); } catch (e) {}
            document.body.removeChild(ta);
            if (cb) cb();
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

        findMatchingQueuePost: function (format, titleHint, scheduleLocal) {
            const ymd = (scheduleLocal || '').slice(0, 10);
            const norm = String(titleHint || '').toLowerCase();
            return this.posts.find(p => {
                if (p.format !== format) return false;
                const pTitle = String(p.title || '').toLowerCase();
                const pDate = (p.scheduledAt && window.SocialUI && window.SocialUI.toLocalDateTimeInputValue)
                    ? window.SocialUI.toLocalDateTimeInputValue(p.scheduledAt).slice(0, 10)
                    : '';
                if (norm && pTitle && (pTitle.includes(norm) || norm.includes(pTitle))) return true;
                if (ymd && pDate && ymd === pDate && norm.split(' ')[0] && pTitle.includes(norm.split(' ')[0])) return true;
                return false;
            }) || null;
        },

        // Coda reale del formato della tab con UN SOLO filtro semplice: Tutti / Fantaletteratura / Oroscopo / Portale & Giochi
        renderFormatQueueSection: function (tabKey, format, heading, badgeStyle, emptyMsg) {
            const activeRubric = this.rubricFilter[tabKey] || 'all';
            const allFormat = this.posts.filter(p => p.format === format);
            const filtered = allFormat.filter(p => {
                if (activeRubric === 'all') return true;
                return this.classifyArea(p) === activeRubric;
            });

            const fantaCount = allFormat.filter(p => this.classifyArea(p) === 'fanta').length;
            const oroCount = allFormat.filter(p => this.classifyArea(p) === 'oroscopo').length;
            const giochiCount = allFormat.filter(p => this.classifyArea(p) === 'giochi').length;

            const filterButtons = [
                { id: 'all', label: `Tutti (${allFormat.length})`, icon: '' },
                { id: 'fanta', label: `Fantaletteratura (${fantaCount})`, icon: 'fa-solid fa-feather-pointed' },
                { id: 'oroscopo', label: `Oroscopo (${oroCount})`, icon: 'fa-solid fa-moon' },
                { id: 'giochi', label: `Portale & Giochi (${giochiCount})`, icon: 'fa-solid fa-gamepad' }
            ];

            const filterBarHtml = `
                <div class="social-filter-bar" style="margin-bottom:14px;">
                    ${filterButtons.map(b => `
                        <button type="button" class="social-filter-btn ${activeRubric === b.id ? 'active' : ''}" data-rubric-tab="${tabKey}" data-rubric-val="${b.id}">
                            ${b.icon ? `<i class="${b.icon}"></i> ` : ''}${b.label}
                        </button>
                    `).join('')}
                </div>
            `;

            const cardsHtml = filtered.length === 0
                ? `<div style="padding:24px; text-align:center; color:#475569; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; font-size:0.88rem;">${this.esc(emptyMsg)}</div>`
                : filtered.map(post => window.SocialUI && typeof window.SocialUI.renderQueueCardHtml === 'function'
                    ? window.SocialUI.renderQueueCardHtml(post)
                    : ''
                ).join('');

            return `
                <div class="glass-panel" style="padding:18px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                        <h4 style="margin:0; color:#0f172a; font-size:1.02rem; font-weight:800;">
                            <i class="fa-solid fa-list-check" style="color:#047857;"></i> ${this.esc(heading)}
                        </h4>
                        <span class="social-badge" style="${badgeStyle}">${filtered.length} di ${allFormat.length}</span>
                    </div>
                    ${filterBarHtml}
                    ${cardsHtml}
                </div>
            `;
        },

        bindRubricFilter: function (root, tabKey) {
            if (!root) return;
            root.querySelectorAll(`[data-rubric-tab="${tabKey}"]`).forEach(btn => {
                btn.addEventListener('click', () => {
                    this.rubricFilter[tabKey] = btn.getAttribute('data-rubric-val') || 'all';
                    this.renderSubtab(tabKey, this.posts);
                });
            });
        },

        classifyPostOrCarouselType: function (post) {
            if (this.classifyArea(post) === 'oroscopo') return 'oroscopo';
            const id = String((post && post.id) || '');
            const title = String((post && post.title) || '').trim();
            if (post.format === 'post' || id.startsWith('plan2027_post_') || /^post\b/i.test(title)) {
                return 'post';
            }
            return 'carousel';
        },

        renderSubtab: function (subtabId, posts) {
            this.injectStyles();
            if (Array.isArray(posts)) this.posts = posts;

            if (subtabId === 'stories') this.renderStoriesTab();
            else if (subtabId === 'reels') this.renderReelsTab();
            else if (subtabId === 'rubriche') this.renderRubricheTab();
            else if (subtabId === 'rules') this.renderRulesTab();
        },

        // ==========================================================
        // TAB 5: STORIE (Solo vere Storie da Firebase + riquadro richiudibile 12 nuove Storie 2027)
        // ==========================================================
        renderStoriesTab: function () {
            const root = document.getElementById('social-subtab-panel-stories');
            if (!root) return;

            let scheduledNewCount = 0;
            const cardsHtml = NEW_STORIES_2027.map(item => {
                const match = this.findMatchingQueuePost('story', item.title, item.scheduleLocal);
                if (match) scheduledNewCount++;
                const statusBadge = match
                    ? `<span class="social-badge" style="background:#d1fae5; color:#065f46; border-color:#6ee7b7;"><i class="fa-solid fa-circle-check"></i> Già in coda</span>`
                    : `<span class="social-badge" style="background:#eff6ff; color:#1e40af; border-color:#bfdbfe;"><i class="fa-solid fa-film"></i> Nuovo MP4 8s</span>`;
                return `
                    <div class="socsec-card">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
                                <span style="font-weight:800; color:#0f172a; font-size:0.84rem;">#${this.esc(item.code)} · ${this.esc(item.dateLabel)}</span>
                                ${statusBadge}
                            </div>
                            <div style="font-weight:800; color:#0f172a; font-size:0.94rem; margin-bottom:4px;">${this.esc(item.title)}</div>
                            <div style="font-size:0.8rem; color:#475569; margin-bottom:8px;">${this.esc(item.theme)}</div>
                            <div class="socsec-code-pill"><i class="fa-regular fa-file-video"></i> ${this.esc(item.file)}</div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" style="flex:1;" data-prep-story="${this.esc(item.code)}">
                                <i class="fa-solid fa-calendar-plus"></i> ${match ? 'Apri in Pubblicazione' : 'Prepara'}
                            </button>
                            <button type="button" class="social-btn social-btn-secondary" data-copy-url="${this.esc(item.url)}" title="Copia URL Promo CTA">
                                <i class="fa-solid fa-link"></i>
                            </button>
                        </div>
                    </div>
                `;
            }).join('');

            root.innerHTML = `
                <div class="socsec-stack">
                    <div class="socsec-hero">
                        <div>
                            <h3 style="margin:0 0 4px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                <i class="fa-solid fa-clock-rotate-left" style="color:#7c3aed;"></i> Storie (9:16)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Tutte le tue Storie caricate su Firebase (Quiz, Oroscopo, Giochi) con le loro anteprime reali.
                            </p>
                        </div>
                        <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'story', title: 'Nuova Storia Prof. Memmo' })">
                            <i class="fa-solid fa-plus"></i> Nuova Storia
                        </button>
                    </div>

                    ${this.renderFormatQueueSection('stories', 'story', 'Storie in Coda e Storico', 'background:#f3e8ff; color:#6b21a8; border-color:#d8b4fe;', 'Nessuna Storia presente in questo filtro.')}

                    <div class="glass-panel" style="padding:18px;">
                        <details class="socsec-details">
                            <summary>
                                <span><i class="fa-solid fa-wand-magic-sparkles" style="color:#1d4ed8;"></i> Nuove Storie Giochi 2027 da caricare (${NEW_STORIES_2027.length - scheduledNewCount} da programmare · cartella Storie Giochi 2027)</span>
                                <span class="social-badge" style="background:#eef2ff; color:#312e81; border-color:#a5b4fc;">Apri elenco</span>
                            </summary>
                            <div class="socsec-grid" style="margin-top:14px;">${cardsHtml}</div>
                        </details>
                    </div>
                </div>
            `;

            this.bindRubricFilter(root, 'stories');

            root.querySelectorAll('[data-prep-story]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const item = NEW_STORIES_2027.find(s => s.code === btn.getAttribute('data-prep-story'));
                    if (!item) return;
                    const existing = this.findMatchingQueuePost('story', item.title, item.scheduleLocal);
                    if (existing && existing.status !== 'published') {
                        window.SocialUI.startEdit(existing.id);
                        return;
                    }
                    window.SocialUI.prefillNewContent({
                        format: 'story',
                        title: item.title,
                        scheduleLocal: item.scheduleLocal,
                        caption: '',
                        fileHint: `Seleziona il file: social/A.S. 2026-2027/Storie/Storie Giochi 2027/${item.file}`
                    });
                });
            });

            root.querySelectorAll('[data-copy-url]').forEach(btn => {
                btn.addEventListener('click', () => this.copyText(btn.getAttribute('data-copy-url') || '', 'URL Promo CTA'));
            });
        },

        // ==========================================================
        // TAB 6: REEL (Solo veri Reel da Firebase + promemoria musica + nuovi non caricati)
        // ==========================================================
        renderReelsTab: function () {
            const root = document.getElementById('social-subtab-panel-reels');
            if (!root) return;

            const newReelsHtml = NEW_UNSCHEDULED_REELS.map(r => {
                const match = this.findMatchingQueuePost('reel', r.title, r.scheduleLocal);
                return `
                    <div class="socsec-card">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                                <span style="font-weight:800; color:#0f172a; font-size:0.84rem;"><i class="fa-regular fa-calendar"></i> ${this.esc(r.dateLabel)}</span>
                                <span class="social-badge" style="background:#dbeafe; color:#1e40af; border-color:#93c5fd;">${this.esc(r.badge)}</span>
                            </div>
                            <h4 style="margin:0 0 6px 0; color:#0f172a; font-size:0.98rem; font-weight:800;">${this.esc(r.title)}</h4>
                            <p style="margin:0 0 8px 0; font-size:0.82rem; color:#334155; line-height:1.4;">${this.esc(r.notes)}</p>
                            <div class="socsec-code-pill"><i class="fa-regular fa-file-video"></i> ${this.esc(r.fileName)}</div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" style="flex:1;" data-prep-reel="${this.esc(r.id)}">
                                <i class="fa-solid fa-calendar-plus"></i> ${match ? 'Apri in Pubblicazione' : 'Prepara (+ Didascalia)'}
                            </button>
                            ${r.caption ? `<button type="button" class="social-btn social-btn-secondary" data-copy-reel-caption="${this.esc(r.id)}"><i class="fa-regular fa-copy"></i> Didascalia</button>` : ''}
                        </div>
                    </div>
                `;
            }).join('');

            const gamesTrackerHtml = ACTIVE_GAMES.map(g => `
                <span class="socsec-game-chip ${g.promoReady ? 'ready' : ''}">
                    <i class="fa-solid ${g.promoReady ? 'fa-circle-check' : 'fa-hourglass-half'}"></i>
                    ${this.esc(g.name)} <span style="opacity:0.7; font-weight:600;">(${this.esc(g.subject)})</span>
                </span>
            `).join('');

            root.innerHTML = `
                <div class="socsec-stack">
                    <div class="socsec-hero">
                        <div>
                            <h3 style="margin:0 0 4px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                <i class="fa-solid fa-film" style="color:#db2777;"></i> Reel &amp; Video Promo (9:16)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Tutti i tuoi Reel caricati su Firebase (Fantaletteratura, Portale, Giochi) con anteprima video.
                            </p>
                        </div>
                        <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'reel', title: 'Nuovo Reel Prof. Memmo' })">
                            <i class="fa-solid fa-plus"></i> Nuovo Reel
                        </button>
                    </div>

                    <div class="socsec-alert">
                        <strong><i class="fa-solid fa-music"></i> Promemoria Sonic Branding — Settembre 2027 (A.S. 2027–2028):</strong>
                        rinnovare la firma musicale all'inizio del nuovo anno scolastico (e abbinare sempre una Storia dedicata a ogni Reel di Fantaletteratura).
                    </div>

                    ${this.renderFormatQueueSection('reels', 'reel', 'Reel in Coda e Storico', 'background:#fce7f3; color:#9d174d; border-color:#f9a8d4;', 'Nessun Reel presente in questo filtro.')}

                    <div class="glass-panel" style="padding:18px;">
                        <details class="socsec-details">
                            <summary>
                                <span><i class="fa-solid fa-rocket" style="color:#1d4ed8;"></i> Nuovi Reel / Promo non ancora caricati su Firebase (${NEW_UNSCHEDULED_REELS.length}) + Stato Giochi</span>
                                <span class="social-badge" style="background:#dbeafe; color:#1e40af; border-color:#93c5fd;">Apri elenco</span>
                            </summary>
                            <div class="socsec-grid-2" style="margin-top:14px; margin-bottom:16px;">${newReelsHtml}</div>
                            <div style="font-size:0.84rem; font-weight:800; color:#0f172a; margin-bottom:8px;">Stato Video Promo 5 Slide (Solo giochi attivi):</div>
                            <div style="display:flex; gap:8px; flex-wrap:wrap;">${gamesTrackerHtml}</div>
                        </details>
                    </div>
                </div>
            `;

            this.bindRubricFilter(root, 'reels');

            root.querySelectorAll('[data-prep-reel]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const item = NEW_UNSCHEDULED_REELS.find(r => r.id === btn.getAttribute('data-prep-reel'));
                    if (!item) return;
                    const existing = this.findMatchingQueuePost('reel', item.title, item.scheduleLocal);
                    if (existing && existing.status !== 'published') {
                        window.SocialUI.startEdit(existing.id);
                        return;
                    }
                    window.SocialUI.prefillNewContent({
                        format: 'reel',
                        title: item.title,
                        scheduleLocal: item.scheduleLocal,
                        caption: item.caption || '',
                        fileHint: `Seleziona il file: social/${item.fileName}`
                    });
                });
            });

            root.querySelectorAll('[data-copy-reel-caption]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const item = NEW_UNSCHEDULED_REELS.find(r => r.id === btn.getAttribute('data-copy-reel-caption'));
                    if (item && item.caption) this.copyText(item.caption, `Didascalia ${item.title}`);
                });
            });
        },

        // ==========================================================
        // TAB 6: POST E CAROSELLI (Tutti i Post 1-3 slide + Caroselli + Oroscopo, senza Fantaletteratura)
        // ==========================================================
        renderRubricheTab: function () {
            const root = document.getElementById('social-subtab-panel-rubriche');
            if (!root) return;

            const activeFilter = this.rubricFilter.rubriche || 'all';
            const allItems = this.posts.filter(p => p.format === 'post' || p.format === 'carousel');
            const postCount = allItems.filter(p => this.classifyPostOrCarouselType(p) === 'post').length;
            const carCount = allItems.filter(p => this.classifyPostOrCarouselType(p) === 'carousel').length;
            const oroCount = allItems.filter(p => this.classifyPostOrCarouselType(p) === 'oroscopo').length;

            const filtered = allItems.filter(p => {
                if (activeFilter === 'all') return true;
                return this.classifyPostOrCarouselType(p) === activeFilter;
            });

            const filterButtons = [
                { id: 'all', label: `Tutti (${allItems.length})`, icon: '' },
                { id: 'post', label: `Post (${postCount})`, icon: 'fa-solid fa-image' },
                { id: 'carousel', label: `Caroselli (${carCount})`, icon: 'fa-solid fa-images' },
                { id: 'oroscopo', label: `Oroscopo (${oroCount})`, icon: 'fa-solid fa-moon' }
            ];

            const filterBarHtml = `
                <div class="social-filter-bar" style="margin-bottom:14px;">
                    ${filterButtons.map(b => `
                        <button type="button" class="social-filter-btn ${activeFilter === b.id ? 'active' : ''}" data-rubric-tab="rubriche" data-rubric-val="${b.id}">
                            ${b.icon ? `<i class="${b.icon}"></i> ` : ''}${b.label}
                        </button>
                    `).join('')}
                </div>
            `;

            const cardsHtml = filtered.length === 0
                ? '<div style="padding:24px; text-align:center; color:#475569; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; font-size:0.88rem;">Nessun contenuto presente in questo filtro.</div>'
                : filtered.map(post => window.SocialUI && typeof window.SocialUI.renderQueueCardHtml === 'function'
                    ? window.SocialUI.renderQueueCardHtml(post)
                    : ''
                ).join('');

            const paletteHtml = HUB_PALETTES.map(p => `
                <button type="button" class="socsec-swatch" data-copy-hex="${this.esc(p.bg)}" style="background:${this.esc(p.bg)}; color:${this.esc(p.text)};">
                    <span style="font-weight:800; font-size:0.84rem;">${this.esc(p.name)}</span>
                    <span style="font-family:ui-monospace, monospace; font-size:0.75rem; opacity:0.85;">${this.esc(p.bg)} · accento ${this.esc(p.accent)}</span>
                </button>
            `).join('');

            root.innerHTML = `
                <div class="socsec-stack">
                    <div class="socsec-hero">
                        <div>
                            <h3 style="margin:0 0 4px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                <i class="fa-solid fa-images" style="color:#d97706;"></i> Post e Caroselli (4:5 · 1080×1350)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Tutti i tuoi Post mensili (1–3 slide), Caroselli editoriali (Come funziona?, Trova il tuo metodo) e Oroscopo caricati su Firebase.
                            </p>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'post', title: 'Nuovo Post Prof. Memmo' })">
                                <i class="fa-solid fa-plus"></i> Nuovo Post
                            </button>
                            <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'carousel', title: 'Nuovo Carosello Prof. Memmo' })">
                                <i class="fa-solid fa-images"></i> Nuovo Carosello
                            </button>
                            <button type="button" class="social-btn social-btn-secondary" onclick="window.SocialUI.switchSubtab('horoscope')">
                                <i class="fa-solid fa-moon"></i> Vai a Oroscopo
                            </button>
                        </div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                            <h4 style="margin:0; color:#0f172a; font-size:1.02rem; font-weight:800;">
                                <i class="fa-solid fa-list-check" style="color:#047857;"></i> Post e Caroselli in Coda e Storico
                            </h4>
                            <span class="social-badge" style="background:#fef3c7; color:#92400e; border-color:#fcd34d;">${filtered.length} di ${allItems.length}</span>
                        </div>
                        ${filterBarHtml}
                        ${cardsHtml}
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <h4 style="margin:0 0 10px 0; color:#0f172a; font-size:1rem; font-weight:800;">
                            <i class="fa-solid fa-palette" style="color:#7c3aed;"></i> Le 8 Palette Ufficiali Hub (clicca per copiare l'HEX in Canva)
                        </h4>
                        <div class="socsec-palette-grid">${paletteHtml}</div>
                    </div>
                </div>
            `;

            this.bindRubricFilter(root, 'rubriche');

            root.querySelectorAll('[data-copy-hex]').forEach(btn => {
                btn.addEventListener('click', () => this.copyText(btn.getAttribute('data-copy-hex') || '', 'Codice colore HEX'));
            });
        },

        // ==========================================================
        // TAB 8: REGOLE & PROMPT (Regolamento v1.0 + 4 Prompt Master Live)
        // ==========================================================
        buildMasterPrompts: function () {
            const game = (this.promptGame || 'Fantaletteratura').trim();
            const subject = (this.promptSubject || 'Didattica Ludica').trim();
            const extra = (this.promptExtra || '').trim();
            const extraLine = extra ? `\nFocus / dettaglio richiesto: ${extra}.` : '';

            return {
                antigravity: `Seguendo scrupolosamente le nostre Regole Operative e il Regolamento Social (prof-memmo-social-rules.md), prepara prima un'ANTEPRIMA del "${this.promptFormatMode}" per "${game}" (materia/tema: ${subject}).${extraLine}

Vincoli obbligatori:
- Verifica prima che il gioco sia attivo/visibile su main:giochi.html.
- Formato 1080x1920 (9:16), 30fps, H.264 + AAC, spazio aperto a tutto schermo (NO cornici rettangolari chiuse, NO card bianca gigante in chiusura), font DynaPuff, stelline scintillanti fino ai margini laterali.
- Slide 1: logo Prof. Memmo piccolo centrato in alto, cerchi concentrici, animazione elastica pop del logo del gioco, pillola materia sotto.
- Slide 2-4 (se Promo/Reel): intestazione simmetrica [Logo Prof. Memmo · Pillola · Mini-logo Gioco], schermate reali del sito (MAI login), valorizzazione delle dinamiche non nozionistiche con scorrimento fluido e clic ben leggibili (~3s a dinamica), Prof. Memmo a mezzobusto centrato nel cerchio con fumetto animato.
- Slide 5: chiusura aperta Promo-ready con logo Prof. Memmo centrato in alto, ZERO numeri fissi, ZERO citazioni Sanremo, target inclusivo (docenti, studenti e viandanti curiosi), formula "giochi didattici e appassionanti", NESSUN "Link in bio" o finto bottone, fascia bassa libera per CTA Meta Ads, URL pulito prof-memmo.github.io/games.
- Allega (se Reel/Promo) la didascalia .txt pronta per organico + Meta Ads.
- Non modificare nessun file del sito né sovrascrivere originali; fammi prima vedere l'anteprima e fermati al checkpoint.`,

                canva45: `Crea un Post singolo o Carosello (5-7 slide) formato 1080x1350 (4:5) per "Prof. Memmo · Games&Co." dedicato a "${game}" (${subject}).${extraLine}
Stile grafico: pulito, luminoso, moderno ed educativo. Font principale obbligatorio: DynaPuff (titoli Bold, testi Regular/Medium).
Palette: usa una delle palette ufficiali Prof. Memmo (Grigio Perla #e6e8ee, Sabbia #efe7d6, Lavanda #cbb8f6, Bianco #ffffff, Verde #7fe068, Giallo #fde047, Celeste #bae6fd) con testo ad alto contrasto (#0f172a) e accenti blu portale (#1d4ed8) o oro (#fbbf24).
Regole di contenuto:
- Rivolgiti sempre a docenti, studenti e viandanti curiosi.
- Usa l'idea di "giochi didattici e appassionanti".
- NON inserire numeri fissi di giochi o autori (contenuto evergreen).
- NON citare Sanremo o Fantasanremo.
- NON scrivere "Link in bio" e NON disegnare finti pulsanti cliccabili.
- Inserisci in alto il logo circolare Prof. Memmo centrato e chiudi l'ultima slide con "Provalo su prof-memmo.github.io/games".`,

                canva916: `Progetta una grafica/video verticale 1080x1920 (9:16) per "Prof. Memmo · Games&Co." dedicata a "${game}" (${subject}).${extraLine}
Layout: tutto schermo aperto 9:16 (NESSUNA cornice chiusa esterna, NESSUNA card bianca gigante che racchiude tutto).
Sfondo: sfumatura ariosa celeste chiarissimo -> bianco (#F0F7FF -> #FFFFFF -> #E8F2FF) con stelline scintillanti a 4 punte oro (#FBBF24) e blu (#3B82F6) diffuse anche sui bordi laterali.
Tipografia: font DynaPuff.
Safe Zone obbligatorie: lascia liberi i primi 140px in alto e gli ultimi 380px in basso per interfaccia Instagram e pulsante CTA Meta Ads.
Elementi: logo circolare Prof. Memmo centrato in alto, animazione elastica (Pop/Bounce) per il logo del gioco al centro con pillola della materia sotto, testi brevi e ad alto contrasto.
Vincoli tassativi: zero numeri fissi, zero riferimenti a Sanremo, target inclusivo (docenti, studenti e viandanti), niente "Link in bio", chiusura con "PROVALO SUBITO!" e "prof-memmo.github.io/games".`,

                caption: `Scrivi una didascalia Instagram & Facebook (valida sia per pubblicazione organica sia come testo principale per Meta Ads) per "${game}" (${subject}) di Prof. Memmo · Games&Co.${extraLine}
Struttura:
1. Hook iniziale breve e coinvolgente (1 riga + 1-2 emoji sobrie).
2. Valore concreto: cosa si fa davvero nel gioco, valorizzando anche le sfide oltre il nozionismo (ragionamento, creatività, collegamenti).
3. Inclusività: specifica chiaramente che è un gioco didattico e appassionante per docenti, studenti e viandanti curiosi.
4. Chiusura pulita: "👉 Provalo subito su prof-memmo.github.io/games".
5. 6-8 hashtag mirati (#ProfMemmo + tema/gioco).
Divieti assoluti: ZERO numeri fissi di giochi/autori/minigiochi, ZERO riferimenti a Sanremo, ZERO "Link in bio".`
            };
        },

        updatePromptTextareas: function () {
            const prompts = this.buildMasterPrompts();
            const map = {
                'soc-prompt-antigravity': prompts.antigravity,
                'soc-prompt-canva45': prompts.canva45,
                'soc-prompt-canva916': prompts.canva916,
                'soc-prompt-caption': prompts.caption
            };
            Object.keys(map).forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = map[id];
            });
        },

        renderRulesTab: function () {
            const root = document.getElementById('social-subtab-panel-rules');
            if (!root) return;

            const prompts = this.buildMasterPrompts();
            const gameOptions = [
                { name: 'Portale Prof. Memmo · Games&Co.', subject: 'Ecosistema Completo' },
                ...ACTIVE_GAMES.map(g => ({ name: g.name, subject: g.subject }))
            ];

            const pillarsHtml = SOCIAL_PILLARS.map(p => `
                <div class="socsec-pillar">
                    <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
                        <span style="background:#1d4ed8; color:#ffffff; font-weight:800; font-size:0.74rem; padding:2px 8px; border-radius:999px;">${p.num}</span>
                        <strong style="color:#0f172a; font-size:0.9rem;">${this.esc(p.title)}</strong>
                    </div>
                    <div style="font-size:0.83rem; color:#334155; line-height:1.45;">${this.esc(p.text)}</div>
                </div>
            `).join('');

            root.innerHTML = `
                <div class="socsec-stack">
                    <div class="socsec-hero">
                        <div>
                            <h3 style="margin:0 0 4px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                <i class="fa-solid fa-book-open" style="color:#1d4ed8;"></i> Regolamento Social v1.0 &amp; Prompt Pronti (Antigravity + Canva)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Regole permanenti valide per A.S. 2026–2027, A.S. 2027–2028 e anni successivi. Sincronizzate con Antigravity e cartella <code>social/</code>.
                            </p>
                        </div>
                        <span class="social-badge" style="background:#d1fae5; color:#065f46; border-color:#6ee7b7;">
                            <i class="fa-solid fa-shield-check"></i> Sincronizzato con Regole Globali
                        </span>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <h4 style="margin:0 0 12px 0; color:#0f172a; font-size:1.05rem; font-weight:800;">
                            <i class="fa-solid fa-wand-magic-sparkles" style="color:#7c3aed;"></i> Generatore Rapido Prompt (Copia in 1 clic per Antigravity o Canva)
                        </h4>

                        <div class="social-form-row" style="margin-bottom:16px;">
                            <div class="social-field">
                                <label for="soc-rules-game-sel">Gioco / Progetto</label>
                                <select id="soc-rules-game-sel" class="social-select">
                                    ${gameOptions.map(o => `<option value="${this.esc(o.name)}" data-subject="${this.esc(o.subject)}" ${o.name === this.promptGame ? 'selected' : ''}>${this.esc(o.name)}</option>`).join('')}
                                </select>
                            </div>
                            <div class="social-field">
                                <label for="soc-rules-subject-inp">Materia / Tema</label>
                                <input type="text" id="soc-rules-subject-inp" class="social-input" value="${this.esc(this.promptSubject)}" placeholder="Es. Letteratura, Storia, Inclusione...">
                            </div>
                            <div class="social-field">
                                <label for="soc-rules-mode-sel">Formato per Antigravity</label>
                                <select id="soc-rules-mode-sel" class="social-select">
                                    <option value="Video Promo / Reel 25-28s (5 Slide)" ${this.promptFormatMode.startsWith('Video Promo') ? 'selected' : ''}>Video Promo / Reel 25–28s (5 Slide)</option>
                                    <option value="Storia animata 8s (9:16 Promo-ready)" ${this.promptFormatMode.startsWith('Storia animata') ? 'selected' : ''}>Storia animata 8s (9:16 Promo-ready)</option>
                                    <option value="Storia abbinata a Reel Fantaletteratura" ${this.promptFormatMode.startsWith('Storia abbinata') ? 'selected' : ''}>Storia abbinata a Reel Fantaletteratura</option>
                                </select>
                            </div>
                        </div>

                        <div class="social-field" style="margin-bottom:16px;">
                            <label for="soc-rules-extra-inp">Dettaglio o focus extra (opzionale)</label>
                            <input type="text" id="soc-rules-extra-inp" class="social-input" value="${this.esc(this.promptExtra)}" placeholder="Es. Mostra le sfide non nozionistiche, lancio di febbraio, promozione per docenti e viandanti...">
                        </div>

                        <div class="socsec-grid-2">
                            <div class="socsec-card socsec-card-muted">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <strong style="color:#0f172a; font-size:0.92rem;"><i class="fa-solid fa-robot" style="color:#1d4ed8;"></i> 1. Prompt Master per Antigravity</strong>
                                    <button type="button" class="social-btn social-btn-primary" style="padding:6px 12px; min-height:40px; font-size:0.8rem;" data-copy-target="soc-prompt-antigravity" data-copy-label="Prompt Antigravity">
                                        <i class="fa-regular fa-copy"></i> Copia
                                    </button>
                                </div>
                                <textarea id="soc-prompt-antigravity" class="socsec-prompt-box" readonly>${this.esc(prompts.antigravity)}</textarea>
                            </div>

                            <div class="socsec-card socsec-card-muted">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <strong style="color:#0f172a; font-size:0.92rem;"><i class="fa-solid fa-palette" style="color:#7c3aed;"></i> 2. Prompt Canva — Post / Carosello 4:5</strong>
                                    <button type="button" class="social-btn social-btn-primary" style="padding:6px 12px; min-height:40px; font-size:0.8rem;" data-copy-target="soc-prompt-canva45" data-copy-label="Prompt Canva 4:5">
                                        <i class="fa-regular fa-copy"></i> Copia
                                    </button>
                                </div>
                                <textarea id="soc-prompt-canva45" class="socsec-prompt-box" readonly>${this.esc(prompts.canva45)}</textarea>
                            </div>

                            <div class="socsec-card socsec-card-muted">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <strong style="color:#0f172a; font-size:0.92rem;"><i class="fa-solid fa-mobile-screen-button" style="color:#db2777;"></i> 3. Prompt Canva — Storia / Reel 9:16</strong>
                                    <button type="button" class="social-btn social-btn-primary" style="padding:6px 12px; min-height:40px; font-size:0.8rem;" data-copy-target="soc-prompt-canva916" data-copy-label="Prompt Canva 9:16">
                                        <i class="fa-regular fa-copy"></i> Copia
                                    </button>
                                </div>
                                <textarea id="soc-prompt-canva916" class="socsec-prompt-box" readonly>${this.esc(prompts.canva916)}</textarea>
                            </div>

                            <div class="socsec-card socsec-card-muted">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <strong style="color:#0f172a; font-size:0.92rem;"><i class="fa-solid fa-pen-nib" style="color:#047857;"></i> 4. Prompt Didascalia &amp; Meta Ads</strong>
                                    <button type="button" class="social-btn social-btn-primary" style="padding:6px 12px; min-height:40px; font-size:0.8rem;" data-copy-target="soc-prompt-caption" data-copy-label="Prompt Didascalia">
                                        <i class="fa-regular fa-copy"></i> Copia
                                    </button>
                                </div>
                                <textarea id="soc-prompt-caption" class="socsec-prompt-box" readonly>${this.esc(prompts.caption)}</textarea>
                            </div>
                        </div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <h4 style="margin:0 0 12px 0; color:#0f172a; font-size:1.05rem; font-weight:800;">
                            <i class="fa-solid fa-scale-balanced" style="color:#1d4ed8;"></i> I 10 Pilastri Vincolanti del Reparto Social
                        </h4>
                        <div class="socsec-pillar-grid">${pillarsHtml}</div>
                    </div>
                </div>
            `;

            const gameSel = document.getElementById('soc-rules-game-sel');
            const subjInp = document.getElementById('soc-rules-subject-inp');
            const modeSel = document.getElementById('soc-rules-mode-sel');
            const extraInp = document.getElementById('soc-rules-extra-inp');

            if (gameSel) {
                gameSel.addEventListener('change', () => {
                    this.promptGame = gameSel.value;
                    const opt = gameSel.selectedOptions[0];
                    if (opt && opt.getAttribute('data-subject') && subjInp) {
                        this.promptSubject = opt.getAttribute('data-subject');
                        subjInp.value = this.promptSubject;
                    }
                    this.updatePromptTextareas();
                });
            }
            if (subjInp) {
                subjInp.addEventListener('input', () => {
                    this.promptSubject = subjInp.value;
                    this.updatePromptTextareas();
                });
            }
            if (modeSel) {
                modeSel.addEventListener('change', () => {
                    this.promptFormatMode = modeSel.value;
                    this.updatePromptTextareas();
                });
            }
            if (extraInp) {
                extraInp.addEventListener('input', () => {
                    this.promptExtra = extraInp.value;
                    this.updatePromptTextareas();
                });
            }

            root.querySelectorAll('[data-copy-target]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const ta = document.getElementById(btn.getAttribute('data-copy-target'));
                    if (ta) this.copyText(ta.value, btn.getAttribute('data-copy-label') || 'Prompt');
                });
            });
        }
    };

    window.SocialSectionsUI = SocialSectionsUI;
})();
