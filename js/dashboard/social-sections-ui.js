// js/dashboard/social-sections-ui.js
// Modulo puramente additivo per le sottotab interne di "Social (IG & FB)" nell'Hub Admin:
// - Post
// - Storie (con pacchetto 12 Storie Giochi 2027 precaricato)
// - Reel (con Reel Portale 5 gennaio 2027, Promo Fantaletteratura e stato giochi attivi)
// - Rubriche, Idee e Caroselli (con palette ufficiali Hub e rubriche)
// - Regole & Prompt (Regolamento Social v1.0 + 4 Prompt Master interattivi per Antigravity e Canva)
// Nota: La Newsletter resta nella propria pagina separata dell'Hub.

(function () {
    'use strict';

    const ACTIVE_GAMES = [
        { id: 'fantaletteratura', name: 'Fantaletteratura', subject: 'Letteratura', promoReady: true, url: 'https://prof-memmo.github.io/games/fantaletteratura-dettagli.html' },
        { id: 'rotta-eroi', name: 'La Rotta degli Eroi', subject: 'Epica & Mito', promoReady: false, url: 'https://prof-memmo.github.io/games/rotta-eroi-dettagli.html' },
        { id: 'ops', name: 'Ops!', subject: 'Storia Investigativa', promoReady: false, url: 'https://prof-memmo.github.io/games/ops-dettagli.html' },
        { id: 'historygram', name: 'HistoryGram', subject: 'Storia (\'500 e \'800)', promoReady: false, url: 'https://prof-memmo.github.io/games/historygram-dettagli.html' },
        { id: 'ruota-geografica', name: 'La Ruota Geografica', subject: 'Geografia a Squadre', promoReady: false, url: 'https://prof-memmo.github.io/games/ruota-geografica-dettagli.html' },
        { id: 'oratore', name: "L'Oratore", subject: 'Retorica & Debate', promoReady: false, url: 'https://prof-memmo.github.io/games/oratore-dettagli.html' },
        { id: 'palestra', name: 'Palestra di Riflessione', subject: 'Lingua & Pensiero', promoReady: false, url: 'https://prof-memmo.github.io/games/palestra-riflessione-dettagli.html' },
        { id: '15-minuti', name: '15 Minuti di Laboratorio', subject: 'Scrittura & Laboratorio', promoReady: false, url: 'https://prof-memmo.github.io/games/quindici-minuti-scrittura-dettagli.html' },
        { id: 'parla-con-me', name: 'Parla con me', subject: 'Italiano L2 & Inclusione', promoReady: false, url: 'https://prof-memmo.github.io/games/parla-con-me.html' },
        { id: 'quaderno-alternativo', name: 'Il mio quaderno alternativo', subject: 'Etica & Cittadinanza', promoReady: false, url: 'https://prof-memmo.github.io/games/quaderno-alternativo.html' },
        { id: 'fuori-registro', name: 'Fuori Registro', subject: 'Riflessione & Benessere', promoReady: false, url: 'https://prof-memmo.github.io/games/fuori-registro-dettagli.html' }
    ];

    const READY_REELS = [
        {
            id: 'reel-portale-2027',
            title: 'Reel Portale Giochi — Lancio 2027',
            badge: 'Lancio Portale · 28,1s',
            dateLabel: 'Martedì 5 gennaio 2027 · 18:30',
            scheduleLocal: '2027-01-05T18:30',
            fileName: 'A.S. 2026-2027/Pubblicità/Reel portale - ANTEPRIMA.mp4',
            ctaUrl: 'https://prof-memmo.github.io/games/',
            notes: 'Fissare il Reel in alto (Pin) sul profilo; copertina dal frame iniziale (00:01) con Prof. Memmo che saluta davanti al portale.',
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
            title: 'Reel / Video Promo — Fantaletteratura',
            badge: 'Modello 5 Slide · 25,4s',
            dateLabel: 'Martedì 19 gennaio 2027 · 18:00 (consigliato)',
            scheduleLocal: '2027-01-19T18:00',
            fileName: 'A.S. 2026-2027/Storie/Storie Giochi - ANTEPRIMA/PROMO_Fantaletteratura_COMPLETO_ANTEPRIMA.mp4',
            ctaUrl: 'https://prof-memmo.github.io/fantaletteratura/',
            notes: 'Standard ufficiale 5 Slide (spazio aperto 9:16, animazione logo originale, giochi non nozionistici con scorrimento e clic). Abbinare sempre alla Storia dedicata!',
            caption: `La letteratura non è mai stata così viva! ✨📚

Con Fantaletteratura scegli la tua squadra di autori, raccogli punti tra missioni e bonus, scali la classifica e metti alla prova il tuo spirito critico.

Non solo quiz: ti aspettano anche sfide di ragionamento, collegamenti e difesa del tuo autore per andare oltre il nozionismo e appassionarti davvero ai capolavori! 🪶💡

Un gioco didattico e appassionante pensato per docenti, studenti e viandanti curiosi.

👉 Provalo subito su prof-memmo.github.io/games

#ProfMemmo #Fantaletteratura #GiochiDidattici #DidatticaInnovativa #LetteraturaItaliana #Scuola #Gamification #ImparareGiocando`
        }
    ];

    const READY_STORIES_2027 = [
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

    const EDITORIAL_SERIES = [
        {
            id: 'come-funziona',
            title: 'Carosello "Come funziona?"',
            format: 'Carosello 4:5 (5–7 slide)',
            badge: 'Evergreen · Prodotti',
            desc: 'Spiega passo passo un gioco del portale per docenti, studenti e viandanti: obiettivi, dinamiche non nozionistiche e come iniziare subito su LIM o smartphone.',
            defaultTitle: 'Carosello — Come funziona?',
            promptTopic: 'Come funziona un gioco Prof. Memmo passo dopo passo (in classe e da casa)'
        },
        {
            id: 'trova-metodo',
            title: 'Carosello "Trova il tuo metodo"',
            format: 'Carosello 4:5 (da Febbraio)',
            badge: 'Didattica & Studio',
            desc: 'Consigli pratici, mappe mentali, sfide di ragionamento e micro-abitudini per imparare con metodo senza cadere nel nozionismo.',
            defaultTitle: 'Carosello — Trova il tuo metodo',
            promptTopic: 'Trova il tuo metodo di studio e riflessione attiva'
        },
        {
            id: 'oltre-nozionismo',
            title: 'Rubrica "Oltre il nozionismo"',
            format: 'Carosello 4:5 / Post',
            badge: 'Identità Brand',
            desc: 'Valorizza prove come "Difendi il tuo Autore", "Filo Rosso & Intruso", dibattiti e collegamenti interdisciplinari: pensare, argomentare, creare.',
            defaultTitle: 'Carosello — Oltre il nozionismo',
            promptTopic: 'Perché il gioco didattico va oltre il nozionismo: difese, argomentazione e collegamenti'
        },
        {
            id: 'viandanti-classe',
            title: 'Rubrica "In classe & Viandanti"',
            format: 'Post / Carosello 4:5',
            badge: 'Community',
            desc: 'Mostra la doppia anima dei giochi: cooperazione in aula sulla LIM e gioco autonomo per viandanti curiosi da casa.',
            defaultTitle: 'Carosello — In classe e per Viandanti',
            promptTopic: 'Come usare i giochi Prof. Memmo sia in classe sulla LIM sia in autonomia da viandanti curiosi'
        }
    ];

    const SOCIAL_PILLARS = [
        { num: '01', title: 'Font DynaPuff', text: 'Font ufficiale social su tutti i formati (Post, Caroselli, Storie, Reel).' },
        { num: '02', title: 'Spazio aperto 9:16', text: 'Nessuna cornice rettangolare chiusa e nessuna card bianca gigante nei video; sfondo arioso con stelline fino ai margini laterali.' },
        { num: '03', title: 'Logo Prof. Memmo centrato', text: 'Logo circolare centrato al millimetro sull\'asse orizzontale sia in apertura (Slide 1) sia in chiusura (Slide 5).' },
        { num: '04', title: 'ZERO numeri fissi', text: 'Mai scrivere numeri fissi di giochi, autori o minigiochi: ogni asset resta evergreen negli anni.' },
        { num: '05', title: 'Target sempre inclusivo', text: 'Rivolgersi sempre a docenti, studenti e viandanti curiosi. Formula chiave: "giochi didattici e appassionanti".' },
        { num: '06', title: 'ZERO riferimenti a Sanremo', text: 'Identità autonoma al 100%: mai citare Sanremo o Fantasanremo in grafiche, video o testi.' },
        { num: '07', title: 'Solo giochi attivi', text: 'Verificare sempre main:giochi.html ed escludere automaticamente i giochi nascosti o in lavorazione.' },
        { num: '08', title: '100% Promo-ready & Safe Zone', text: 'Mai "Link in bio" né finti bottoni cliccabili. Liberi i primi 140px in alto e gli ultimi 380px in basso per CTA Meta Ads. URL pulito: prof-memmo.github.io/games.' },
        { num: '09', title: 'Gameplay reali & Oltre il nozionismo', text: 'Mai schermate di login. Scorrimento reale, clic ben visibili (~3s a dinamica), Prof. Memmo a mezzobusto centrato nel cerchio, ritratti 1:1 senza schiacciamenti.' },
        { num: '10', title: 'Sonic Branding & Rinnovo Settembre', text: 'Musica coerente per l\'intero anno scolastico; promemoria obbligatorio cambio firma musicale ogni settembre (prossimo: Settembre 2027).' }
    ];

    const SocialSectionsUI = {
        posts: [],
        tabFilters: {
            post: { status: 'all', area: 'no_oroscopo' },
            stories: { status: 'all', area: 'no_oroscopo' },
            reels: { status: 'all', area: 'all' },
            rubriche: { status: 'all', area: 'no_oroscopo' }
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
                .socsec-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
                .socsec-grid-2 { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
                @media (min-width: 820px) { .socsec-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
                .socsec-card { padding: 16px; border-radius: 12px; border: 1px solid #cbd5e1; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between; gap: 12px; }
                .socsec-card-muted { background: #f8fafc; }
                .socsec-alert { padding: 14px 16px; border-radius: 10px; border-left: 4px solid #d97706; background: #fffbeb; border-top: 1px solid #fde68a; border-right: 1px solid #fde68a; border-bottom: 1px solid #fde68a; color: #78350f; font-size: 0.86rem; line-height: 1.45; }
                .socsec-alert-info { border-left-color: #1d4ed8; background: #eff6ff; border-top-color: #bfdbfe; border-right-color: #bfdbfe; border-bottom-color: #bfdbfe; color: #1e3a8a; }
                .socsec-code-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; background: #f1f5f9; border: 1px solid #cbd5e1; color: #0f172a; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.76rem; word-break: break-all; }
                .socsec-palette-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; }
                @media (min-width: 960px) { .socsec-palette-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
                .socsec-swatch { padding: 12px; border-radius: 10px; border: 1px solid #cbd5e1; cursor: pointer; text-align: left; min-height: 76px; display: flex; flex-direction: column; justify-content: space-between; transition: transform 0.12s ease; }
                .socsec-swatch:hover { transform: translateY(-2px); }
                .socsec-pillar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
                .socsec-pillar { padding: 14px; border-radius: 10px; border: 1px solid #cbd5e1; background: #f8fafc; }
                .socsec-prompt-box { width: 100%; min-height: 155px; padding: 12px; border-radius: 8px; border: 1px solid #94a3b8; background: #f8fafc; color: #0f172a; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.8rem; line-height: 1.45; resize: vertical; }
                .socsec-game-chip { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 999px; font-size: 0.8rem; font-weight: 700; border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; }
                .socsec-game-chip.ready { background: #ecfdf5; border-color: #6ee7b7; color: #065f46; }
            `;
            document.head.appendChild(style);
        },

        onSocialPostsUpdated: function (posts) {
            this.posts = Array.isArray(posts) ? posts : [];
            if (window.SocialUI && window.SocialUI.activeSubtab) {
                const cur = window.SocialUI.activeSubtab;
                if (['post', 'stories', 'reels', 'rubriche', 'rules'].includes(cur)) {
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

        renderFilteredQueueBlock: function (tabKey, format, emptyMsg, includeOroscopoOption) {
            const fState = this.tabFilters[tabKey] || { status: 'all', area: 'all' };
            const allOfFormat = this.posts.filter(p => p.format === format);
            const oroscopoHiddenCount = fState.area === 'no_oroscopo'
                ? allOfFormat.filter(p => this.classifyArea(p) === 'oroscopo').length
                : 0;

            const filtered = allOfFormat.filter(p => {
                if (fState.status !== 'all' && p.status !== fState.status) return false;
                const area = this.classifyArea(p);
                if (fState.area === 'no_oroscopo' && area === 'oroscopo') return false;
                if (fState.area === 'giochi' && area !== 'giochi') return false;
                if (fState.area === 'fanta' && area !== 'fanta') return false;
                if (fState.area === 'oroscopo' && area !== 'oroscopo') return false;
                return true;
            });

            const statusOpts = [
                { id: 'all', label: 'Tutti' },
                { id: 'scheduled', label: 'Programmati' },
                { id: 'draft', label: 'Bozze' },
                { id: 'published', label: 'Pubblicati' },
                { id: 'failed', label: 'Errori' }
            ];

            const areaOpts = includeOroscopoOption
                ? [
                    { id: 'no_oroscopo', label: 'Escluso Oroscopo' },
                    { id: 'giochi', label: 'Portale & Giochi' },
                    { id: 'fanta', label: 'Fantaletteratura' },
                    { id: 'oroscopo', label: 'Solo Oroscopo' },
                    { id: 'all', label: 'Tutte le aree' }
                ]
                : [
                    { id: 'all', label: 'Tutte le aree' },
                    { id: 'giochi', label: 'Portale & Giochi' },
                    { id: 'fanta', label: 'Fantaletteratura' }
                ];

            const statusBarHtml = `
                <div class="social-filter-bar" style="align-items:center; margin-bottom:10px;">
                    <span style="font-size:0.76rem; font-weight:800; color:#475569; text-transform:uppercase; margin-right:2px;">Stato:</span>
                    ${statusOpts.map(o => `
                        <button type="button" class="social-filter-btn ${fState.status === o.id ? 'active' : ''}" data-sec-tab="${tabKey}" data-sec-status="${o.id}">${o.label}</button>
                    `).join('')}
                </div>
            `;

            const areaBarHtml = `
                <div class="social-filter-bar" style="align-items:center; margin-bottom:12px;">
                    <span style="font-size:0.76rem; font-weight:800; color:#475569; text-transform:uppercase; margin-right:2px;">Area:</span>
                    ${areaOpts.map(o => `
                        <button type="button" class="social-filter-btn ${fState.area === o.id ? 'active' : ''}" data-sec-tab="${tabKey}" data-sec-area="${o.id}">${o.label}</button>
                    `).join('')}
                </div>
            `;

            const oroscopoNoteHtml = oroscopoHiddenCount > 0
                ? `<div style="margin-bottom:12px; padding:8px 12px; border-radius:8px; background:#eef2ff; border:1px solid #c7d2fe; color:#312e81; font-size:0.8rem; font-weight:700;">
                        <i class="fa-solid fa-moon"></i> +${oroscopoHiddenCount} ${oroscopoHiddenCount === 1 ? 'contenuto dell\'Oroscopo separato' : 'contenuti dell\'Oroscopo separati'} per ordine (visibili nella tab Oroscopo o cliccando "Solo Oroscopo" / "Tutte le aree").
                   </div>`
                : '';

            const cardsHtml = filtered.length === 0
                ? `<div style="padding:20px; text-align:center; color:#475569; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; font-size:0.88rem;">${this.esc(emptyMsg)}</div>`
                : filtered.map(post => window.SocialUI && typeof window.SocialUI.renderQueueCardHtml === 'function'
                    ? window.SocialUI.renderQueueCardHtml(post)
                    : ''
                ).join('');

            return {
                shownCount: filtered.length,
                totalFormatCount: allOfFormat.length,
                html: `${statusBarHtml}${areaBarHtml}${oroscopoNoteHtml}${cardsHtml}`
            };
        },

        bindSectionFilterButtons: function (root, tabKey) {
            if (!root) return;
            root.querySelectorAll(`[data-sec-tab="${tabKey}"][data-sec-status]`).forEach(btn => {
                btn.addEventListener('click', () => {
                    this.tabFilters[tabKey].status = btn.getAttribute('data-sec-status') || 'all';
                    this.renderSubtab(tabKey, this.posts);
                });
            });
            root.querySelectorAll(`[data-sec-tab="${tabKey}"][data-sec-area]`).forEach(btn => {
                btn.addEventListener('click', () => {
                    this.tabFilters[tabKey].area = btn.getAttribute('data-sec-area') || 'all';
                    this.renderSubtab(tabKey, this.posts);
                });
            });
        },

        renderSubtab: function (subtabId, posts) {
            this.injectStyles();
            if (Array.isArray(posts)) this.posts = posts;

            if (subtabId === 'post') this.renderPostTab();
            else if (subtabId === 'stories') this.renderStoriesTab();
            else if (subtabId === 'reels') this.renderReelsTab();
            else if (subtabId === 'rubriche') this.renderRubricheTab();
            else if (subtabId === 'rules') this.renderRulesTab();
        },

        // ==========================================================
        // TAB 3: POST (4:5)
        // ==========================================================
        renderPostTab: function () {
            const root = document.getElementById('social-subtab-panel-post');
            if (!root) return;
            const queueBlock = this.renderFilteredQueueBlock('post', 'post', 'Nessun Post singolo in questo filtro. Clicca "Nuovo Post" per crearne uno.', true);

            root.innerHTML = `
                <div class="socsec-stack">
                    <div class="socsec-hero">
                        <div>
                            <h3 style="margin:0 0 4px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                <i class="fa-solid fa-image" style="color:#0284c7;"></i> Post Singoli (4:5 · 1080×1350)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Stessa coda ufficiale dell'Hub filtrata sui Post singoli (con miniature, stato, area e pubblicazione diretta).
                            </p>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'post', title: 'Nuovo Post Prof. Memmo' })">
                                <i class="fa-solid fa-plus"></i> Nuovo Post
                            </button>
                            <button type="button" class="social-btn social-btn-secondary" onclick="window.SocialUI.switchSubtab('rules')">
                                <i class="fa-solid fa-wand-magic-sparkles"></i> Prompt Canva 4:5
                            </button>
                        </div>
                    </div>

                    <div class="socsec-alert socsec-alert-info">
                        <strong>Standard Post Prof. Memmo:</strong> formato verticale <strong>1080×1350 (4:5)</strong>, font <strong>DynaPuff</strong>, palette ufficiali Hub ad alto contrasto, target inclusivo (<em>docenti, studenti e viandanti</em>), <strong>zero numeri fissi</strong>, <strong>zero Sanremo</strong>, niente <em>"Link in bio"</em>.
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                            <h4 style="margin:0; color:#0f172a; font-size:1rem; font-weight:800;">
                                <i class="fa-solid fa-list-check" style="color:#047857;"></i> Post in Coda e Storico
                            </h4>
                            <span class="social-badge" style="background:#e0f2fe; color:#075985; border-color:#7dd3fc;">Mostrati ${queueBlock.shownCount} di ${queueBlock.totalFormatCount} Post</span>
                        </div>
                        ${queueBlock.html}
                    </div>
                </div>
            `;
            this.bindSectionFilterButtons(root, 'post');
        },

        // ==========================================================
        // TAB 4: STORIE (9:16 + Pacchetto 12 Storie Giochi 2027)
        // ==========================================================
        renderStoriesTab: function () {
            const root = document.getElementById('social-subtab-panel-stories');
            if (!root) return;

            const queueBlock = this.renderFilteredQueueBlock('stories', 'story', 'Nessuna Storia in questo filtro. Usa "Prepara in Coda" qui sopra per programmare il pacchetto 2027.', true);
            let scheduledReadyCount = 0;

            const cardsHtml = READY_STORIES_2027.map(item => {
                const match = this.findMatchingQueuePost('story', item.title, item.scheduleLocal);
                if (match) scheduledReadyCount++;
                const statusBadge = match
                    ? `<span class="social-badge" style="background:#d1fae5; color:#065f46; border-color:#6ee7b7;"><i class="fa-solid fa-circle-check"></i> In coda (${this.esc(match.status)})</span>`
                    : `<span class="social-badge" style="background:#eff6ff; color:#1e40af; border-color:#bfdbfe;"><i class="fa-solid fa-film"></i> MP4 8s pronto</span>`;

                return `
                    <div class="socsec-card">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
                                <span style="font-weight:800; color:#0f172a; font-size:0.86rem;">
                                    <i class="fa-regular fa-calendar"></i> #${this.esc(item.code)} · ${this.esc(item.dateLabel)}
                                </span>
                                ${statusBadge}
                            </div>
                            <div style="font-weight:800; color:#0f172a; font-size:0.96rem; margin-bottom:4px;">${this.esc(item.title)}</div>
                            <div style="font-size:0.82rem; color:#475569; margin-bottom:8px;">${this.esc(item.theme)}</div>
                            <div class="socsec-code-pill" title="File locale in A.S. 2026-2027/Storie/Storie Giochi 2027/">
                                <i class="fa-regular fa-file-video"></i> ${this.esc(item.file)}
                            </div>
                            <div style="font-size:0.76rem; color:#334155; margin-top:6px; word-break:break-all;">
                                <strong>CTA Meta Ads:</strong> ${this.esc(item.url)}
                            </div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" style="flex:1;" data-prep-story="${this.esc(item.code)}">
                                <i class="fa-solid fa-calendar-plus"></i> ${match ? 'Apri in Coda' : 'Prepara in Coda'}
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
                                <i class="fa-solid fa-clock-rotate-left" style="color:#7c3aed;"></i> Storie Animate (9:16 · 8s Promo-Ready)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Pacchetto completo <strong>12 Storie Giochi 2027</strong> (disseminazione quindicinale Gen–Mag 2027) + coda Storie live.
                            </p>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'story', title: 'Nuova Storia Prof. Memmo' })">
                                <i class="fa-solid fa-plus"></i> Nuova Storia
                            </button>
                        </div>
                    </div>

                    <div class="socsec-alert socsec-alert-info">
                        <strong>Regole Storie:</strong> le Storie (8s, <code>1080×1920</code>, H.264+AAC) non hanno didascalia nel feed e sono 100% <strong>Promo-ready</strong> (fascia bassa libera per il bottone Meta Ads). Ricorda di salvare ogni Storia nell'Evidenza Instagram <strong>"I Giochi"</strong> e di <strong>abbinare sempre una Storia a ogni Reel di Fantaletteratura</strong>!
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                            <div>
                                <h4 style="margin:0; color:#0f172a; font-size:1.02rem; font-weight:800;">
                                    <i class="fa-solid fa-wand-magic-sparkles" style="color:#1d4ed8;"></i> Pacchetto Storie Giochi 2027 (Pronte in locale)
                                </h4>
                                <div style="font-size:0.8rem; color:#475569; margin-top:3px;">
                                    Cartella: <code>social/A.S. 2026-2027/Storie/Storie Giochi 2027/</code> — Clicca <strong>Prepara in Coda</strong> per precompilare formato, titolo e data/ora, poi seleziona il file <code>.mp4</code>.
                                </div>
                            </div>
                            <span class="social-badge" style="background:#eef2ff; color:#312e81; border-color:#a5b4fc;">${scheduledReadyCount} / ${READY_STORIES_2027.length} in coda Hub</span>
                        </div>
                        <div class="socsec-grid">${cardsHtml}</div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                            <h4 style="margin:0; color:#0f172a; font-size:1rem; font-weight:800;">
                                <i class="fa-solid fa-list-check" style="color:#047857;"></i> Storie in Coda e Storico Hub
                            </h4>
                            <span class="social-badge" style="background:#f3e8ff; color:#6b21a8; border-color:#d8b4fe;">Mostrate ${queueBlock.shownCount} di ${queueBlock.totalFormatCount} Storie</span>
                        </div>
                        ${queueBlock.html}
                    </div>
                </div>
            `;
            this.bindSectionFilterButtons(root, 'stories');

            root.querySelectorAll('[data-prep-story]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const code = btn.getAttribute('data-prep-story');
                    const item = READY_STORIES_2027.find(s => s.code === code);
                    if (!item) return;
                    const existing = this.findMatchingQueuePost('story', item.title, item.scheduleLocal);
                    if (existing && existing.status !== 'published') {
                        window.SocialUI.switchSubtab('queue');
                        window.SocialUI.startEdit(existing.id);
                        return;
                    }
                    window.SocialUI.prefillNewContent({
                        format: 'story',
                        title: item.title,
                        scheduleLocal: item.scheduleLocal,
                        caption: '',
                        fileHint: `Seleziona il file pronto: ${item.file}`
                    });
                });
            });

            root.querySelectorAll('[data-copy-url]').forEach(btn => {
                btn.addEventListener('click', () => {
                    this.copyText(btn.getAttribute('data-copy-url') || '', 'URL Promo CTA');
                });
            });
        },

        // ==========================================================
        // TAB 5: REEL & VIDEO PROMO (9:16 · 25-28s)
        // ==========================================================
        renderReelsTab: function () {
            const root = document.getElementById('social-subtab-panel-reels');
            if (!root) return;

            const queueBlock = this.renderFilteredQueueBlock('reels', 'reel', 'Nessun Reel in questo filtro. Usa "Prepara in Coda (+ Didascalia)" qui sopra per programmarli.', false);

            const readyReelsHtml = READY_REELS.map(r => {
                const match = this.findMatchingQueuePost('reel', r.title, r.scheduleLocal);
                const statusBadge = match
                    ? `<span class="social-badge" style="background:#d1fae5; color:#065f46; border-color:#6ee7b7;"><i class="fa-solid fa-circle-check"></i> In coda (${this.esc(match.status)})</span>`
                    : `<span class="social-badge" style="background:#dbeafe; color:#1e40af; border-color:#93c5fd;"><i class="fa-solid fa-film"></i> ${this.esc(r.badge)}</span>`;
                return `
                    <div class="socsec-card">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
                                <span style="font-weight:800; color:#0f172a; font-size:0.85rem;">
                                    <i class="fa-regular fa-calendar"></i> ${this.esc(r.dateLabel)}
                                </span>
                                ${statusBadge}
                            </div>
                            <h4 style="margin:0 0 6px 0; color:#0f172a; font-size:1.04rem; font-weight:800;">${this.esc(r.title)}</h4>
                            <p style="margin:0 0 10px 0; font-size:0.84rem; color:#334155; line-height:1.45;">${this.esc(r.notes)}</p>
                            <div class="socsec-code-pill" style="margin-bottom:8px;">
                                <i class="fa-regular fa-file-video"></i> ${this.esc(r.fileName)}
                            </div>
                            <div style="font-size:0.78rem; color:#334155;">
                                <strong>CTA Meta Ads:</strong> ${this.esc(r.ctaUrl)}
                            </div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" style="flex:1;" data-prep-reel="${this.esc(r.id)}">
                                <i class="fa-solid fa-calendar-plus"></i> ${match ? 'Apri in Coda' : 'Prepara in Coda (+ Didascalia)'}
                            </button>
                            <button type="button" class="social-btn social-btn-secondary" data-copy-reel-caption="${this.esc(r.id)}">
                                <i class="fa-regular fa-copy"></i> Copia didascalia
                            </button>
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
                                <i class="fa-solid fa-film" style="color:#db2777;"></i> Reel &amp; Video Promo Giochi (9:16 · 25–28s)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Reel Portale, Video Promo a 5 Slide approvati e tracciamento produzione per tutti i giochi attivi.
                            </p>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'reel', title: 'Nuovo Reel Prof. Memmo' })">
                                <i class="fa-solid fa-plus"></i> Nuovo Reel
                            </button>
                        </div>
                    </div>

                    <div class="socsec-alert">
                        <strong><i class="fa-solid fa-music"></i> Promemoria Sonic Branding — Settembre 2027 (A.S. 2027–2028):</strong>
                        mantenere la firma musicale coerente per tutto l'A.S. 2026–2027 (eventuale traccia più morbida per giochi intimi come <em>Fuori Registro</em> o <em>Parla con me</em>) e <strong>rinnovare la traccia musicale a Settembre 2027</strong> all'inizio del nuovo anno scolastico.
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <h4 style="margin:0 0 12px 0; color:#0f172a; font-size:1.02rem; font-weight:800;">
                            <i class="fa-solid fa-rocket" style="color:#1d4ed8;"></i> Reel &amp; Promo Pronti da Programmare
                        </h4>
                        <div class="socsec-grid-2">${readyReelsHtml}</div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                            <h4 style="margin:0; color:#0f172a; font-size:1rem; font-weight:800;">
                                <i class="fa-solid fa-gamepad" style="color:#047857;"></i> Stato Video Promo 5 Slide (Solo giochi attivi in produzione)
                            </h4>
                            <span style="font-size:0.8rem; color:#475569; font-weight:700;">Esclusi automaticamente i giochi nascosti / in lavorazione</span>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">${gamesTrackerHtml}</div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                            <h4 style="margin:0; color:#0f172a; font-size:1rem; font-weight:800;">
                                <i class="fa-solid fa-list-check" style="color:#047857;"></i> Reel in Coda e Storico Hub
                            </h4>
                            <span class="social-badge" style="background:#fce7f3; color:#9d174d; border-color:#f9a8d4;">Mostrati ${queueBlock.shownCount} di ${queueBlock.totalFormatCount} Reel</span>
                        </div>
                        ${queueBlock.html}
                    </div>
                </div>
            `;
            this.bindSectionFilterButtons(root, 'reels');

            root.querySelectorAll('[data-prep-reel]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-prep-reel');
                    const item = READY_REELS.find(r => r.id === id);
                    if (!item) return;
                    const existing = this.findMatchingQueuePost('reel', item.title, item.scheduleLocal);
                    if (existing && existing.status !== 'published') {
                        window.SocialUI.switchSubtab('queue');
                        window.SocialUI.startEdit(existing.id);
                        return;
                    }
                    window.SocialUI.prefillNewContent({
                        format: 'reel',
                        title: item.title,
                        scheduleLocal: item.scheduleLocal,
                        caption: item.caption,
                        fileHint: `Seleziona il file pronto: ${item.fileName}`
                    });
                });
            });

            root.querySelectorAll('[data-copy-reel-caption]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-copy-reel-caption');
                    const item = READY_REELS.find(r => r.id === id);
                    if (item) this.copyText(item.caption, `Didascalia ${item.title}`);
                });
            });
        },

        // ==========================================================
        // TAB 6: RUBRICHE, IDEE E CAROSELLI
        // ==========================================================
        renderRubricheTab: function () {
            const root = document.getElementById('social-subtab-panel-rubriche');
            if (!root) return;

            const queueBlock = this.renderFilteredQueueBlock('rubriche', 'carousel', 'Nessun Carosello in questo filtro. Usa "Prepara Carosello" qui sopra o cambia il filtro Area.', true);

            const paletteHtml = HUB_PALETTES.map(p => `
                <button type="button" class="socsec-swatch" data-copy-hex="${this.esc(p.bg)}" style="background:${this.esc(p.bg)}; color:${this.esc(p.text)};">
                    <span style="font-weight:800; font-size:0.84rem;">${this.esc(p.name)}</span>
                    <span style="font-family:ui-monospace, monospace; font-size:0.75rem; opacity:0.85;">${this.esc(p.bg)} · accento ${this.esc(p.accent)}</span>
                </button>
            `).join('');

            const seriesHtml = EDITORIAL_SERIES.map(s => `
                <div class="socsec-card">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
                            <span class="social-badge" style="background:#eef2ff; color:#312e81; border-color:#c7d2fe;">${this.esc(s.badge)}</span>
                            <span style="font-size:0.78rem; color:#475569; font-weight:700;">${this.esc(s.format)}</span>
                        </div>
                        <h4 style="margin:0 0 6px 0; color:#0f172a; font-size:1rem; font-weight:800;">${this.esc(s.title)}</h4>
                        <p style="margin:0; font-size:0.84rem; color:#334155; line-height:1.45;">${this.esc(s.desc)}</p>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="social-btn social-btn-primary" style="flex:1;" data-prep-series="${this.esc(s.id)}">
                            <i class="fa-solid fa-images"></i> Prepara Carosello
                        </button>
                        <button type="button" class="social-btn social-btn-secondary" data-prompt-series="${this.esc(s.id)}">
                            <i class="fa-solid fa-wand-magic-sparkles"></i> Prompt
                        </button>
                    </div>
                </div>
            `).join('');

            root.innerHTML = `
                <div class="socsec-stack">
                    <div class="socsec-hero">
                        <div>
                            <h3 style="margin:0 0 4px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                <i class="fa-solid fa-lightbulb" style="color:#d97706;"></i> Rubriche, Idee e Caroselli (4:5 · 1080×1350)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Serie editoriali evergreen, palette ufficiali dell'Hub (clicca per copiare il codice colore) e caroselli in coda.
                            </p>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'carousel', title: 'Nuovo Carosello Prof. Memmo' })">
                                <i class="fa-solid fa-plus"></i> Nuovo Carosello
                            </button>
                            <button type="button" class="social-btn social-btn-secondary" onclick="window.SocialUI.switchSubtab('horoscope')">
                                <i class="fa-solid fa-moon"></i> Vai a Oroscopo
                            </button>
                        </div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <h4 style="margin:0 0 10px 0; color:#0f172a; font-size:1rem; font-weight:800;">
                            <i class="fa-solid fa-palette" style="color:#7c3aed;"></i> Le 8 Palette Ufficiali Hub (clicca per copiare l'HEX in Canva)
                        </h4>
                        <div class="socsec-palette-grid">${paletteHtml}</div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <h4 style="margin:0 0 12px 0; color:#0f172a; font-size:1rem; font-weight:800;">
                            <i class="fa-solid fa-layer-group" style="color:#1d4ed8;"></i> Rubriche &amp; Serie Caroselli Attive
                        </h4>
                        <div class="socsec-grid-2">${seriesHtml}</div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                            <h4 style="margin:0; color:#0f172a; font-size:1rem; font-weight:800;">
                                <i class="fa-solid fa-list-check" style="color:#047857;"></i> Caroselli in Coda e Storico Hub
                            </h4>
                            <span class="social-badge" style="background:#fef3c7; color:#92400e; border-color:#fcd34d;">Mostrati ${queueBlock.shownCount} di ${queueBlock.totalFormatCount} Caroselli</span>
                        </div>
                        ${queueBlock.html}
                    </div>
                </div>
            `;
            this.bindSectionFilterButtons(root, 'rubriche');

            root.querySelectorAll('[data-copy-hex]').forEach(btn => {
                btn.addEventListener('click', () => {
                    this.copyText(btn.getAttribute('data-copy-hex') || '', 'Codice colore HEX');
                });
            });

            root.querySelectorAll('[data-prep-series]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const s = EDITORIAL_SERIES.find(x => x.id === btn.getAttribute('data-prep-series'));
                    if (!s) return;
                    window.SocialUI.prefillNewContent({ format: 'carousel', title: s.defaultTitle });
                });
            });

            root.querySelectorAll('[data-prompt-series]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const s = EDITORIAL_SERIES.find(x => x.id === btn.getAttribute('data-prompt-series'));
                    if (!s) return;
                    this.promptGame = 'Portale Prof. Memmo · Games&Co.';
                    this.promptSubject = s.title;
                    this.promptExtra = s.promptTopic;
                    window.SocialUI.switchSubtab('rules');
                });
            });
        },

        // ==========================================================
        // TAB 7: REGOLE & PROMPT (Regolamento v1.0 + 4 Prompt Master Live)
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

                    <!-- Generatore Live dei 4 Prompt Master -->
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

                    <!-- I 10 Pilastri del Regolamento -->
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
