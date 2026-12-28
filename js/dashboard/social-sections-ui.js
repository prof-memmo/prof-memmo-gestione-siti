// js/dashboard/social-sections-ui.js
// Modulo puramente additivo per le sottotab interne di "Social (IG & FB)" nell'Hub Admin:
// - Post (Archivio 21 Post A.S. 2026-2027 + sola coda Post)
// - Storie (12 Storie Giochi 2027 + 20 "Le domande di Prof. Memmo" + sola coda Storie)
// - Reel (Reel Portale, Promo Fantaletteratura, Reel Giochi esistenti, stato Promo 11 giochi + sola coda Reel)
// - Rubriche, Idee e Caroselli (12 "Come funziona?", 9 "Trova il tuo metodo", Carosello Fantaletteratura, 8 Palette + sola coda Caroselli)
// - Regole & Prompt (Regolamento Social v1.0 + 4 Prompt Master interattivi per Antigravity e Canva)
// Nota: NON modifica in alcun modo SocialService né la pubblicazione su Firestore/Meta. La Newsletter resta separata.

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

    const ARCHIVE_POSTS_2627 = [
        { num: '1', label: '1. Settembre', folder: 'Post/1. Settembre' },
        { num: '2', label: '2. Settembre', folder: 'Post/2 Settembre' },
        { num: '3', label: '3. Settembre', folder: 'Post/3. Settembre' },
        { num: '4', label: '4. Settembre', folder: 'Post/4. Settembre' },
        { num: '6', label: '6. Ottobre', folder: 'Post/6. Ottobre' },
        { num: '7', label: '7. Novembre', folder: 'Post/7. Novembre' },
        { num: '8', label: '8. Dicembre', folder: 'Post/8. Dicembre' },
        { num: '9', label: '9. Gennaio', folder: 'Post/9. Gennaio' },
        { num: '10', label: '10. Febbraio', folder: 'Post/10. Febbraio' },
        { num: '11', label: '11. Marzo', folder: 'Post/11. Marzo' },
        { num: '11.1', label: '11.1 Marzo', folder: 'Post/11.1 Marzo' },
        { num: '11.2', label: '11.2 Marzo - Pasqua', folder: 'Post/11.2 Marzo - Pasqua' },
        { num: '12', label: '12. Aprile', folder: 'Post/12. Aprile' },
        { num: '13', label: '13. Maggio', folder: 'Post/13. Maggio' },
        { num: '14', label: '14. Giugno', folder: 'Post/14. Giugno' },
        { num: '15', label: '15. Giugno', folder: 'Post/15. Giugno' },
        { num: '16', label: '16. Giugno - Chiusura Fantaletteratura', folder: 'Post/16. Giugno - chiusura Fantaletteratura' },
        { num: '17', label: '17. Giugno - Chiusura anno', folder: 'Post/17. Giugno - chiusura anno' },
        { num: '18', label: '18. Luglio', folder: 'Post/18. Luglio' },
        { num: '19', label: '19. Agosto', folder: 'Post/19. Agosto' }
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
        },
        {
            id: 'reel-gioco-rotta',
            title: 'Reel Gioco — La Rotta degli Eroi',
            badge: 'Archivio Reel Giochi',
            dateLabel: 'Pronto in cartella Reel giochi',
            scheduleLocal: '',
            fileName: 'A.S. 2026-2027/Reel giochi/IG - La rotta degli eroi - reel.mp4',
            ctaUrl: 'https://prof-memmo.github.io/games/rotta-eroi-dettagli.html',
            notes: 'Reel già presente in archivio locale (da affiancare o aggiornare poi col nuovo Modello 5 Slide).',
            caption: ''
        },
        {
            id: 'reel-gioco-palestra',
            title: 'Reel Gioco — Palestra di Riflessione',
            badge: 'Archivio Reel Giochi',
            dateLabel: 'Pronto in cartella Reel giochi',
            scheduleLocal: '',
            fileName: 'A.S. 2026-2027/Reel giochi/IG - Palestra di riflessione - reel.mp4',
            ctaUrl: 'https://prof-memmo.github.io/games/palestra-riflessione-dettagli.html',
            notes: 'Reel già presente in archivio locale (da affiancare o aggiornare poi col nuovo Modello 5 Slide).',
            caption: ''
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

    const DOMANDE_STORIES = [
        '1. Settembre', '2. Settembre', '3. Ottobre', '4. Ottobre', '5. Novembre',
        '6. Novembre', '7. Dicembre', '8. Dicembre', '9. Gennaio', '10. Gennaio',
        '11. Febbraio', '12. Febbraio', '13. Marzo', '14. Marzo', '15. Aprile',
        '16. Aprile', '17. Maggio', '18. Maggio', '19. Giugno', '20. Giugno'
    ];

    const CAROSELLI_TROVA_METODO = [
        '1. Il libro basta per studiare',
        '2. Ripetere a voce funziona davvero',
        '3. Trasforma lo studio in un podcast',
        '4. Studiare tante ore è sempre meglio',
        '5. Schemi, mappe o riassunti',
        "6. Come gestire l'ansia prima di una verifica",
        '7. Ripassare non significa rileggere',
        '8. Studiare da soli o con qualcuno',
        '9. Trova il tuo superpotere nello studio'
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
                .socsec-grid-compact { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
                .socsec-grid-2 { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
                @media (min-width: 820px) { .socsec-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
                .socsec-card { padding: 14px 16px; border-radius: 12px; border: 1px solid #cbd5e1; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
                .socsec-card-muted { background: #f8fafc; }
                .socsec-alert { padding: 14px 16px; border-radius: 10px; border-left: 4px solid #d97706; background: #fffbeb; border-top: 1px solid #fde68a; border-right: 1px solid #fde68a; border-bottom: 1px solid #fde68a; color: #78350f; font-size: 0.86rem; line-height: 1.45; }
                .socsec-alert-info { border-left-color: #1d4ed8; background: #eff6ff; border-top-color: #bfdbfe; border-right-color: #bfdbfe; border-bottom-color: #bfdbfe; color: #1e3a8a; }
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
                .socsec-details summary { cursor: pointer; font-weight: 800; color: #0f172a; font-size: 0.98rem; list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 0; }
                .socsec-details summary::-webkit-details-marker { display: none; }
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

        // Render semplice e pulito della SOLA coda del formato della tab (nessun muro di filtri extra!)
        renderFormatOnlyQueue: function (format, title, badgeStyle, emptyMsg) {
            const items = this.posts.filter(p => p.format === format);
            const cardsHtml = items.length === 0
                ? `<div style="padding:20px; text-align:center; color:#475569; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; font-size:0.88rem;">${this.esc(emptyMsg)}</div>`
                : items.map(post => window.SocialUI && typeof window.SocialUI.renderQueueCardHtml === 'function'
                    ? window.SocialUI.renderQueueCardHtml(post)
                    : ''
                ).join('');

            return `
                <div class="glass-panel" style="padding:18px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                        <h4 style="margin:0; color:#0f172a; font-size:1rem; font-weight:800;">
                            <i class="fa-solid fa-list-check" style="color:#047857;"></i> ${this.esc(title)}
                        </h4>
                        <span class="social-badge" style="${badgeStyle}">${items.length} in coda</span>
                    </div>
                    ${cardsHtml}
                </div>
            `;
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
        // TAB 3: POST (Archivio 20 Post A.S. 2026-2027 + sola coda Post)
        // ==========================================================
        renderPostTab: function () {
            const root = document.getElementById('social-subtab-panel-post');
            if (!root) return;

            const archiveCards = ARCHIVE_POSTS_2627.map(item => `
                <div class="socsec-card">
                    <div>
                        <div style="font-weight:800; color:#0f172a; font-size:0.92rem; margin-bottom:4px;">Post ${this.esc(item.label)}</div>
                        <div class="socsec-code-pill"><i class="fa-regular fa-folder-open"></i> ${this.esc(item.folder)}</div>
                    </div>
                    <button type="button" class="social-btn social-btn-primary" style="width:100%;" data-prep-post="${this.esc(item.label)}" data-prep-folder="${this.esc(item.folder)}">
                        <i class="fa-solid fa-calendar-plus"></i> Prepara in Coda
                    </button>
                </div>
            `).join('');

            root.innerHTML = `
                <div class="socsec-stack">
                    <div class="socsec-hero">
                        <div>
                            <h3 style="margin:0 0 4px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                <i class="fa-solid fa-image" style="color:#0284c7;"></i> Post (4:5 · 1080×1350)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Archivio dei tuoi Post in <code>A.S. 2026-2027/Post/</code> + i soli Post già presenti in coda Hub.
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

                    ${this.renderFormatOnlyQueue('post', 'Post in Coda Hub (solo Post)', 'background:#e0f2fe; color:#075985; border-color:#7dd3fc;', 'Nessun Post singolo ancora in coda Hub. Usa "Prepara in Coda" qui sotto o "Nuovo Post".')}

                    <div class="glass-panel" style="padding:18px;">
                        <details class="socsec-details" open>
                            <summary>
                                <span><i class="fa-regular fa-folder-open" style="color:#0284c7;"></i> Archivio Post A.S. 2026-2027 (${ARCHIVE_POSTS_2627.length} cartelle pronte in locale)</span>
                                <span class="social-badge" style="background:#f1f5f9; color:#334155; border-color:#cbd5e1;">Didascalie post.pages</span>
                            </summary>
                            <div class="socsec-grid-compact" style="margin-top:14px;">${archiveCards}</div>
                        </details>
                    </div>
                </div>
            `;

            root.querySelectorAll('[data-prep-post]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const lbl = btn.getAttribute('data-prep-post') || '';
                    const folder = btn.getAttribute('data-prep-folder') || '';
                    window.SocialUI.prefillNewContent({
                        format: 'post',
                        title: `Post ${lbl}`,
                        fileHint: `Apri la cartella social/A.S. 2026-2027/${folder} e seleziona l'immagine (o cambia formato in Carosello se contiene più foto).`
                    });
                });
            });
        },

        // ==========================================================
        // TAB 4: STORIE (Sola coda Storie + 12 Storie Giochi 2027 + 20 Domande)
        // ==========================================================
        renderStoriesTab: function () {
            const root = document.getElementById('social-subtab-panel-stories');
            if (!root) return;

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
                            <div class="socsec-code-pill">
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

            const domandeHtml = DOMANDE_STORIES.map(d => `
                <div class="socsec-card socsec-card-muted">
                    <div style="font-weight:800; color:#0f172a; font-size:0.88rem;">Le domande di Prof. Memmo — ${this.esc(d)}</div>
                    <button type="button" class="social-btn social-btn-secondary" style="width:100%;" data-prep-domanda="${this.esc(d)}">
                        <i class="fa-solid fa-calendar-plus"></i> Prepara Storia
                    </button>
                </div>
            `).join('');

            root.innerHTML = `
                <div class="socsec-stack">
                    <div class="socsec-hero">
                        <div>
                            <h3 style="margin:0 0 4px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                <i class="fa-solid fa-clock-rotate-left" style="color:#7c3aed;"></i> Storie (9:16 · 8s Promo-Ready)
                            </h3>
                            <p style="margin:0; font-size:0.86rem; color:#475569;">
                                Le sole Storie in coda Hub + pacchetto <strong>12 Storie Giochi 2027</strong> + serie <strong>Le domande di Prof. Memmo</strong>.
                            </p>
                        </div>
                        <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.prefillNewContent({ format: 'story', title: 'Nuova Storia Prof. Memmo' })">
                            <i class="fa-solid fa-plus"></i> Nuova Storia
                        </button>
                    </div>

                    ${this.renderFormatOnlyQueue('story', 'Storie in Coda Hub (solo Storie)', 'background:#f3e8ff; color:#6b21a8; border-color:#d8b4fe;', 'Nessuna Storia ancora caricata in coda Hub. Usa "Prepara in Coda" qui sotto per programmarle.')}

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                            <div>
                                <h4 style="margin:0; color:#0f172a; font-size:1.02rem; font-weight:800;">
                                    <i class="fa-solid fa-wand-magic-sparkles" style="color:#1d4ed8;"></i> Pacchetto Storie Giochi 2027 (Pronte in locale)
                                </h4>
                                <div style="font-size:0.8rem; color:#475569; margin-top:3px;">
                                    Cartella: <code>social/A.S. 2026-2027/Storie/Storie Giochi 2027/</code>
                                </div>
                            </div>
                            <span class="social-badge" style="background:#eef2ff; color:#312e81; border-color:#a5b4fc;">${scheduledReadyCount} / ${READY_STORIES_2027.length} in coda Hub</span>
                        </div>
                        <div class="socsec-grid">${cardsHtml}</div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <details class="socsec-details">
                            <summary>
                                <span><i class="fa-solid fa-circle-question" style="color:#7c3aed;"></i> Archivio Storie "Le domande di Prof. Memmo" (${DOMANDE_STORIES.length} uscite)</span>
                                <span class="social-badge" style="background:#f1f5f9; color:#334155; border-color:#cbd5e1;">Apri elenco</span>
                            </summary>
                            <div class="socsec-grid-compact" style="margin-top:14px;">${domandeHtml}</div>
                        </details>
                    </div>
                </div>
            `;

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

            root.querySelectorAll('[data-prep-domanda]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const d = btn.getAttribute('data-prep-domanda') || '';
                    window.SocialUI.prefillNewContent({
                        format: 'story',
                        title: `Storia — Le domande di Prof. Memmo (${d})`,
                        fileHint: `Apri la cartella social/A.S. 2026-2027/Storie/Le domande di Prof. Memmo/${d}`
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
        // TAB 5: REEL (Sola coda Reel + Reel pronti + Stato Promo Giochi)
        // ==========================================================
        renderReelsTab: function () {
            const root = document.getElementById('social-subtab-panel-reels');
            if (!root) return;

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
                            <h4 style="margin:0 0 6px 0; color:#0f172a; font-size:1.02rem; font-weight:800;">${this.esc(r.title)}</h4>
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
                                <i class="fa-solid fa-calendar-plus"></i> ${match ? 'Apri in Coda' : 'Prepara in Coda'}
                            </button>
                            ${r.caption ? `
                                <button type="button" class="social-btn social-btn-secondary" data-copy-reel-caption="${this.esc(r.id)}">
                                    <i class="fa-regular fa-copy"></i> Copia didascalia
                                </button>
                            ` : ''}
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
                                I soli Reel in coda Hub + archivio Reel Portale &amp; Giochi pronti in locale.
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

                    ${this.renderFormatOnlyQueue('reel', 'Reel in Coda Hub (solo Reel)', 'background:#fce7f3; color:#9d174d; border-color:#f9a8d4;', 'Nessun Reel ancora caricato in coda Hub. Usa "Prepara in Coda" qui sotto o il Calendario Fantaletteratura.')}

                    <div class="glass-panel" style="padding:18px;">
                        <h4 style="margin:0 0 12px 0; color:#0f172a; font-size:1.02rem; font-weight:800;">
                            <i class="fa-solid fa-rocket" style="color:#1d4ed8;"></i> Archivio Reel Portale &amp; Giochi pronti in locale
                        </h4>
                        <div class="socsec-grid-2">${readyReelsHtml}</div>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                            <h4 style="margin:0; color:#0f172a; font-size:1rem; font-weight:800;">
                                <i class="fa-solid fa-gamepad" style="color:#047857;"></i> Stato Video Promo 5 Slide (Solo giochi attivi)
                            </h4>
                            <span style="font-size:0.8rem; color:#475569; font-weight:700;">Esclusi i giochi nascosti / in lavorazione</span>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">${gamesTrackerHtml}</div>
                    </div>
                </div>
            `;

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
                        caption: item.caption || '',
                        fileHint: `Seleziona il file pronto: ${item.fileName}`
                    });
                });
            });

            root.querySelectorAll('[data-copy-reel-caption]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-copy-reel-caption');
                    const item = READY_REELS.find(r => r.id === id);
                    if (item && item.caption) this.copyText(item.caption, `Didascalia ${item.title}`);
                });
            });
        },

        // ==========================================================
        // TAB 6: RUBRICHE, IDEE E CAROSELLI (Sola coda Caroselli + Archivio reale Caroselli + 8 Palette)
        // ==========================================================
        renderRubricheTab: function () {
            const root = document.getElementById('social-subtab-panel-rubriche');
            if (!root) return;

            const paletteHtml = HUB_PALETTES.map(p => `
                <button type="button" class="socsec-swatch" data-copy-hex="${this.esc(p.bg)}" style="background:${this.esc(p.bg)}; color:${this.esc(p.text)};">
                    <span style="font-weight:800; font-size:0.84rem;">${this.esc(p.name)}</span>
                    <span style="font-family:ui-monospace, monospace; font-size:0.75rem; opacity:0.85;">${this.esc(p.bg)} · accento ${this.esc(p.accent)}</span>
                </button>
            `).join('');

            const comeFunzionaHtml = Array.from({ length: 12 }, (_, idx) => {
                const n = idx + 1;
                return `
                    <div class="socsec-card socsec-card-muted">
                        <div>
                            <div style="font-weight:800; color:#0f172a; font-size:0.9rem; margin-bottom:4px;">#${n} · Come funziona?</div>
                            <div class="socsec-code-pill">Caroselli/${n}. Carosello IG - Come funziona</div>
                        </div>
                        <button type="button" class="social-btn social-btn-primary" style="width:100%;" data-prep-car-title="Carosello #${n} — Come funziona?" data-prep-car-folder="Caroselli/${n}. Carosello IG - Come funziona">
                            <i class="fa-solid fa-images"></i> Prepara Carosello
                        </button>
                    </div>
                `;
            }).join('');

            const trovaMetodoHtml = CAROSELLI_TROVA_METODO.map(t => `
                <div class="socsec-card socsec-card-muted">
                    <div>
                        <div style="font-weight:800; color:#0f172a; font-size:0.9rem; margin-bottom:4px;">${this.esc(t)}</div>
                        <div class="socsec-code-pill">Caroselli/Trova il tuo metodo/${this.esc(t)}</div>
                    </div>
                    <button type="button" class="social-btn social-btn-primary" style="width:100%;" data-prep-car-title="Trova il tuo metodo — ${this.esc(t)}" data-prep-car-folder="Caroselli/Trova il tuo metodo/${this.esc(t)}">
                        <i class="fa-solid fa-images"></i> Prepara Carosello
                    </button>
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
                                I soli Caroselli in coda Hub + archivio completo dei tuoi Caroselli in <code>A.S. 2026-2027/Caroselli/</code> e le 8 Palette ufficiali.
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

                    ${this.renderFormatOnlyQueue('carousel', 'Caroselli in Coda Hub (solo Caroselli)', 'background:#fef3c7; color:#92400e; border-color:#fcd34d;', 'Nessun Carosello ancora presente in coda Hub. Usa "Prepara Carosello" qui sotto o "Oroscopo".')}

                    <div class="glass-panel" style="padding:18px;">
                        <details class="socsec-details" open>
                            <summary>
                                <span><i class="fa-solid fa-images" style="color:#1d4ed8;"></i> Caroselli "Come funziona?" (12 uscite) + Carosello Fantaletteratura</span>
                                <span class="social-badge" style="background:#eef2ff; color:#312e81; border-color:#c7d2fe;">Didascalie .pages in cartella</span>
                            </summary>
                            <div style="margin-top:12px; margin-bottom:12px;">
                                <div class="socsec-card">
                                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                                        <div>
                                            <div style="font-weight:800; color:#0f172a; font-size:0.98rem;">Carosello Fantaletteratura</div>
                                            <div class="socsec-code-pill" style="margin-top:4px;">Caroselli/Carosello Fantaletteratura</div>
                                        </div>
                                        <button type="button" class="social-btn social-btn-primary" data-prep-car-title="Carosello — Fantaletteratura" data-prep-car-folder="Caroselli/Carosello Fantaletteratura">
                                            <i class="fa-solid fa-images"></i> Prepara Carosello
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div class="socsec-grid-compact">${comeFunzionaHtml}</div>
                        </details>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <details class="socsec-details">
                            <summary>
                                <span><i class="fa-solid fa-compass" style="color:#047857;"></i> Caroselli "Trova il tuo metodo" (9 uscite · da Febbraio)</span>
                                <span class="social-badge" style="background:#ecfdf5; color:#065f46; border-color:#a7f3d0;">Apri elenco</span>
                            </summary>
                            <div class="socsec-grid-compact" style="margin-top:14px;">${trovaMetodoHtml}</div>
                        </details>
                    </div>

                    <div class="glass-panel" style="padding:18px;">
                        <h4 style="margin:0 0 10px 0; color:#0f172a; font-size:1rem; font-weight:800;">
                            <i class="fa-solid fa-palette" style="color:#7c3aed;"></i> Le 8 Palette Ufficiali Hub (clicca per copiare l'HEX in Canva)
                        </h4>
                        <div class="socsec-palette-grid">${paletteHtml}</div>
                    </div>
                </div>
            `;

            root.querySelectorAll('[data-copy-hex]').forEach(btn => {
                btn.addEventListener('click', () => {
                    this.copyText(btn.getAttribute('data-copy-hex') || '', 'Codice colore HEX');
                });
            });

            root.querySelectorAll('[data-prep-car-title]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const t = btn.getAttribute('data-prep-car-title') || 'Nuovo Carosello';
                    const folder = btn.getAttribute('data-prep-car-folder') || '';
                    window.SocialUI.prefillNewContent({
                        format: 'carousel',
                        title: t,
                        fileHint: `Seleziona le slide nella cartella: social/A.S. 2026-2027/${folder}`
                    });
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
