// js/services/salute/salute-service.js
// Servizio centrale per la pagina "Salute" dell'Hub Admin Prof. Memmo.
// Sola lettura sui dati dell'ecosistema (eccetto gestione stato/pulizia dei soli log in hub_error_logs).
// Perimetro esclusivo: i 10 repository canonici dell'Ecosistema Prof. Memmo (esclusa Supplenze App).

(function () {
    'use strict';

    const CANONICAL_SITES = [
        { id: 'hub_admin', name: 'Hub Admin', repo: 'prof-memmo-gestione-siti', url: 'https://prof-memmo.github.io/prof-memmo-gestione-siti/', type: 'admin' },
        { id: 'hub_vetrina', name: 'Vetrina & Catalogo Giochi', repo: 'games', url: 'https://prof-memmo.github.io/games/', type: 'vetrina' },
        { id: 'fantaletteratura', name: 'FantaLetteratura', repo: 'fantaletteratura', url: 'https://prof-memmo.github.io/fantaletteratura/', type: 'gioco' },
        { id: 'rotta_eroi', name: 'La Rotta degli Eroi', repo: 'la-rotta-degli-eroi', url: 'https://prof-memmo.github.io/la-rotta-degli-eroi/', type: 'gioco' },
        { id: 'corte_commedia', name: 'La Corte della Commedia', repo: 'la-corte-della-commedia', url: 'https://prof-memmo.github.io/la-corte-della-commedia/', type: 'gioco' },
        { id: 'palestra_riflessione', name: 'La Palestra di Riflessione', repo: 'palestra-di-riflessione', url: 'https://prof-memmo.github.io/palestra-di-riflessione/', type: 'gioco' },
        { id: 'ops_storia', name: 'Ops! Operazione Storia', repo: 'ops-storia', url: 'https://prof-memmo.github.io/ops-storia/', type: 'gioco' },
        { id: 'l_oratore', name: "L'Oratore", repo: 'l-oratore', url: 'https://prof-memmo.github.io/l-oratore/', type: 'gioco' },
        { id: 'historygram', name: 'HistoryGram', repo: 'historygram', url: 'https://prof-memmo.github.io/historygram/', type: 'gioco' },
        { id: 'la-ruota-geografica', name: 'La Ruota Geografica', repo: 'la-ruota-geografica', url: 'https://prof-memmo.github.io/la-ruota-geografica/', type: 'gioco' },
        { id: 'quindici-minuti-scrittura', name: '15 Minuti di Laboratorio', repo: 'quindici-minuti-scrittura', url: 'https://prof-memmo.github.io/quindici-minuti-scrittura/', type: 'gioco' }
    ];

    const SaluteService = {
        CANONICAL_SITES: CANONICAL_SITES,

        getSiteMeta(projectId) {
            return CANONICAL_SITES.find(s => s.id === projectId || s.repo === projectId) || {
                id: projectId || 'ecosistema',
                name: projectId || 'Ecosistema',
                repo: projectId || 'ecosistema',
                url: ''
            };
        },

        _getDb() {
            if (window.fbDb && window.fbDb.hub) return window.fbDb.hub;
            if (window.db && typeof window.db.collection === 'function') return window.db;
            return null;
        },

        // -----------------------------------------------------------------
        // 1. TELEMETRIA ERRORI LIVE (hub_error_logs)
        // -----------------------------------------------------------------
        async fetchErrorLogs() {
            const db = this._getDb();
            if (!db) {
                return { logs: [], rulesReady: false, error: 'Database Firestore non inizializzato.' };
            }

            try {
                const snap = await db.collection('hub_error_logs').limit(150).get();
                const logs = [];
                snap.forEach(doc => {
                    const data = doc.data() || {};
                    logs.push({
                        docId: doc.id,
                        project: data.project || 'ecosistema',
                        repo: data.repo || this.getSiteMeta(data.project).repo,
                        env: data.env || 'live',
                        category: data.category || 'runtime_js',
                        message: data.message || 'Errore sconosciuto',
                        sourceFile: data.sourceFile || '',
                        line: data.line || 0,
                        col: data.col || 0,
                        stack: data.stack || '',
                        page: data.page || '',
                        role: data.role || 'ospite',
                        device: data.device || 'Desktop',
                        browser: data.browser || 'Altro',
                        viewport: data.viewport || '',
                        status: data.status || 'open',
                        count: Number(data.count) || 1,
                        lastSeen: data.lastSeen || ''
                    });
                });

                logs.sort((a, b) => (b.lastSeen || '').localeCompare(a.lastSeen || ''));
                return { logs, rulesReady: true, error: null };
            } catch (e) {
                const msg = e && e.message ? e.message : String(e);
                return { logs: [], rulesReady: false, error: msg };
            }
        },

        async setErrorStatus(docId, newStatus) {
            const db = this._getDb();
            if (!db || !docId) throw new Error('Connessione DB non pronta.');
            await db.collection('hub_error_logs').doc(docId).set({
                status: newStatus,
                updatedAt: new Date().toISOString()
            }, { merge: true });
        },

        async resolveErrorsForRepos(repoList, releaseTimestampIso) {
            const db = this._getDb();
            if (!db || !Array.isArray(repoList) || repoList.length === 0) {
                return { resolvedCount: 0, resolvedIds: [] };
            }

            const cutoffIso = releaseTimestampIso || new Date().toISOString();
            const targetRepos = new Set();
            const targetIds = new Set();

            repoList.forEach(r => {
                const norm = String(r || '').trim().toLowerCase();
                if (!norm) return;
                targetRepos.add(norm);
                const meta = CANONICAL_SITES.find(s =>
                    s.repo.toLowerCase() === norm || s.id.toLowerCase() === norm
                );
                if (meta) {
                    targetRepos.add(meta.repo.toLowerCase());
                    targetIds.add(meta.id.toLowerCase());
                } else {
                    targetIds.add(norm);
                }
            });

            if (targetRepos.size === 0 && targetIds.size === 0) {
                return { resolvedCount: 0, resolvedIds: [] };
            }

            try {
                const snap = await db.collection('hub_error_logs').limit(150).get();
                const nowIso = new Date().toISOString();
                const updates = [];
                const resolvedIds = [];

                snap.forEach(doc => {
                    const data = doc.data() || {};
                    if (data.status === 'resolved') return;

                    const docRepo = String(data.repo || '').trim().toLowerCase();
                    const docProj = String(data.project || '').trim().toLowerCase();
                    const matchesProject = (docRepo && targetRepos.has(docRepo)) || (docProj && (targetIds.has(docProj) || targetRepos.has(docProj)));
                    if (!matchesProject) return;

                    // Chiude solo errori registrati prima o al momento del rilascio
                    if (data.lastSeen && String(data.lastSeen) > cutoffIso) return;

                    resolvedIds.push(doc.id);
                    updates.push(
                        db.collection('hub_error_logs').doc(doc.id).set({
                            status: 'resolved',
                            resolvedReason: 'auto_release',
                            resolvedByReleaseAt: cutoffIso,
                            updatedAt: nowIso
                        }, { merge: true })
                    );
                });

                if (updates.length > 0) {
                    await Promise.all(updates);
                }
                return { resolvedCount: resolvedIds.length, resolvedIds };
            } catch (e) {
                console.warn('Avviso chiusura automatica errori Salute post-rilascio:', e);
                return { resolvedCount: 0, resolvedIds: [], error: e && e.message ? e.message : String(e) };
            }
        },

        async deleteErrorLog(docId) {
            const db = this._getDb();
            if (!db || !docId) throw new Error('Connessione DB non pronta.');
            await db.collection('hub_error_logs').doc(docId).delete();
        },

        async sendTestLog() {
            const db = this._getDb();
            if (!db) throw new Error('Database Firestore non inizializzato.');
            const docId = 'salute_hub_admin_test_verifica';
            const nowIso = new Date().toISOString();
            await db.collection('hub_error_logs').doc(docId).set({
                id: docId,
                project: 'hub_admin',
                repo: 'prof-memmo-gestione-siti',
                env: window.location.pathname.indexOf('/preview') !== -1 ? 'preview' : 'live',
                category: 'test_sensore',
                message: '[TEST] Verifica funzionamento raccolta errori pagina Salute',
                sourceFile: '/shared/hub-salute.js',
                line: 1,
                col: 1,
                stack: '',
                page: window.location.pathname || '/index.html',
                role: 'admin',
                device: 'Desktop',
                browser: 'Test Manuale',
                viewport: `${window.innerWidth || 0}x${window.innerHeight || 0}`,
                status: 'open',
                lastSeen: nowIso,
                count: 1
            }, { merge: true });
            return docId;
        },

        explainErrorInPlainItalian(err) {
            const msg = ((err && err.message) || '').toLowerCase();
            const cat = ((err && err.category) || '').toLowerCase();

            if (cat === 'test_sensore' || msg.includes('[test]')) {
                return {
                    severity: 'test',
                    severityLabel: 'Test Sensore',
                    plainText: 'Evento di prova inviato manualmente per verificare che Firebase riceva correttamente i log. Il collegamento funziona: puoi eliminarlo con il tasto cestino.'
                };
            }
            if (cat.includes('permission') || msg.includes('insufficient permissions') || msg.includes('permission-denied')) {
                return {
                    severity: 'high',
                    severityLabel: 'Bloccante',
                    plainText: 'Permesso database negato: un utente ha provato a leggere o salvare un dato bloccato dalle regole di sicurezza Firebase.'
                };
            }
            if (msg.includes('syntaxerror') || msg.includes('unexpected token')) {
                return {
                    severity: 'high',
                    severityLabel: 'Bloccante',
                    plainText: 'Errore di sintassi nel codice: impedisce il corretto avvio di una funzione o di uno script della pagina.'
                };
            }
            if (msg.includes('cannot read properties') || msg.includes('cannot read property') || msg.includes('is not a function') || msg.includes('is not defined') || msg.includes('null is not an object') || msg.includes('undefined is not an object')) {
                return {
                    severity: 'high',
                    severityLabel: 'Bloccante',
                    plainText: 'Elemento o comando non trovato nella pagina: il codice ha cercato un pulsante, un dato o un riquadro che non era pronto al momento del clic.'
                };
            }
            if (msg.includes('auth') || msg.includes('token') || msg.includes('login') || msg.includes('unauthorized')) {
                return {
                    severity: 'high',
                    severityLabel: 'Bloccante',
                    plainText: 'Problema di riconoscimento account o sessione di accesso (SSO) durante l’ingresso dell’utente.'
                };
            }
            if (msg.includes('network') || msg.includes('failed to fetch') || msg.includes('load failed') || msg.includes('offline') || msg.includes('timeout') || msg.includes('aborted')) {
                return {
                    severity: 'low',
                    severityLabel: 'Minore',
                    plainText: 'Problema temporaneo di connessione o rete lenta sul dispositivo dell’utente (spesso si risolve ricaricando la pagina).'
                };
            }
            if (msg.includes('quota') || msg.includes('storage')) {
                return {
                    severity: 'medium',
                    severityLabel: 'Da controllare',
                    plainText: 'Memoria locale del browser piena o limite temporaneo raggiunto sul dispositivo dell’utente.'
                };
            }
            return {
                severity: 'medium',
                severityLabel: 'Da controllare',
                plainText: 'Anomalia tecnica imprevista durante l’uso della pagina: copia il prompt e incollalo in Antigravity per capire esattamente cosa è successo.'
            };
        },

        // -----------------------------------------------------------------
        // 2. PING NON BLOCCANTE DEI 10 SITI CANONICI
        // -----------------------------------------------------------------
        async pingSite(url, timeoutMs = 5000) {
            const t0 = performance.now();
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), timeoutMs);
            try {
                await fetch(url, { method: 'HEAD', mode: 'no-cors', cache: 'no-cache', signal: controller.signal });
                clearTimeout(timer);
                return { ok: true, latency: Math.round(performance.now() - t0), error: null };
            } catch (err) {
                clearTimeout(timer);
                return {
                    ok: false,
                    latency: Math.round(performance.now() - t0),
                    error: err && err.name === 'AbortError' ? 'Timeout (>5s)' : 'Servizio non raggiungibile'
                };
            }
        },

        // -----------------------------------------------------------------
        // 3. SCANSIONE COMPLETA DI SALUTE (SOLA LETTURA SUI DATI REALI)
        // -----------------------------------------------------------------
        async runFullHealthScan() {
            const now = new Date();
            const timestamp = {
                iso: now.toISOString(),
                label: `${now.toLocaleDateString('it-IT')} ${now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`
            };

            const findings = [];
            const improvements = [];
            const sitesStatus = [];

            // A. Carica errori live da hub_error_logs
            const logsRes = await this.fetchErrorLogs();
            const openErrors = logsRes.logs.filter(l => l.status !== 'resolved');

            if (!logsRes.rulesReady) {
                findings.push({
                    id: 'rules_hub_error_logs',
                    severity: 'warning',
                    project: 'hub_admin',
                    title: 'Regole Firestore per la telemetria errori non ancora pubblicate',
                    details: `Impossibile leggere la collezione hub_error_logs (${logsRes.error || 'permesso negato'}). Le regole sono già pronte in hub.firestore.rules ma vanno pubblicate su Firebase.`,
                    action: 'Pubblicare le regole Firestore aggiornate su Firebase (firebase deploy --only firestore:rules) per attivare la lettura e raccolta degli errori live.'
                });
            }

            // B. Verifica raggiungibilità 10 siti canonici (in parallelo)
            const siteChecks = await Promise.all(CANONICAL_SITES.map(async (site) => {
                if (site.id === 'hub_admin') {
                    return { ...site, ok: true, latency: 1, error: null };
                }
                const res = await this.pingSite(site.url);
                return { ...site, ...res };
            }));

            siteChecks.forEach(s => {
                sitesStatus.push(s);
                if (!s.ok) {
                    findings.push({
                        id: `site_down_${s.id}`,
                        severity: 'error',
                        project: s.id,
                        title: `Sito non raggiungibile: ${s.name}`,
                        details: `${s.url} non risponde (${s.error || 'errore di rete'}).`,
                        action: `Controllare il deploy GitHub Pages del repository ${s.repo} e verificare eventuali errori di pubblicazione.`
                    });
                } else if (s.latency > 2200) {
                    improvements.push({
                        id: `site_slow_${s.id}`,
                        priority: 'media',
                        project: s.id,
                        title: `Tempo di risposta elevato su ${s.name} (${s.latency}ms)`,
                        details: `Il sito risponde ma con latenza superiore a 2,2 secondi. Potrebbe essere utile verificare il peso degli asset iniziali o la cache.`,
                        action: `Analizzare i tempi di caricamento iniziale su ${s.repo} e ottimizzare eventuali immagini/script bloccanti (solo se necessario).`
                    });
                }
            });

            // C. Controlli proattivi sui dati reali Firestore (100% READ-ONLY)
            const db = this._getDb();
            const metrics = {
                activeFantaTeams: 0,
                emptyRosterTeams: 0,
                oldCalendarDates: 0,
                totalUsers: 0,
                missingRole: 0,
                pendingUsers: 0,
                totalTeachers: 0,
                teachersWithClass: 0,
                totalClasses: 0,
                emptyClasses: 0,
                paidUsersCount: 0,
                freeUsersCount: 0,
                expiringSoon: 0,
                expiredPaid: 0,
                failedTx: 0,
                pendingEsp: 0,
                unreadPosta: 0,
                didacticOverrides: 0,
                isMonetActive: false,
                monetPricesOk: true
            };

            if (db) {
                // C1. FantaLetteratura: Squadre e Calendario
                try {
                    const teamsSnap = await db.collection('fanta_teams').get();
                    let activeTeams = 0;
                    let emptyRosterTeams = 0;
                    let missingOwnerTeams = 0;

                    teamsSnap.forEach(doc => {
                        const t = doc.data() || {};
                        if (t.status === 'archived' || t.archivedYear) return;
                        activeTeams++;
                        const authorsArr = Array.isArray(t.authors) ? t.authors : (Array.isArray(t.roster) ? t.roster : []);
                        const validAuthors = authorsArr.filter(Boolean);
                        if (validAuthors.length === 0) emptyRosterTeams++;
                        if (!t.ownerEmail && !t.classCode) missingOwnerTeams++;
                    });
                    metrics.activeFantaTeams = activeTeams;
                    metrics.emptyRosterTeams = emptyRosterTeams;

                    if (emptyRosterTeams > 0) {
                        findings.push({
                            id: 'fanta_empty_rosters',
                            severity: 'warning',
                            project: 'fantaletteratura',
                            title: `FantaLetteratura: ${emptyRosterTeams} squadre attive su ${activeTeams} non hanno autori schierati`,
                            details: `Risultano ${emptyRosterTeams} squadre attive senza rosa autori salvata. Prima dell'avvio della Giornata 1 verifica che il flusso di schieramento funzioni per studenti e docenti.`,
                            action: 'Verificare da account studente e docente lo schieramento dei 5 autori e controllare eventuali errori in hub_error_logs.'
                        });
                    }
                    if (missingOwnerTeams > 0) {
                        findings.push({
                            id: 'fanta_orphan_teams',
                            severity: 'warning',
                            project: 'fantaletteratura',
                            title: `FantaLetteratura: ${missingOwnerTeams} squadre senza docente o codice classe`,
                            details: `Alcuni documenti in fanta_teams non hanno né ownerEmail né classCode valorizzati.`,
                            action: 'Controllare i documenti orfani in fanta_teams dal pannello Admin di FantaLetteratura.'
                        });
                    }
                } catch (e) {
                    findings.push({
                        id: 'fanta_teams_read_err',
                        severity: 'warning',
                        project: 'fantaletteratura',
                        title: 'Lettura fanta_teams non riuscita',
                        details: `Errore Firestore durante il controllo di fanta_teams: ${e.message}`,
                        action: 'Verificare le regole Firestore per fanta_teams in hub.firestore.rules.'
                    });
                }

                // C2. FantaLetteratura: Calendario Firestore overrides
                try {
                    const calDoc = await db.collection('fanta_calendar').doc('releases_config').get();
                    if (calDoc.exists) {
                        const calData = calDoc.data() || {};
                        const ov = calData.overrides || {};
                        const oldDates = Object.keys(ov).filter(k => ov[k] && ov[k].date && ov[k].date < '2027-01-01');
                        metrics.oldCalendarDates = oldDates.length;
                        if (oldDates.length > 0) {
                            findings.push({
                                id: 'fanta_calendar_old_overrides',
                                severity: 'warning',
                                project: 'fantaletteratura',
                                title: `Calendario FantaLetteratura: ${oldDates.length} uscite su Firestore hanno ancora date 2026`,
                                details: `Su Firestore (fanta_calendar/releases_config) sono presenti vecchi override anteriori al 2027 (${oldDates.slice(0, 4).join(', ')}...).`,
                                action: 'Aprire FantaLetteratura → Admin → Impostazioni e cliccare "Genera Calendario Nuovo Anno" (dal 2027-01-19) e "Azzera Tutte le Spunte Autori".'
                            });
                        }
                    }
                } catch (e) {}

                // C3. Hub Utenti, Abbonamenti, Scadenze & Conversione
                let teacherIds = new Set();
                let teacherEmails = new Set();
                let totalTeachers = 0;
                let freeUsersCount = 0;
                let paidUsersCount = 0;
                let isMonetActiveFlag = false;

                try {
                    const ecoDoc = await db.collection('hub_settings').doc('ecosistema').get();
                    if (ecoDoc.exists) {
                        const eco = ecoDoc.data() || {};
                        const cfg = eco.monetizzazione_config || {};
                        isMonetActiveFlag = !!eco.monetizzazione;
                        metrics.isMonetActive = isMonetActiveFlag;
                        metrics.monetPricesOk = !!(cfg.prezzo_mensile && cfg.prezzo_annuale);
                        if (!eco.monetizzazione) {
                            improvements.push({
                                id: 'monetizzazione_off',
                                priority: 'bassa',
                                project: 'hub_admin',
                                title: 'Monetizzazione attualmente disattivata (modalità gratuita)',
                                details: 'Il flag monetizzazione in hub_settings/ecosistema è impostato su false.',
                                action: 'Quando aprirai il servizio a pagamento, attivala dalla sezione "Piani & Prezzi" dopo un test completo su Stripe.'
                            });
                        } else if (!cfg.prezzo_mensile || !cfg.prezzo_annuale) {
                            findings.push({
                                id: 'monetizzazione_incomplete',
                                severity: 'error',
                                project: 'hub_admin',
                                title: 'Monetizzazione attiva ma configurazione prezzi incompleta',
                                details: 'Mancano prezzo_mensile o prezzo_annuale in hub_settings/ecosistema.',
                                action: 'Completare i listini nella sezione "Piani & Prezzi" dell\'Hub Admin.'
                            });
                        }
                    }
                } catch (e) {}

                try {
                    const usersSnap = await db.collection('hub_users').get();
                    let totalUsers = 0;
                    let missingRole = 0;
                    let pendingUsers = 0;
                    let expiringSoon = 0;
                    let expiredPaid = 0;
                    const nowMs = Date.now();
                    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

                    usersSnap.forEach(doc => {
                        const u = doc.data() || {};
                        totalUsers++;
                        const role = (u.role || '').toLowerCase();
                        if (!role) missingRole++;
                        if (u.statusAccount === 'pending') pendingUsers++;

                        if (role === 'docente') {
                            totalTeachers++;
                            teacherIds.add(doc.id);
                            if (u.email) teacherEmails.add(String(u.email).toLowerCase().trim());
                        }

                        const sub = (u.subscription || 'base').toLowerCase();
                        const isPaidSub = sub && sub !== 'base' && sub !== 'free' && sub !== 'studente' && sub !== 'admin';
                        if (isPaidSub) {
                            paidUsersCount++;
                            const rawExp = u.subscriptionEnd || u.scadenzaAbbonamento || u.expiresAt || u.subscriptionExpiresAt || null;
                            if (rawExp) {
                                let expMs = null;
                                if (typeof rawExp === 'object' && typeof rawExp.toMillis === 'function') {
                                    expMs = rawExp.toMillis();
                                } else {
                                    const parsed = Date.parse(rawExp);
                                    if (!isNaN(parsed)) expMs = parsed;
                                }
                                if (expMs !== null) {
                                    if (expMs < nowMs) expiredPaid++;
                                    else if ((expMs - nowMs) <= sevenDaysMs) expiringSoon++;
                                }
                            }
                        } else if (role === 'docente' || role === 'viandante') {
                            freeUsersCount++;
                        }
                    });

                    metrics.totalUsers = totalUsers;
                    metrics.missingRole = missingRole;
                    metrics.pendingUsers = pendingUsers;
                    metrics.totalTeachers = totalTeachers;
                    metrics.paidUsersCount = paidUsersCount;
                    metrics.freeUsersCount = freeUsersCount;
                    metrics.expiringSoon = expiringSoon;
                    metrics.expiredPaid = expiredPaid;

                    if (missingRole > 0) {
                        findings.push({
                            id: 'hub_users_missing_role',
                            severity: 'warning',
                            project: 'hub_admin',
                            title: `Profili Hub incompleti: ${missingRole} utenti senza ruolo su ${totalUsers}`,
                            details: `Ci sono ${missingRole} documenti in hub_users privi del campo role, che potrebbero creare incertezze nell'accesso SSO.`,
                            action: 'Verificare i profili privi di ruolo nella Dashboard Utenti dell\'Hub.'
                        });
                    }
                    if (expiredPaid > 0) {
                        findings.push({
                            id: 'hub_expired_paid_subs',
                            severity: 'warning',
                            project: 'hub_admin',
                            title: `${expiredPaid} abbonamenti a pagamento risultano scaduti`,
                            details: `Trovati ${expiredPaid} profili in hub_users con piano a pagamento la cui data di scadenza è già trascorsa.`,
                            action: 'Verificare i rinnovi in Registro Pagamenti / Gestione Abbonamenti dell\'Hub.'
                        });
                    }
                    if (expiringSoon > 0) {
                        improvements.push({
                            id: 'hub_expiring_soon_subs',
                            priority: 'alta',
                            project: 'hub_admin',
                            title: `${expiringSoon} abbonamenti in scadenza nei prossimi 7 giorni`,
                            details: `Ci sono ${expiringSoon} utenti con abbonamento attivo in scadenza entro una settimana.`,
                            action: 'Controllare la sezione Abbonamenti dell\'Hub o preparare un promemoria di rinnovo.'
                        });
                    }
                    if (pendingUsers > 0) {
                        improvements.push({
                            id: 'hub_pending_users',
                            priority: 'alta',
                            project: 'hub_admin',
                            title: `${pendingUsers} richieste account in attesa di approvazione`,
                            details: `Nella collezione hub_users risultano ${pendingUsers} utenti con stato pending.`,
                            action: 'Controllare la Dashboard principale dell\'Hub per approvare o gestire le richieste in sospeso.'
                        });
                    }
                    if (isMonetActiveFlag && freeUsersCount >= 10 && paidUsersCount === 0) {
                        improvements.push({
                            id: 'hub_conversion_opportunity',
                            priority: 'media',
                            project: 'hub_vetrina',
                            title: `${freeUsersCount} utenti gratuiti registrati e 0 abbonati attivi`,
                            details: 'La monetizzazione è attiva e hai già utenti registrati su piano gratuito, ma nessuna conversione attiva.',
                            action: 'Valuta una promozione lancio o una newsletter mirata agli iscritti con consenso GDPR spiegando i vantaggi dell\'abbonamento.'
                        });
                    }
                } catch (e) {}

                // C4. Classi Hub & Attrito Onboarding Docenti
                try {
                    const classesSnap = await db.collection('hub_classes').get();
                    let emptyClasses = 0;
                    const activeTeacherKeys = new Set();

                    classesSnap.forEach(doc => {
                        const c = doc.data() || {};
                        const students = Array.isArray(c.students) ? c.students : (Array.isArray(c.roster) ? c.roster : []);
                        if (students.length === 0) emptyClasses++;
                        if (c.teacherId) activeTeacherKeys.add(String(c.teacherId));
                        if (c.teacherEmail) activeTeacherKeys.add(String(c.teacherEmail).toLowerCase().trim());
                    });

                    metrics.totalClasses = classesSnap.size;
                    metrics.emptyClasses = emptyClasses;

                    if (emptyClasses > 0) {
                        improvements.push({
                            id: 'hub_empty_classes',
                            priority: 'bassa',
                            project: 'hub_admin',
                            title: `${emptyClasses} classi registrate senza studenti nel roster`,
                            details: `Esistono ${emptyClasses} documenti in hub_classes con roster vuoto (normale per classi appena create o di test).`,
                            action: 'Se sono classi di test vecchie, puoi ripulirle prima del lancio ufficiale.'
                        });
                    }

                    if (totalTeachers >= 3) {
                        let teachersWithClass = 0;
                        teacherIds.forEach(id => { if (activeTeacherKeys.has(id)) teachersWithClass++; });
                        if (teachersWithClass === 0) {
                            teacherEmails.forEach(em => { if (activeTeacherKeys.has(em)) teachersWithClass++; });
                        }
                        const teachersWithoutClass = Math.max(0, totalTeachers - teachersWithClass);
                        metrics.teachersWithClass = teachersWithClass;
                        if (teachersWithoutClass >= 2 && (teachersWithoutClass / totalTeachers) >= 0.5) {
                            improvements.push({
                                id: 'hub_teacher_onboarding_friction',
                                priority: 'media',
                                project: 'hub_vetrina',
                                title: `Onboarding docenti: ${teachersWithoutClass} docenti su ${totalTeachers} non hanno ancora creato una classe`,
                                details: 'Oltre metà dei docenti registrati non ha ancora creato una classe in hub_classes: potrebbe esserci un piccolo attrito nei primi passi dopo la registrazione.',
                                action: 'Valuta una mini-guida "Primi 3 minuti" nella pagina Profilo o un\'email di benvenuto con istruzioni passo passo.'
                            });
                        }
                    }
                } catch (e) {}

                // C5. Pagamenti Stripe (hub_transactions)
                try {
                    const txSnap = await db.collection('hub_transactions').limit(100).get();
                    let failedTx = 0;
                    txSnap.forEach(doc => {
                        const tx = doc.data() || {};
                        const st = (tx.status || '').toLowerCase();
                        if (st === 'failed' || st === 'error' || st === 'disputed' || st === 'requires_payment_method') {
                            failedTx++;
                        }
                    });
                    metrics.failedTx = failedTx;
                    if (failedTx > 0) {
                        findings.push({
                            id: 'hub_failed_payments',
                            severity: 'warning',
                            project: 'hub_admin',
                            title: `Registro Pagamenti: ${failedTx} transazioni Stripe fallite o in anomalia`,
                            details: `In hub_transactions risultano ${failedTx} transazioni non andate a buon fine.`,
                            action: 'Verificare i dettagli nella sezione "Registro Pagamenti" dell\'Hub e nella dashboard Stripe.'
                        });
                    }
                } catch (e) {}

                // C6. Promemoria Operativi: Posta, Esperienze e Modifiche Didattiche Cloud
                try {
                    const espSnap = await db.collection('hub_esperienze').limit(100).get();
                    let pendingEsp = 0;
                    espSnap.forEach(doc => {
                        const d = doc.data() || {};
                        if (d.approvata !== true) pendingEsp++;
                    });
                    metrics.pendingEsp = pendingEsp;
                    if (pendingEsp > 0) {
                        improvements.push({
                            id: 'hub_pending_esperienze',
                            priority: 'media',
                            project: 'hub_vetrina',
                            title: `${pendingEsp} nuove esperienze/recensioni in attesa di approvazione`,
                            details: `In hub_esperienze ci sono ${pendingEsp} feedback inviati dai docenti non ancora pubblicati in vetrina.`,
                            action: 'Aprire la sezione "Esperienze Hub" per leggere e approvare le recensioni ricevute.'
                        });
                    }
                } catch (e) {}

                try {
                    const postaSnap = await db.collection('hub_posta').limit(100).get();
                    let unreadPosta = 0;
                    postaSnap.forEach(doc => {
                        const d = doc.data() || {};
                        if (d.letta !== true && d.read !== true) unreadPosta++;
                    });
                    metrics.unreadPosta = unreadPosta;
                    if (unreadPosta > 0) {
                        improvements.push({
                            id: 'hub_unread_posta',
                            priority: 'media',
                            project: 'hub_admin',
                            title: `${unreadPosta} messaggi in Casella Postale da leggere`,
                            details: `In hub_posta risultano ${unreadPosta} messaggi ricevuti non ancora contrassegnati come letti.`,
                            action: 'Controllare la sezione "Posta" dell\'Hub per rispondere agli utenti.'
                        });
                    }
                } catch (e) {}

                try {
                    const didSnap = await db.collection('hub_didactic_overrides').limit(50).get();
                    metrics.didacticOverrides = didSnap.size;
                    if (!didSnap.empty) {
                        improvements.push({
                            id: 'hub_didactic_overrides_pending',
                            priority: 'bassa',
                            project: 'hub_admin',
                            title: `${didSnap.size} modifiche didattiche nel cloud da consolidare`,
                            details: 'Sono presenti personalizzazioni didattiche in hub_didactic_overrides che puoi consolidare periodicamente nel codice sorgente.',
                            action: 'Controllare il banner "Modifiche Didattiche nel Cloud" nella Dashboard principale quando decidi di consolidarle.'
                        });
                    }
                } catch (e) {}
            }

            // D. Analisi intelligente degli Errori Live (per progetto, dispositivo/browser e ruolo)
            const realOpenErrors = openErrors.filter(e => e.category !== 'test_sensore' && !(e.message || '').includes('[TEST]'));
            const errorsByProject = {};
            const errorsByDeviceBrowser = {};
            const errorsByRole = {};
            let totalRealOccurrences = 0;

            realOpenErrors.forEach(err => {
                const occ = err.count || 1;
                totalRealOccurrences += occ;
                errorsByProject[err.project] = (errorsByProject[err.project] || 0) + occ;

                const devKey = `${err.device || 'Desktop'} / ${err.browser || 'Altro'}`;
                errorsByDeviceBrowser[devKey] = (errorsByDeviceBrowser[devKey] || 0) + occ;

                const roleKey = err.role || 'ospite';
                errorsByRole[roleKey] = (errorsByRole[roleKey] || 0) + occ;
            });

            Object.keys(errorsByProject).forEach(proj => {
                const count = errorsByProject[proj];
                if (count >= 3) {
                    const meta = this.getSiteMeta(proj);
                    improvements.push({
                        id: `recurring_err_${proj}`,
                        priority: 'alta',
                        project: proj,
                        title: `Picco di errori ricorrenti su ${meta.name} (${count} occorrenze)`,
                        details: `Il sito ${meta.name} ha accumulato ${count} segnalazioni aperte in telemetria. Conviene analizzare e risolvere prima gli errori di questo progetto.`,
                        action: `Aprire la tab "Errori Live", filtrare per ${meta.name} e copiare i prompt per Antigravity.`
                    });
                }
            });

            if (totalRealOccurrences >= 2) {
                // Analisi concentrazione dispositivo/browser
                let topDev = null;
                let topDevCount = 0;
                Object.keys(errorsByDeviceBrowser).forEach(k => {
                    if (errorsByDeviceBrowser[k] > topDevCount) {
                        topDev = k;
                        topDevCount = errorsByDeviceBrowser[k];
                    }
                });
                if (topDev && topDevCount >= 2 && (topDevCount / totalRealOccurrences) >= 0.6) {
                    const pct = Math.round((topDevCount / totalRealOccurrences) * 100);
                    improvements.push({
                        id: 'err_pattern_device',
                        priority: 'alta',
                        project: 'hub_admin',
                        title: `Il ${pct}% degli errori arriva da ${topDev}`,
                        details: `${topDevCount} segnalazioni su ${totalRealOccurrences} provengono dallo stesso ambiente (${topDev}). Questo indica probabilmente un problema specifico di compatibilità browser o layout mobile/tablet.`,
                        action: `Verificare i giochi coinvolti proprio su ${topDev} e copiare i prompt dalla tab "Errori Live".`
                    });
                }

                // Analisi concentrazione ruolo utente
                let topRole = null;
                let topRoleCount = 0;
                Object.keys(errorsByRole).forEach(k => {
                    if (errorsByRole[k] > topRoleCount) {
                        topRole = k;
                        topRoleCount = errorsByRole[k];
                    }
                });
                if (topRole && topRole !== 'admin' && topRoleCount >= 2 && (topRoleCount / totalRealOccurrences) >= 0.6) {
                    const pct = Math.round((topRoleCount / totalRealOccurrences) * 100);
                    improvements.push({
                        id: 'err_pattern_role',
                        priority: 'alta',
                        project: 'hub_admin',
                        title: `Gli errori colpiscono soprattutto il ruolo "${topRole}" (${pct}%)`,
                        details: `${topRoleCount} segnalazioni su ${totalRealOccurrences} riguardano utenti con ruolo ${topRole}.`,
                        action: topRole === 'studente'
                            ? 'Controllare il flusso di accesso con codice classe, salvataggio dati e regole Firestore dedicate agli studenti.'
                            : `Controllare i flussi e i permessi dedicati al ruolo "${topRole}" copiando i relativi prompt dalla tab "Errori Live".`
                    });
                }
            }

            const sitesOk = sitesStatus.filter(s => s.ok).length;
            const criticalFindings = findings.filter(f => f.severity === 'error').length;
            const warningFindings = findings.filter(f => f.severity === 'warning').length;

            // Calcolo indice salute (0-100) trasparente con motivazioni esplicite
            let healthScore = 100;
            const scoreReasons = [];

            const offlineSites = 10 - sitesOk;
            if (offlineSites > 0) {
                const pen = offlineSites * 12;
                healthScore -= pen;
                scoreReasons.push(`−${pen} pt per ${offlineSites} ${offlineSites === 1 ? 'sito offline' : 'siti offline'}`);
            }
            if (criticalFindings > 0) {
                const pen = criticalFindings * 15;
                healthScore -= pen;
                scoreReasons.push(`−${pen} pt per ${criticalFindings} ${criticalFindings === 1 ? 'anomalia critica' : 'anomalie critiche'}`);
            }
            if (realOpenErrors.length > 0) {
                const pen = Math.min(realOpenErrors.length, 5) * 6;
                healthScore -= pen;
                scoreReasons.push(`−${pen} pt per ${realOpenErrors.length} ${realOpenErrors.length === 1 ? 'errore live aperto' : 'errori live aperti'}`);
            }
            if (warningFindings > 0) {
                const pen = Math.min(warningFindings, 5) * 4;
                healthScore -= pen;
                scoreReasons.push(`−${pen} pt per ${warningFindings} ${warningFindings === 1 ? 'avviso aperto' : 'avvisi aperti'}`);
            }
            healthScore = Math.max(0, Math.min(100, healthScore));
            const scoreBreakdown = scoreReasons.length > 0 ? scoreReasons.join(' • ') : 'Nessuna penalità: ecosistema al 100%';

            // Semaforo coerente: Verde solo a 0 errori e 0 avvisi; Giallo se ci sono avvisi; Rosso se errori o siti offline
            let trafficLight = 'green';
            let trafficLabel = 'Tutto operativo';
            if (offlineSites > 0 || criticalFindings > 0 || realOpenErrors.length > 0) {
                trafficLight = 'red';
                trafficLabel = 'Problemi da risolvere';
            } else if (warningFindings > 0) {
                trafficLight = 'yellow';
                trafficLabel = `${warningFindings} ${warningFindings === 1 ? 'avviso da controllare' : 'avvisi da controllare'}`;
            }

            // Ordina i suggerimenti per priorità (alta -> media -> bassa)
            const prioWeight = { alta: 0, media: 1, bassa: 2 };
            improvements.sort((a, b) => (prioWeight[a.priority] ?? 9) - (prioWeight[b.priority] ?? 9));

            // E. Pagella / Valutazione dell'Ecosistema su 4 Aree + Punti di Forza / Debolezza
            const latencies = sitesStatus.filter(s => s.ok && s.id !== 'hub_admin').map(s => s.latency || 0);
            const avgLatency = latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;

            const toGrade = (score) => {
                if (score >= 90) return { gradeLabel: 'Ottimo', colorKey: 'green' };
                if (score >= 75) return { gradeLabel: 'Buono', colorKey: 'green' };
                if (score >= 55) return { gradeLabel: 'Migliorabile', colorKey: 'yellow' };
                return { gradeLabel: 'Attenzione', colorKey: 'red' };
            };

            // Area 1: Stabilità Tecnica
            let techScore = 100 - (offlineSites * 20) - (Math.min(realOpenErrors.length, 5) * 12) - (logsRes.rulesReady ? 0 : 10) - (avgLatency > 1800 ? 10 : 0);
            techScore = Math.max(0, Math.min(100, techScore));
            let techSummary = `Tutti i ${sitesOk}/10 siti rispondono online (media ${avgLatency}ms) con ${realOpenErrors.length} errori live reali.`;
            if (offlineSites > 0) techSummary = `${offlineSites} sito/i non raggiungibile/i: verifica subito il deploy su GitHub Pages.`;
            else if (realOpenErrors.length > 0) techSummary = `Siti online, ma ci sono ${realOpenErrors.length} errori live aperti da esaminare nella tab Errori Live.`;
            else if (!logsRes.rulesReady) techSummary = `Siti tutti online (${avgLatency}ms medi), ma la regola Firestore hub_error_logs va pubblicata per attivare gli errori live.`;

            // Area 2: Prontezza Monetizzazione
            let monetScore = 100;
            let monetSummary = 'Monetizzazione attiva, listini completi e nessuna anomalia sui pagamenti Stripe.';
            if (!metrics.isMonetActive) {
                monetScore = metrics.monetPricesOk ? 85 : 65;
                monetSummary = metrics.monetPricesOk
                    ? 'In preparazione (modalità gratuita attiva): listini configurati e pronti per l\'apertura quando decidi tu.'
                    : 'Monetizzazione disattivata e listini ancora da completare prima del lancio.';
            } else {
                if (!metrics.monetPricesOk) monetScore -= 35;
                if (metrics.failedTx > 0) monetScore -= Math.min(metrics.failedTx * 15, 30);
                if (metrics.expiredPaid > 0) monetScore -= Math.min(metrics.expiredPaid * 10, 20);
                monetScore = Math.max(0, Math.min(100, monetScore));
                if (!metrics.monetPricesOk) monetSummary = 'Monetizzazione attiva ma mancano alcuni prezzi: completa la sezione Piani & Prezzi.';
                else if (metrics.failedTx > 0) monetSummary = `Rilevate ${metrics.failedTx} transazioni Stripe fallite da controllare in Registro Pagamenti.`;
                else if (metrics.expiringSoon > 0) monetSummary = `Sistema pagamenti regolare; ${metrics.expiringSoon} abbonamento/i in scadenza entro 7 giorni.`;
            }

            // Area 3: Adozione & Didattica
            let didScore = 100;
            if (metrics.oldCalendarDates > 0) didScore -= 15;
            if (metrics.emptyRosterTeams > 0) didScore -= 15;
            if (metrics.totalTeachers >= 3 && metrics.teachersWithClass < (metrics.totalTeachers / 2)) didScore -= 15;
            if (metrics.emptyClasses > 0 && metrics.totalClasses > 0 && metrics.emptyClasses === metrics.totalClasses) didScore -= 10;
            didScore = Math.max(0, Math.min(100, didScore));
            let didSummary = 'Classi, calendario e flussi didattici risultano ben allineati.';
            if (metrics.oldCalendarDates > 0) didSummary = 'Il calendario FantaLetteratura su Firestore ha ancora vecchie date 2026 da rigenerare dal pannello Admin.';
            else if (metrics.emptyRosterTeams > 0) didSummary = `${metrics.emptyRosterTeams} squadre FantaLetteratura non hanno ancora autori schierati (normale prima dell\'inizio o da verificare).`;
            else if (metrics.totalTeachers >= 3 && metrics.teachersWithClass < (metrics.totalTeachers / 2)) didSummary = `Solo ${metrics.teachersWithClass} docenti su ${metrics.totalTeachers} hanno già creato una classe: margine di miglioramento sull\'onboarding.`;

            // Area 4: Cura Utenti & Contenuti
            let careScore = 100 - (metrics.missingRole > 0 ? 15 : 0) - (metrics.pendingUsers > 0 ? 15 : 0) - (metrics.unreadPosta > 0 ? 10 : 0) - (metrics.pendingEsp > 0 ? 10 : 0);
            careScore = Math.max(0, Math.min(100, careScore));
            const carePendingItems = [];
            if (metrics.pendingUsers > 0) carePendingItems.push(`${metrics.pendingUsers} account in attesa`);
            if (metrics.unreadPosta > 0) carePendingItems.push(`${metrics.unreadPosta} messaggi in Posta`);
            if (metrics.pendingEsp > 0) carePendingItems.push(`${metrics.pendingEsp} esperienze da approvare`);
            if (metrics.missingRole > 0) carePendingItems.push(`${metrics.missingRole} profili senza ruolo`);
            const careSummary = carePendingItems.length > 0
                ? `In sospeso: ${carePendingItems.join(', ')}.`
                : 'Nessun messaggio, profilo incompleto o recensione lasciata indietro.';

            const evaluations = [
                { id: 'eval_tech', title: 'Stabilità Tecnica', icon: 'fa-server', score: techScore, ...toGrade(techScore), summary: techSummary },
                { id: 'eval_monet', title: 'Prontezza Monetizzazione', icon: 'fa-euro-sign', score: monetScore, ...toGrade(monetScore), summary: monetSummary },
                { id: 'eval_didactic', title: 'Adozione & Didattica', icon: 'fa-graduation-cap', score: didScore, ...toGrade(didScore), summary: didSummary },
                { id: 'eval_care', title: 'Cura Utenti & Dati', icon: 'fa-users-gear', score: careScore, ...toGrade(careScore), summary: careSummary }
            ];

            // Sintesi automatica: Punti di forza vs Aree da curare
            const strengths = [];
            const weaknesses = [];

            if (sitesOk === CANONICAL_SITES.length) strengths.push(`Tutti i 10 siti dell'ecosistema sono online (latenza media ${avgLatency}ms).`);
            if (realOpenErrors.length === 0 && logsRes.rulesReady) strengths.push('Nessun errore live aperto registrato dai giochi.');
            if (metrics.failedTx === 0) strengths.push('Nessuna transazione Stripe fallita nel registro pagamenti.');
            if (metrics.missingRole === 0 && metrics.pendingUsers === 0) strengths.push('Profili utente e richieste account in ordine.');
            if (metrics.oldCalendarDates === 0) strengths.push('Calendario FantaLetteratura allineato senza vecchie date 2026.');
            if (strengths.length === 0) strengths.push('Struttura centralizzata attiva su tutti i 10 repository canonici.');

            findings.slice(0, 4).forEach(f => weaknesses.push(f.title));
            improvements.filter(i => i.priority === 'alta').slice(0, 3).forEach(i => {
                if (!weaknesses.includes(i.title)) weaknesses.push(i.title);
            });
            if (weaknesses.length === 0) weaknesses.push('Nessuna criticità aperta in questo momento.');

            const report = {
                timestamp,
                sites: sitesStatus,
                logs: logsRes.logs,
                rulesReady: logsRes.rulesReady,
                logsError: logsRes.error,
                findings,
                improvements,
                evaluations,
                strengths,
                weaknesses,
                summary: {
                    healthScore,
                    scoreBreakdown,
                    trafficLight,
                    trafficLabel,
                    sitesOk,
                    sitesTotal: CANONICAL_SITES.length,
                    openErrors: openErrors.length,
                    totalErrors: logsRes.logs.length,
                    anomaliesCount: findings.length,
                    improvementsCount: improvements.length
                }
            };

            try {
                localStorage.setItem('hub_salute_last_report', JSON.stringify({
                    timestamp: report.timestamp,
                    summary: report.summary,
                    sites: report.sites,
                    findings: report.findings,
                    improvements: report.improvements
                }));
            } catch (e) {}

            return report;
        },

        // -----------------------------------------------------------------
        // 4. GENERATORE PROMPT STRUTTURATI PER ANTIGRAVITY
        // -----------------------------------------------------------------
        buildAntigravityPromptForError(err) {
            const meta = this.getSiteMeta(err.project);
            const location = err.sourceFile ? `${err.sourceFile}${err.line ? ` (riga ${err.line}${err.col ? `, col ${err.col}` : ''})` : ''}` : (err.page || 'non specificata');
            return [
                `Ho rilevato un errore reale dalla pagina Salute dell'Hub Admin. Analizzalo prima e proponimi il fix mirato rispettando scrupolosamente le nostre Regole Operative (Art. 1, 2, 7 solo su branch preview, Art. 11 un blocco atomico alla volta).`,
                ``,
                `- Progetto / Repo: ${meta.name} (${err.repo || meta.repo})`,
                `- Ambiente: ${err.env || 'live'}`,
                `- Categoria: ${err.category || 'runtime_js'}`,
                `- Pagina / File: ${location}`,
                `- Messaggio errore: ${err.message}`,
                `- Contesto utente: ruolo=${err.role || 'ospite'}, dispositivo=${err.device || 'Desktop'}, browser=${err.browser || 'Altro'}, viewport=${err.viewport || 'n/d'}`,
                `- Occorrenze registrate: ${err.count || 1} (ultimo rilevamento: ${err.lastSeen || 'n/d'})`,
                err.stack ? `- Stack trace:\n${err.stack}` : '',
                ``,
                `Non modificare nulla fuori perimetro e non toccare componenti congelati senza mia approvazione.`
            ].filter(Boolean).join('\n');
        },

        buildAntigravityPromptForFinding(item) {
            const meta = this.getSiteMeta(item.project);
            return [
                `Dalla pagina Salute dell'Hub Admin è emersa questa segnalazione sull'ecosistema. Verifica il problema in sola lettura e dimmi come intervenire in modo mirato nel rispetto delle nostre Regole Operative (Art. 1, 2, 6, 7 solo su preview, Art. 11):`,
                ``,
                `- Progetto / Repo: ${meta.name} (${meta.repo})`,
                `- Segnalazione: ${item.title}`,
                `- Dettaglio rilevato: ${item.details}`,
                `- Direzione suggerita: ${item.action}`,
                ``,
                `Prima dammi la diagnosi e attendi il mio OK prima di modificare qualsiasi file.`
            ].join('\n');
        },

        buildMasterAntigravityPrompt(report) {
            if (!report) return '';
            const openLogs = (report.logs || []).filter(l => l.status !== 'resolved').slice(0, 8);
            const findings = (report.findings || []).slice(0, 8);
            const improvements = (report.improvements || []).slice(0, 6);

            const lines = [
                `Ecco il report dalla pagina Salute dell'Hub Admin (${report.timestamp ? report.timestamp.label : ''}).`,
                `Indice Salute: ${report.summary.healthScore}/100 | Siti online: ${report.summary.sitesOk}/${report.summary.sitesTotal} | Errori aperti: ${report.summary.openErrors} | Anomalie: ${report.summary.anomaliesCount}.`,
                ``,
                `Modalità READ-ONLY iniziale: analizza questi punti, indicami le priorità reali e proponi i blocchi atomici (Art. 11) prima di modificare qualsiasi file.`
            ];

            if (Array.isArray(report.evaluations) && report.evaluations.length > 0) {
                lines.push('', '=== VALUTAZIONE PER AREA (PAGELLA) ===');
                report.evaluations.forEach(ev => {
                    lines.push(`- ${ev.title}: ${ev.score}/100 (${ev.gradeLabel}) — ${ev.summary}`);
                });
            }

            if (openLogs.length > 0) {
                lines.push('', '=== ERRORI LIVE APERTI ===');
                openLogs.forEach((e, idx) => {
                    const meta = this.getSiteMeta(e.project);
                    lines.push(`${idx + 1}. [${meta.repo}] (${e.category}, ${e.count}x, ${e.role}/${e.device}/${e.browser}) ${e.message} @ ${e.sourceFile || e.page}:${e.line || 0}`);
                });
            }

            if (findings.length > 0) {
                lines.push('', '=== ANOMALIE & CONTROLLI DATI ===');
                findings.forEach((f, idx) => {
                    const meta = this.getSiteMeta(f.project);
                    lines.push(`${idx + 1}. [${meta.repo}] (${f.severity.toUpperCase()}) ${f.title} — ${f.details}`);
                });
            }

            if (improvements.length > 0) {
                lines.push('', '=== MIGLIORAMENTI SUGGERITI ===');
                improvements.forEach((imp, idx) => {
                    const meta = this.getSiteMeta(imp.project);
                    lines.push(`${idx + 1}. [${meta.repo}] (${imp.priority}) ${imp.title} — ${imp.details}`);
                });
            }

            return lines.join('\n');
        }
    };

    window.SaluteService = SaluteService;
})();
