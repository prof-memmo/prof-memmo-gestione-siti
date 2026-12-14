// shared/hub-salute.js
// Micro-sensore silenzioso di telemetria errori per l'Ecosistema Prof. Memmo (Pagina "Salute" nell'Hub Admin)
// Puramente additivo, non bloccante, GDPR-safe (nessuna email, nome o token registrato).
// Perimetro esclusivo: i 10 repository canonici dell'Ecosistema Prof. Memmo.

(function () {
    'use strict';

    if (window.HubSalute && window.HubSalute._initialized) return;

    const MAX_EVENTS_PER_SESSION = 15;
    const DEDUP_WINDOW_MS = 30000;
    let sessionSentCount = 0;
    const recentSignatures = {};

    const CANONICAL_PROJECTS = {
        'hub_admin': 'prof-memmo-gestione-siti',
        'hub_vetrina': 'games',
        'prof-memmo-games': 'games',
        'games': 'games',
        'fantaletteratura': 'fantaletteratura',
        'rotta_eroi': 'la-rotta-degli-eroi',
        'la-rotta-degli-eroi': 'la-rotta-degli-eroi',
        'corte_commedia': 'la-corte-della-commedia',
        'la-corte-della-commedia': 'la-corte-della-commedia',
        'palestra_riflessione': 'palestra-di-riflessione',
        'palestra-di-riflessione': 'palestra-di-riflessione',
        'ops_storia': 'ops-storia',
        'ops-storia': 'ops-storia',
        'l_oratore': 'l-oratore',
        'l-oratore': 'l-oratore',
        'historygram': 'historygram',
        'la-ruota-geografica': 'la-ruota-geografica',
        'la_ruota_geografica': 'la-ruota-geografica',
        'quindici-minuti-scrittura': 'quindici-minuti-scrittura',
        'quindici_minuti_scrittura': 'quindici-minuti-scrittura'
    };

    function detectProjectId() {
        try {
            const explicit = (window.HUB_GAME_ID || '').toString().trim().toLowerCase();
            if (explicit && CANONICAL_PROJECTS[explicit]) {
                return explicit === 'prof-memmo-games' ? 'hub_vetrina' : explicit;
            }
            const path = (window.location.pathname || '').toLowerCase();
            const host = (window.location.hostname || '').toLowerCase();

            if (path.includes('/fantaletteratura') || host.includes('fantaletteratura')) return 'fantaletteratura';
            if (path.includes('/la-rotta-degli-eroi') || host.includes('rotta')) return 'rotta_eroi';
            if (path.includes('/la-corte-della-commedia') || host.includes('commedia')) return 'corte_commedia';
            if (path.includes('/palestra-di-riflessione') || host.includes('palestra')) return 'palestra_riflessione';
            if (path.includes('/ops-storia') || path.includes('/ops-web') || host.includes('ops')) return 'ops_storia';
            if (path.includes('/l-oratore') || host.includes('oratore')) return 'l_oratore';
            if (path.includes('/historygram') || host.includes('historygram')) return 'historygram';
            if (path.includes('/la-ruota-geografica') || host.includes('ruota')) return 'la-ruota-geografica';
            if (path.includes('/quindici-minuti-scrittura') || host.includes('quindici-minuti')) return 'quindici-minuti-scrittura';
            if (path.includes('/prof-memmo-gestione-siti') || host.includes('gestionesiti')) return 'hub_admin';
            if (path.includes('/prof-memmo-games') || path.includes('/games') || host.includes('profmemmo')) return 'hub_vetrina';
        } catch (e) {}
        return 'hub_vetrina';
    }

    function detectEnv() {
        try {
            const host = (window.location.hostname || '').toLowerCase();
            const path = (window.location.pathname || '').toLowerCase();
            if (host === 'localhost' || host === '127.0.0.1' || host === '') return 'local';
            if (path.includes('/preview')) return 'preview';
            return 'live';
        } catch (e) {
            return 'live';
        }
    }

    function detectRole() {
        try {
            const rawRole = (localStorage.getItem('hub_user_role') || localStorage.getItem('pm_user_role') || '').toLowerCase().trim();
            if (rawRole === 'admin' || rawRole === 'amministratore') return 'admin';
            if (rawRole === 'docente') return 'docente';
            if (rawRole === 'studente') return 'studente';
            if (rawRole === 'viandante') return 'viandante';
            if (localStorage.getItem('hub_user_class') || localStorage.getItem('pm_student_class')) return 'studente';
            if (localStorage.getItem('hub_user_email') || localStorage.getItem('fanta_user_email')) return 'utente';
        } catch (e) {}
        return 'ospite';
    }

    function detectDeviceAndBrowser() {
        const ua = (navigator.userAgent || '');
        let browser = 'Altro';
        if (/Edg\//i.test(ua)) browser = 'Edge';
        else if (/CriOS|Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
        else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
        else if (/Safari/i.test(ua)) browser = 'Safari';

        let device = 'Desktop';
        if (/iPad|Tablet/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
            device = 'Tablet/iPad';
        } else if (/Mobi|Android|iPhone|iPod/i.test(ua)) {
            device = 'Mobile';
        }
        const viewport = `${window.innerWidth || 0}x${window.innerHeight || 0}`;
        return { browser, device, viewport };
    }

    function sanitizePath(rawUrl) {
        try {
            const u = new URL(rawUrl || window.location.href, window.location.origin);
            return u.pathname.slice(0, 200);
        } catch (e) {
            return (window.location.pathname || '/').slice(0, 200);
        }
    }

    function sanitizeText(str, maxLen) {
        if (!str) return '';
        let s = String(str);
        // Rimuove eventuali token/email/query sensibili prima di salvare
        s = s.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email-rimossa]');
        s = s.replace(/(pm_sso|token|apikey|key|password|secret)=[^&\s#]+/gi, '$1=[rimosso]');
        return s.slice(0, maxLen || 600);
    }

    function simpleHash(str) {
        let h = 5381;
        for (let i = 0; i < str.length; i++) {
            h = ((h << 5) + h) + str.charCodeAt(i);
            h = h & 0x7fffffff;
        }
        return h.toString(36);
    }

    function shouldIgnoreError(message, sourceFile) {
        const msg = (message || '').toLowerCase();
        const src = (sourceFile || '').toLowerCase();
        if (!msg) return true;
        if (src.startsWith('chrome-extension://') || src.startsWith('moz-extension://') || src.startsWith('safari-extension://')) return true;
        if (msg.includes('resizeobserver loop')) return true;
        if (msg === 'script error.' || msg === 'script error') return true;
        if (msg.includes('hub_error_logs')) return true; // Anti-loop infinito su errori di scrittura telemetria
        return false;
    }

    function getFirestoreDb() {
        try {
            if (window.fbDb && window.fbDb.hub) return window.fbDb.hub;
            if (window.db && typeof window.db.collection === 'function') return window.db;
            if (typeof firebase !== 'undefined' && firebase.firestore && (firebase.apps || []).length > 0) {
                return firebase.firestore();
            }
        } catch (e) {}
        return null;
    }

    function sendErrorReport(payload) {
        try {
            if (sessionSentCount >= MAX_EVENTS_PER_SESSION) return;

            const project = detectProjectId();
            const env = detectEnv();
            // Non inquina la telemetria cloud da test locali su localhost, salvo forzatura esplicita
            if (env === 'local' && !window.HUB_SALUTE_ALLOW_LOCAL) return;

            const message = sanitizeText(payload.message, 1000);
            const sourceFile = sanitizePath(payload.sourceFile || '');
            if (shouldIgnoreError(message, payload.sourceFile)) return;

            const line = Number(payload.line) || 0;
            const col = Number(payload.col) || 0;
            const category = sanitizeText(payload.category || 'runtime_js', 60);
            const signatureBase = `${project}|${category}|${sourceFile}|${line}|${message.slice(0, 140)}`;
            const sigHash = simpleHash(signatureBase);
            const docId = `salute_${project.replace(/[^a-z0-9_-]/g, '_')}_${sigHash}`.slice(0, 120);

            const nowMs = Date.now();
            if (recentSignatures[docId] && (nowMs - recentSignatures[docId]) < DEDUP_WINDOW_MS) {
                return;
            }
            recentSignatures[docId] = nowMs;
            sessionSentCount++;

            const db = getFirestoreDb();
            if (!db) return;

            const { browser, device, viewport } = detectDeviceAndBrowser();
            const nowIso = new Date().toISOString();

            const docData = {
                id: docId,
                project: project,
                repo: CANONICAL_PROJECTS[project] || project,
                env: env,
                category: category,
                message: message,
                sourceFile: sourceFile,
                line: line,
                col: col,
                stack: sanitizeText(payload.stack || '', 1200),
                page: sanitizePath(window.location.href),
                role: detectRole(),
                device: device,
                browser: browser,
                viewport: viewport,
                status: 'open',
                lastSeen: nowIso,
                count: (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue)
                    ? firebase.firestore.FieldValue.increment(1)
                    : 1
            };

            db.collection('hub_error_logs').doc(docId).set(docData, { merge: true }).catch(() => {
                // Silenzioso per definizione: non deve mai disturbare l'utente
            });
        } catch (e) {
            // Silenzioso
        }
    }

    // 1. Intercettazione errori JavaScript runtime non gestiti
    window.addEventListener('error', function (event) {
        try {
            if (!event) return;
            const msg = event.message || (event.error && event.error.message) || '';
            const src = event.filename || '';
            const stack = (event.error && event.error.stack) || '';
            sendErrorReport({
                category: 'runtime_js',
                message: msg,
                sourceFile: src,
                line: event.lineno || 0,
                col: event.colno || 0,
                stack: stack
            });
        } catch (e) {}
    });

    // 2. Intercettazione Promise rifiutate (es. Firestore permission-denied, salvataggi falliti)
    window.addEventListener('unhandledrejection', function (event) {
        try {
            if (!event) return;
            const reason = event.reason;
            let msg = '';
            let stack = '';
            let category = 'promise_error';

            if (typeof reason === 'string') {
                msg = reason;
            } else if (reason && typeof reason === 'object') {
                msg = reason.message || reason.code || String(reason);
                stack = reason.stack || '';
                if ((reason.code && String(reason.code).includes('permission')) || msg.toLowerCase().includes('insufficient permissions')) {
                    category = 'firestore_permissions';
                } else if (msg.toLowerCase().includes('firebase') || msg.toLowerCase().includes('firestore')) {
                    category = 'firestore_error';
                }
            }

            if (msg) {
                sendErrorReport({
                    category: category,
                    message: msg,
                    sourceFile: window.location.pathname,
                    line: 0,
                    col: 0,
                    stack: stack
                });
            }
        } catch (e) {}
    });

    window.HubSalute = {
        _initialized: true,
        version: '1.0.0',
        getProjectId: detectProjectId,
        report: function (category, message, meta) {
            const m = meta || {};
            sendErrorReport({
                category: category || 'custom',
                message: message || 'Errore segnalato',
                sourceFile: m.sourceFile || window.location.pathname,
                line: m.line || 0,
                col: m.col || 0,
                stack: m.stack || ''
            });
        }
    };
})();
