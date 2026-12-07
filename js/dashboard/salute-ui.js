// js/dashboard/salute-ui.js
// Interfaccia utente della pagina dedicata "Salute" nell'Hub Admin Prof. Memmo.
// Puramente additiva, stile coerente con l'Hub, WCAG AA ad alto contrasto.

(function () {
    'use strict';

    const SaluteUI = {
        isScanning: false,
        currentReport: null,
        activeTab: 'errors', // 'errors' | 'anomalies' | 'improvements'
        filterProject: 'all',
        filterStatus: 'open', // 'open' | 'resolved' | 'all'
        _hasInitialized: false,

        async init() {
            const root = document.getElementById('salute-dashboard-root');
            if (!root) return;

            if (!this._hasInitialized) {
                this._hasInitialized = true;
                this.renderShell();
                await this.runScan();
            } else {
                this.renderContent();
            }
        },

        escapeHtml(str) {
            return String(str == null ? '' : str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        },

        formatDateTime(iso) {
            if (!iso) return 'n/d';
            try {
                const d = new Date(iso);
                return `${d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
            } catch (e) {
                return iso;
            }
        },

        showToast(message) {
            let toast = document.getElementById('salute-copy-toast');
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'salute-copy-toast';
                toast.style.cssText = 'position:fixed; bottom:84px; right:24px; background:#0f172a; color:#f8fafc; padding:12px 18px; border-radius:10px; font-size:0.86rem; font-weight:600; box-shadow:0 10px 25px rgba(15,23,42,0.28); z-index:10050; display:none; align-items:center; gap:8px; border:1px solid #334155;';
                document.body.appendChild(toast);
            }
            toast.innerHTML = `<i class="fa-solid fa-check-circle" style="color:#10b981;"></i> <span>${this.escapeHtml(message)}</span>`;
            toast.style.display = 'flex';
            clearTimeout(this._toastTimer);
            this._toastTimer = setTimeout(() => {
                toast.style.display = 'none';
            }, 3000);
        },

        async copyTextToClipboard(text, toastMsg) {
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(text);
                } else {
                    const ta = document.createElement('textarea');
                    ta.value = text;
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    document.body.removeChild(ta);
                }
                this.showToast(toastMsg || 'Prompt copiato! Incollalo in Antigravity.');
            } catch (e) {
                alert('Copia manuale del prompt:\n\n' + text);
            }
        },

        renderShell() {
            const root = document.getElementById('salute-dashboard-root');
            if (!root) return;

            root.innerHTML = `
                <div id="salute-header-card" class="glass-panel" style="margin-bottom:20px; border-left:4px solid #64748b;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:14px;">
                        <div>
                            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:6px;">
                                <h2 style="margin:0; color:var(--text-main); font-size:1.35rem; display:flex; align-items:center; gap:10px;">
                                    <i id="salute-header-icon" class="fa-solid fa-heart-pulse" style="color:#10b981;"></i> Salute
                                </h2>
                                <span id="salute-traffic-badge" style="background:#f1f5f9; color:#334155; padding:4px 11px; border-radius:999px; font-size:0.78rem; font-weight:800;">
                                    Controllo in corso...
                                </span>
                            </div>
                            <p style="margin:0; color:var(--text-muted); font-size:0.88rem; max-width:740px; line-height:1.45;">
                                Monitoraggio centralizzato dei 10 siti dell'Ecosistema Prof. Memmo: errori live raccolti dai giochi, anomalie sui dati Firestore, consigli automatici nel tempo e prompt pronti da copiare in Antigravity.
                            </p>
                            <div id="salute-last-scan-meta" style="margin-top:8px; font-size:0.78rem; color:#475569; font-weight:600;">
                                Inizializzazione controllo in corso...
                            </div>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                            <button id="btn-salute-run-scan" type="button" onclick="SaluteUI.runScan()" class="btn" style="background:#0f766e; color:#ffffff; border:none; padding:10px 18px; border-radius:8px; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:8px; min-height:44px;">
                                <i class="fa-solid fa-rotate"></i> Aggiorna Salute
                            </button>
                            <button id="btn-salute-test-sensor" type="button" onclick="SaluteUI.sendTestError()" class="btn" style="background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1; padding:10px 16px; border-radius:8px; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:8px; min-height:44px;" title="Invia un evento di prova su Firestore per verificare che il sensore funzioni">
                                <i class="fa-solid fa-flask" style="color:#6366f1;"></i> Testa Sensore
                            </button>
                            <button id="btn-salute-copy-master" type="button" onclick="SaluteUI.copyMasterPrompt()" class="btn" style="background:#1e293b; color:#ffffff; border:none; padding:10px 18px; border-radius:8px; font-weight:700; cursor:pointer; display:flex; align-items:center; gap:8px; min-height:44px;">
                                <i class="fa-solid fa-wand-magic-sparkles" style="color:#fbbf24;"></i> Copia Report per Antigravity
                            </button>
                        </div>
                    </div>
                </div>

                <!-- KPI ROW -->
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:14px; margin-bottom:20px;">
                    <div id="salute-kpi-score-card" class="glass-panel" style="padding:16px; border-top:3px solid #64748b;">
                        <div style="font-size:0.76rem; font-weight:700; text-transform:uppercase; color:#475569; letter-spacing:0.4px;">Indice Salute</div>
                        <div id="salute-kpi-score" style="font-size:1.85rem; font-weight:800; color:#0f172a; margin-top:4px;">—</div>
                        <div id="salute-kpi-score-sub" style="font-size:0.78rem; color:#475569; margin-top:2px;">Valutazione globale</div>
                    </div>
                    <div class="glass-panel" style="padding:16px; border-top:3px solid #dc2626;">
                        <div style="font-size:0.76rem; font-weight:700; text-transform:uppercase; color:#475569; letter-spacing:0.4px;">Errori Live Aperti</div>
                        <div id="salute-kpi-errors" style="font-size:1.85rem; font-weight:800; color:#b91c1c; margin-top:4px;">—</div>
                        <div style="font-size:0.78rem; color:#475569; margin-top:2px;">Raccolti da hub_error_logs</div>
                    </div>
                    <div class="glass-panel" style="padding:16px; border-top:3px solid #d97706;">
                        <div style="font-size:0.76rem; font-weight:700; text-transform:uppercase; color:#475569; letter-spacing:0.4px;">Anomalie &amp; Avvisi</div>
                        <div id="salute-kpi-anomalies" style="font-size:1.85rem; font-weight:800; color:#b45309; margin-top:4px;">—</div>
                        <div style="font-size:0.78rem; color:#475569; margin-top:2px;">Controlli dati e servizi</div>
                    </div>
                    <div class="glass-panel" style="padding:16px; border-top:3px solid #2563eb;">
                        <div style="font-size:0.76rem; font-weight:700; text-transform:uppercase; color:#475569; letter-spacing:0.4px;">Siti Online</div>
                        <div id="salute-kpi-sites" style="font-size:1.85rem; font-weight:800; color:#1d4ed8; margin-top:4px;">—</div>
                        <div style="font-size:0.78rem; color:#475569; margin-top:2px;">10 repository canonici</div>
                    </div>
                </div>

                <!-- TABS INTERNI -->
                <div class="glass-panel" style="padding:18px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; border-bottom:1px solid #e2e8f0; padding-bottom:14px; margin-bottom:16px;">
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" id="salute-tab-errors" onclick="SaluteUI.switchTab('errors')" class="btn" style="min-height:44px; padding:8px 16px; border-radius:8px; font-weight:700; cursor:pointer; border:1px solid #cbd5e1;">
                                <i class="fa-solid fa-bug"></i> Errori Live <span id="salute-badge-errors" style="margin-left:6px; background:#fee2e2; color:#991b1b; padding:2px 7px; border-radius:999px; font-size:0.74rem;">0</span>
                            </button>
                            <button type="button" id="salute-tab-anomalies" onclick="SaluteUI.switchTab('anomalies')" class="btn" style="min-height:44px; padding:8px 16px; border-radius:8px; font-weight:700; cursor:pointer; border:1px solid #cbd5e1;">
                                <i class="fa-solid fa-stethoscope"></i> Anomalie &amp; Siti <span id="salute-badge-anomalies" style="margin-left:6px; background:#fef3c7; color:#92400e; padding:2px 7px; border-radius:999px; font-size:0.74rem;">0</span>
                            </button>
                            <button type="button" id="salute-tab-improvements" onclick="SaluteUI.switchTab('improvements')" class="btn" style="min-height:44px; padding:8px 16px; border-radius:8px; font-weight:700; cursor:pointer; border:1px solid #cbd5e1;">
                                <i class="fa-solid fa-lightbulb"></i> Valutazioni &amp; Suggerimenti <span id="salute-badge-improvements" style="margin-left:6px; background:#e0e7ff; color:#3730a3; padding:2px 7px; border-radius:999px; font-size:0.74rem;">0</span>
                            </button>
                        </div>

                        <div id="salute-filters-wrap" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                            <select id="salute-filter-project" onchange="SaluteUI.onFilterChange()" aria-label="Filtra per progetto" style="min-height:44px; padding:6px 12px; border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; color:#0f172a; font-size:0.84rem; font-weight:600;">
                                <option value="all">Tutti i 10 progetti</option>
                                ${(window.SaluteService ? window.SaluteService.CANONICAL_SITES : []).map(s => `<option value="${s.id}">${this.escapeHtml(s.name)}</option>`).join('')}
                            </select>
                            <select id="salute-filter-status" onchange="SaluteUI.onFilterChange()" aria-label="Filtra per stato" style="min-height:44px; padding:6px 12px; border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; color:#0f172a; font-size:0.84rem; font-weight:600;">
                                <option value="open">Solo Aperti</option>
                                <option value="resolved">Solo Risolti</option>
                                <option value="all">Tutti gli stati</option>
                            </select>
                        </div>
                    </div>

                    <div id="salute-tab-content">
                        <div style="text-align:center; padding:36px 16px; color:#475569;">
                            <i class="fa-solid fa-spinner fa-spin" style="font-size:1.8rem; color:#0f766e; margin-bottom:10px; display:block;"></i>
                            Scansione Salute dell'ecosistema in corso...
                        </div>
                    </div>
                </div>
            `;
            this.updateTabStyles();
        },

        async runScan() {
            if (this.isScanning || !window.SaluteService) return;
            this.isScanning = true;

            const btn = document.getElementById('btn-salute-run-scan');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Scansione...';
            }

            try {
                this.currentReport = await window.SaluteService.runFullHealthScan();
                this.updateKpis();
                this.renderContent();
            } catch (e) {
                console.error('Errore scansione Salute:', e);
                const container = document.getElementById('salute-tab-content');
                if (container) {
                    container.innerHTML = `<div style="padding:18px; background:#fef2f2; border:1px solid #fecaca; border-radius:10px; color:#991b1b; font-weight:600;">Errore durante la scansione: ${this.escapeHtml(e.message)}</div>`;
                }
            } finally {
                this.isScanning = false;
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-rotate"></i> Aggiorna Salute';
                }
            }
        },

        updateKpis() {
            const r = this.currentReport;
            if (!r) return;

            const metaEl = document.getElementById('salute-last-scan-meta');
            if (metaEl) metaEl.textContent = `Ultimo controllo: ${r.timestamp.label}`;

            const scoreEl = document.getElementById('salute-kpi-score');
            const scoreSubEl = document.getElementById('salute-kpi-score-sub');
            const scoreCardEl = document.getElementById('salute-kpi-score-card');
            const headerCardEl = document.getElementById('salute-header-card');
            const headerIconEl = document.getElementById('salute-header-icon');
            const trafficBadgeEl = document.getElementById('salute-traffic-badge');

            const light = r.summary.trafficLight || 'green';
            const lightPalette = {
                green: { accent: '#10b981', text: '#047857', badgeBg: '#dcfce7', badgeColor: '#166534', icon: 'fa-circle-check' },
                yellow: { accent: '#d97706', text: '#b45309', badgeBg: '#fef3c7', badgeColor: '#92400e', icon: 'fa-triangle-exclamation' },
                red: { accent: '#dc2626', text: '#b91c1c', badgeBg: '#fee2e2', badgeColor: '#991b1b', icon: 'fa-circle-xmark' }
            };
            const pal = lightPalette[light] || lightPalette.green;

            if (headerCardEl) headerCardEl.style.borderLeftColor = pal.accent;
            if (headerIconEl) headerIconEl.style.color = pal.accent;
            if (scoreCardEl) scoreCardEl.style.borderTopColor = pal.accent;
            if (trafficBadgeEl) {
                trafficBadgeEl.style.background = pal.badgeBg;
                trafficBadgeEl.style.color = pal.badgeColor;
                trafficBadgeEl.innerHTML = `<i class="fa-solid ${pal.icon}"></i> ${this.escapeHtml(r.summary.trafficLabel || 'Tutto operativo')}`;
            }

            if (scoreEl) {
                scoreEl.textContent = `${r.summary.healthScore}/100`;
                scoreEl.style.color = pal.text;
            }
            if (scoreSubEl) {
                scoreSubEl.textContent = r.summary.scoreBreakdown || 'Nessuna penalità: ecosistema al 100%';
            }

            const errEl = document.getElementById('salute-kpi-errors');
            if (errEl) errEl.textContent = String(r.summary.openErrors);

            const anomEl = document.getElementById('salute-kpi-anomalies');
            if (anomEl) anomEl.textContent = String(r.summary.anomaliesCount);

            const sitesEl = document.getElementById('salute-kpi-sites');
            if (sitesEl) sitesEl.textContent = `${r.summary.sitesOk}/${r.summary.sitesTotal}`;

            const bErr = document.getElementById('salute-badge-errors');
            if (bErr) bErr.textContent = String(r.summary.openErrors);

            const bAnom = document.getElementById('salute-badge-anomalies');
            if (bAnom) bAnom.textContent = String(r.summary.anomaliesCount);

            const bImp = document.getElementById('salute-badge-improvements');
            if (bImp) bImp.textContent = String(r.summary.improvementsCount);
        },

        switchTab(tab) {
            this.activeTab = tab;
            this.updateTabStyles();
            this.renderContent();
        },

        updateTabStyles() {
            const tabs = ['errors', 'anomalies', 'improvements'];
            tabs.forEach(t => {
                const el = document.getElementById(`salute-tab-${t}`);
                if (!el) return;
                if (t === this.activeTab) {
                    el.style.background = '#0f172a';
                    el.style.color = '#ffffff';
                    el.style.borderColor = '#0f172a';
                } else {
                    el.style.background = '#f8fafc';
                    el.style.color = '#1e293b';
                    el.style.borderColor = '#cbd5e1';
                }
            });

            const filtersWrap = document.getElementById('salute-filters-wrap');
            if (filtersWrap) {
                filtersWrap.style.display = this.activeTab === 'errors' ? 'flex' : 'none';
            }
        },

        onFilterChange() {
            const pSel = document.getElementById('salute-filter-project');
            const sSel = document.getElementById('salute-filter-status');
            this.filterProject = pSel ? pSel.value : 'all';
            this.filterStatus = sSel ? sSel.value : 'open';
            this.renderContent();
        },

        renderContent() {
            const container = document.getElementById('salute-tab-content');
            if (!container || !this.currentReport) return;

            if (this.activeTab === 'errors') {
                this.renderErrorsTab(container);
            } else if (this.activeTab === 'anomalies') {
                this.renderAnomaliesTab(container);
            } else {
                this.renderImprovementsTab(container);
            }
        },

        renderErrorsTab(container) {
            const r = this.currentReport;
            if (!r.rulesReady) {
                container.innerHTML = `
                    <div style="padding:18px; background:#fffbeb; border:1px solid #fcd34d; border-radius:10px; color:#78350f;">
                        <div style="font-weight:800; margin-bottom:6px;"><i class="fa-solid fa-shield-halved"></i> Collezione telemetria in attesa di attivazione regole Firestore</div>
                        <p style="margin:0; font-size:0.86rem; line-height:1.45;">
                            La collezione <code>hub_error_logs</code> ha restituito: <strong>${this.escapeHtml(r.logsError || 'Permesso negato')}</strong>.<br>
                            Le regole sicure sono già state aggiunte in <code>hub.firestore.rules</code>: appena vengono distribuite su Firebase, gli errori live appariranno automaticamente qui.
                        </p>
                    </div>
                `;
                return;
            }

            let logs = r.logs || [];
            if (this.filterProject !== 'all') {
                logs = logs.filter(l => l.project === this.filterProject);
            }
            if (this.filterStatus === 'open') {
                logs = logs.filter(l => l.status !== 'resolved');
            } else if (this.filterStatus === 'resolved') {
                logs = logs.filter(l => l.status === 'resolved');
            }

            if (logs.length === 0) {
                container.innerHTML = `
                    <div style="text-align:center; padding:34px 16px; color:#475569;">
                        <i class="fa-solid fa-circle-check" style="font-size:2.2rem; color:#10b981; margin-bottom:10px; display:block;"></i>
                        <div style="font-weight:700; font-size:0.98rem; color:#0f172a;">Nessun errore registrato con i filtri selezionati</div>
                        <p style="margin:6px 0 0 0; font-size:0.84rem;">Gli errori runtime e Firestore catturati dal sensore <code>shared/hub-salute.js</code> compariranno qui in tempo reale.</p>
                    </div>
                `;
                return;
            }

            const html = logs.map((err, idx) => {
                const meta = window.SaluteService.getSiteMeta(err.project);
                const isResolved = err.status === 'resolved';
                const explanation = window.SaluteService.explainErrorInPlainItalian(err);
                const sevStyles = {
                    high: { bg: '#fee2e2', color: '#991b1b', border: '#dc2626' },
                    medium: { bg: '#fef3c7', color: '#92400e', border: '#d97706' },
                    low: { bg: '#e0f2fe', color: '#075985', border: '#0284c7' },
                    test: { bg: '#ede9fe', color: '#5b21b6', border: '#7c3aed' }
                };
                const sevStyle = sevStyles[explanation.severity] || sevStyles.medium;
                const borderColor = isResolved ? '#10b981' : sevStyle.border;
                const cardBg = isResolved ? '#f8fafc' : '#ffffff';
                const statusBadge = isResolved
                    ? '<span style="background:#dcfce7; color:#166534; padding:3px 9px; border-radius:999px; font-size:0.74rem; font-weight:700;">RISOLTO</span>'
                    : '<span style="background:#fee2e2; color:#991b1b; padding:3px 9px; border-radius:999px; font-size:0.74rem; font-weight:700;">APERTO</span>';
                const sevBadge = `<span style="background:${sevStyle.bg}; color:${sevStyle.color}; padding:3px 9px; border-radius:999px; font-size:0.74rem; font-weight:800;">${this.escapeHtml(explanation.severityLabel)}</span>`;

                return `
                    <div style="border:1px solid #e2e8f0; border-left:4px solid ${borderColor}; background:${cardBg}; border-radius:10px; padding:14px 16px; margin-bottom:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:8px;">
                            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                <span style="background:#e0f2fe; color:#075985; padding:3px 9px; border-radius:6px; font-size:0.75rem; font-weight:800;">${this.escapeHtml(meta.name)}</span>
                                ${sevBadge}
                                <span style="background:#f1f5f9; color:#334155; padding:3px 8px; border-radius:6px; font-size:0.73rem; font-weight:700;">${this.escapeHtml(err.category)}</span>
                                <span style="background:#fef3c7; color:#92400e; padding:3px 8px; border-radius:6px; font-size:0.73rem; font-weight:700;">${err.count}x</span>
                                ${statusBadge}
                            </div>
                            <div style="font-size:0.76rem; color:#475569; font-weight:600;">
                                Ultimo: ${this.escapeHtml(this.formatDateTime(err.lastSeen))} &bull; ${this.escapeHtml(err.env)}
                            </div>
                        </div>

                        <div style="font-size:0.86rem; color:#0f172a; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:9px 12px; margin-bottom:8px; line-height:1.45;">
                            <strong style="color:#0f766e;"><i class="fa-solid fa-circle-info"></i> Cosa significa in pratica:</strong> ${this.escapeHtml(explanation.plainText)}
                        </div>

                        <div style="font-size:0.86rem; font-weight:700; color:#334155; word-break:break-word; margin-bottom:6px; font-family:monospace;">
                            ${this.escapeHtml(err.message)}
                        </div>

                        <div style="font-size:0.8rem; color:#475569; display:flex; gap:12px; flex-wrap:wrap; margin-bottom:10px;">
                            <span><i class="fa-solid fa-file-code"></i> <code>${this.escapeHtml(err.sourceFile || err.page || 'n/d')}${err.line ? ':' + err.line : ''}</code></span>
                            <span><i class="fa-solid fa-user-tag"></i> ${this.escapeHtml(err.role)}</span>
                            <span><i class="fa-solid fa-laptop"></i> ${this.escapeHtml(err.device)} / ${this.escapeHtml(err.browser)} (${this.escapeHtml(err.viewport || 'n/d')})</span>
                        </div>

                        ${err.stack ? `
                            <details style="margin-bottom:10px;">
                                <summary style="cursor:pointer; font-size:0.78rem; font-weight:700; color:#334155;">Mostra dettagli tecnici (stack trace)</summary>
                                <pre style="margin:6px 0 0 0; padding:10px; background:#0f172a; color:#e2e8f0; border-radius:8px; font-size:0.74rem; overflow-x:auto; white-space:pre-wrap;">${this.escapeHtml(err.stack)}</pre>
                            </details>
                        ` : ''}

                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" onclick="SaluteUI.copyErrorPrompt('${this.escapeHtml(err.docId)}')" class="btn" style="background:#1e293b; color:#ffffff; border:none; padding:8px 14px; border-radius:8px; font-size:0.8rem; font-weight:700; cursor:pointer; min-height:40px;">
                                <i class="fa-solid fa-copy"></i> Copia Prompt per Antigravity
                            </button>
                            ${isResolved ? `
                                <button type="button" onclick="SaluteUI.toggleErrorStatus('${this.escapeHtml(err.docId)}', 'open')" class="btn" style="background:#f8fafc; color:#1e293b; border:1px solid #cbd5e1; padding:8px 14px; border-radius:8px; font-size:0.8rem; font-weight:700; cursor:pointer; min-height:40px;">
                                    <i class="fa-solid fa-rotate-left"></i> Riapri
                                </button>
                            ` : `
                                <button type="button" onclick="SaluteUI.toggleErrorStatus('${this.escapeHtml(err.docId)}', 'resolved')" class="btn" style="background:#047857; color:#ffffff; border:none; padding:8px 14px; border-radius:8px; font-size:0.8rem; font-weight:700; cursor:pointer; min-height:40px;">
                                    <i class="fa-solid fa-check"></i> Segna Risolto
                                </button>
                            `}
                            <button type="button" onclick="SaluteUI.deleteError('${this.escapeHtml(err.docId)}')" class="btn" style="background:#fef2f2; color:#991b1b; border:1px solid #fecaca; padding:8px 12px; border-radius:8px; font-size:0.8rem; font-weight:700; cursor:pointer; min-height:40px;" title="Elimina log">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>
                `;
            }).join('');

            container.innerHTML = html;
        },

        renderAnomaliesTab(container) {
            const r = this.currentReport;
            const findings = r.findings || [];
            const sites = r.sites || [];

            let findingsHtml = '';
            if (findings.length === 0) {
                findingsHtml = `
                    <div style="padding:18px; background:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px; color:#065f46; font-weight:600; margin-bottom:20px;">
                        <i class="fa-solid fa-circle-check"></i> Nessuna anomalia dati o servizio rilevata nell'ultimo controllo.
                    </div>
                `;
            } else {
                findingsHtml = findings.map((f, idx) => {
                    const meta = window.SaluteService.getSiteMeta(f.project);
                    const isErr = f.severity === 'error';
                    const border = isErr ? '#dc2626' : '#d97706';
                    const bg = isErr ? '#fef2f2' : '#fffbeb';
                    const badge = isErr
                        ? '<span style="background:#fee2e2; color:#991b1b; padding:2px 8px; border-radius:999px; font-size:0.73rem; font-weight:800;">CRITICO</span>'
                        : '<span style="background:#fef3c7; color:#92400e; padding:2px 8px; border-radius:999px; font-size:0.73rem; font-weight:800;">AVVISO</span>';

                    return `
                        <div style="border:1px solid #e2e8f0; border-left:4px solid ${border}; background:${bg}; border-radius:10px; padding:14px 16px; margin-bottom:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                                <div style="display:flex; align-items:center; gap:8px;">
                                    <span style="background:#ffffff; color:#1e293b; border:1px solid #cbd5e1; padding:2px 8px; border-radius:6px; font-size:0.74rem; font-weight:700;">${this.escapeHtml(meta.name)}</span>
                                    ${badge}
                                </div>
                            </div>
                            <div style="font-size:0.94rem; font-weight:800; color:#0f172a; margin-bottom:4px;">${this.escapeHtml(f.title)}</div>
                            <div style="font-size:0.84rem; color:#334155; line-height:1.45; margin-bottom:8px;">${this.escapeHtml(f.details)}</div>
                            <div style="font-size:0.82rem; color:#0f172a; background:rgba(255,255,255,0.85); padding:8px 12px; border-radius:8px; border:1px dashed #cbd5e1; margin-bottom:10px;">
                                <strong>Azione consigliata:</strong> ${this.escapeHtml(f.action)}
                            </div>
                            <button type="button" onclick="SaluteUI.copyFindingPrompt(${idx}, 'findings')" class="btn" style="background:#1e293b; color:#ffffff; border:none; padding:8px 14px; border-radius:8px; font-size:0.8rem; font-weight:700; cursor:pointer; min-height:40px;">
                                <i class="fa-solid fa-copy"></i> Copia Prompt per Antigravity
                            </button>
                        </div>
                    `;
                }).join('');
            }

            const openLogs = (r.logs || []).filter(l => l.status !== 'resolved');
            const openCountByProject = {};
            openLogs.forEach(l => {
                const meta = window.SaluteService.getSiteMeta(l.project);
                const key = meta.id || l.project;
                openCountByProject[key] = (openCountByProject[key] || 0) + 1;
            });

            const sitesHtml = `
                <h3 style="margin:18px 0 10px 0; font-size:1rem; color:#0f172a;"><i class="fa-solid fa-globe" style="color:#2563eb;"></i> Stato dei 10 Siti Canonici</h3>
                <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(240px, 1fr)); gap:10px;">
                    ${sites.map(s => {
                        const siteErrs = openCountByProject[s.id] || 0;
                        const errBadge = siteErrs > 0
                            ? `<button type="button" onclick="SaluteUI.jumpToProjectErrors('${this.escapeHtml(s.id)}')" style="background:#fee2e2; color:#991b1b; border:1px solid #fecaca; padding:2px 8px; border-radius:999px; font-size:0.72rem; font-weight:800; cursor:pointer;">${siteErrs} ${siteErrs === 1 ? 'errore' : 'errori'}</button>`
                            : `<span style="background:#ecfdf5; color:#065f46; padding:2px 8px; border-radius:999px; font-size:0.72rem; font-weight:700;">0 errori</span>`;
                        return `
                        <div style="background:#ffffff; border:1px solid #e2e8f0; border-left:4px solid ${!s.ok ? '#dc2626' : (siteErrs > 0 ? '#d97706' : '#10b981')}; border-radius:8px; padding:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                                <strong style="font-size:0.86rem; color:#0f172a;">${this.escapeHtml(s.name)}</strong>
                                <span style="font-size:0.72rem; font-weight:800; padding:2px 7px; border-radius:999px; background:${s.ok ? '#dcfce7' : '#fee2e2'}; color:${s.ok ? '#166534' : '#991b1b'};">
                                    ${s.ok ? 'ONLINE' : 'OFFLINE'}
                                </span>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; font-size:0.76rem; color:#475569;">
                                <span><code>${this.escapeHtml(s.repo)}</code> &bull; ${s.ok ? `${s.latency}ms` : this.escapeHtml(s.error || 'errore')}</span>
                                ${errBadge}
                            </div>
                        </div>
                    `;
                    }).join('')}
                </div>
            `;

            container.innerHTML = findingsHtml + sitesHtml;
        },

        renderImprovementsTab(container) {
            const r = this.currentReport || {};
            const evaluations = r.evaluations || [];
            const strengths = r.strengths || [];
            const weaknesses = r.weaknesses || [];
            const improvements = r.improvements || [];

            const gradePalette = {
                green: { border: '#10b981', score: '#047857', pillBg: '#dcfce7', pillColor: '#166534' },
                yellow: { border: '#d97706', score: '#b45309', pillBg: '#fef3c7', pillColor: '#92400e' },
                red: { border: '#dc2626', score: '#b91c1c', pillBg: '#fee2e2', pillColor: '#991b1b' }
            };

            const evalHtml = evaluations.length > 0 ? `
                <h3 style="margin:0 0 12px 0; font-size:1rem; color:#0f172a; display:flex; align-items:center; gap:8px;">
                    <i class="fa-solid fa-clipboard-check" style="color:#0f766e;"></i> Valutazione dell'Ecosistema (Pagella su 4 Aree)
                </h3>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:12px; margin-bottom:18px;">
                    ${evaluations.map(ev => {
                        const gp = gradePalette[ev.colorKey] || gradePalette.green;
                        return `
                            <div style="background:#ffffff; border:1px solid #e2e8f0; border-top:3px solid ${gp.border}; border-radius:10px; padding:14px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                                    <div style="font-size:0.86rem; font-weight:800; color:#0f172a; display:flex; align-items:center; gap:7px;">
                                        <i class="fa-solid ${this.escapeHtml(ev.icon || 'fa-circle-check')}" style="color:${gp.border};"></i>
                                        ${this.escapeHtml(ev.title)}
                                    </div>
                                    <span style="background:${gp.pillBg}; color:${gp.pillColor}; padding:2px 8px; border-radius:999px; font-size:0.72rem; font-weight:800;">
                                        ${this.escapeHtml(ev.gradeLabel)}
                                    </span>
                                </div>
                                <div style="font-size:1.45rem; font-weight:800; color:${gp.score}; margin-bottom:6px;">${ev.score}/100</div>
                                <div style="font-size:0.81rem; color:#334155; line-height:1.45;">${this.escapeHtml(ev.summary)}</div>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : '';

            const swHtml = (strengths.length > 0 || weaknesses.length > 0) ? `
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px; margin-bottom:22px;">
                    <div style="background:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px; padding:14px 16px;">
                        <div style="font-size:0.84rem; font-weight:800; color:#065f46; margin-bottom:8px;">
                            <i class="fa-solid fa-thumbs-up"></i> Punti di forza oggi
                        </div>
                        <ul style="margin:0; padding-left:18px; font-size:0.82rem; color:#064e3b; line-height:1.5;">
                            ${strengths.map(s => `<li>${this.escapeHtml(s)}</li>`).join('')}
                        </ul>
                    </div>
                    <div style="background:#fffbeb; border:1px solid #fcd34d; border-radius:10px; padding:14px 16px;">
                        <div style="font-size:0.84rem; font-weight:800; color:#92400e; margin-bottom:8px;">
                            <i class="fa-solid fa-bullseye"></i> Aree da curare
                        </div>
                        <ul style="margin:0; padding-left:18px; font-size:0.82rem; color:#78350f; line-height:1.5;">
                            ${weaknesses.map(w => `<li>${this.escapeHtml(w)}</li>`).join('')}
                        </ul>
                    </div>
                </div>
            ` : '';

            let suggHtml = `
                <h3 style="margin:0 0 12px 0; font-size:1rem; color:#0f172a; display:flex; align-items:center; gap:8px;">
                    <i class="fa-solid fa-lightbulb" style="color:#6366f1;"></i> Suggerimenti Prioritizzati
                </h3>
            `;

            if (improvements.length === 0) {
                suggHtml += `
                    <div style="text-align:center; padding:26px 16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; color:#475569;">
                        <i class="fa-solid fa-circle-check" style="font-size:1.8rem; color:#10b981; margin-bottom:8px; display:block;"></i>
                        <div style="font-weight:700; color:#0f172a;">Nessun suggerimento urgente dai dati attuali</div>
                        <div style="font-size:0.82rem; margin-top:4px;">Man mano che entreranno docenti, studenti e pagamenti, eventuali suggerimenti operativi appariranno qui in automatico.</div>
                    </div>
                `;
            } else {
                const prioMeta = {
                    alta: { bg: '#fee2e2', color: '#991b1b', label: 'Priorità Alta · Fai subito', border: '#dc2626' },
                    media: { bg: '#fef3c7', color: '#92400e', label: 'Priorità Media', border: '#d97706' },
                    bassa: { bg: '#e0e7ff', color: '#3730a3', label: 'Priorità Bassa · Quando hai tempo', border: '#6366f1' }
                };
                suggHtml += improvements.map((imp, idx) => {
                    const meta = window.SaluteService.getSiteMeta(imp.project);
                    const pm = prioMeta[imp.priority] || prioMeta.media;
                    return `
                        <div style="border:1px solid #e2e8f0; border-left:4px solid ${pm.border}; background:#ffffff; border-radius:10px; padding:14px 16px; margin-bottom:12px;">
                            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                                <span style="background:#f1f5f9; color:#1e293b; padding:2px 8px; border-radius:6px; font-size:0.74rem; font-weight:700;">${this.escapeHtml(meta.name)}</span>
                                <span style="background:${pm.bg}; color:${pm.color}; padding:2px 9px; border-radius:999px; font-size:0.72rem; font-weight:800;">${this.escapeHtml(pm.label)}</span>
                            </div>
                            <div style="font-size:0.94rem; font-weight:800; color:#0f172a; margin-bottom:4px;">${this.escapeHtml(imp.title)}</div>
                            <div style="font-size:0.84rem; color:#334155; line-height:1.45; margin-bottom:8px;">${this.escapeHtml(imp.details)}</div>
                            <div style="font-size:0.82rem; color:#0f172a; background:#f8fafc; padding:8px 12px; border-radius:8px; border:1px solid #e2e8f0; margin-bottom:10px;">
                                <strong>Suggerimento:</strong> ${this.escapeHtml(imp.action)}
                            </div>
                            <button type="button" onclick="SaluteUI.copyFindingPrompt(${idx}, 'improvements')" class="btn" style="background:#1e293b; color:#ffffff; border:none; padding:8px 14px; border-radius:8px; font-size:0.8rem; font-weight:700; cursor:pointer; min-height:40px;">
                                <i class="fa-solid fa-copy"></i> Copia Prompt per Antigravity
                            </button>
                        </div>
                    `;
                }).join('');
            }

            container.innerHTML = evalHtml + swHtml + suggHtml;
        },

        copyErrorPrompt(docId) {
            if (!this.currentReport || !window.SaluteService) return;
            const err = (this.currentReport.logs || []).find(l => l.docId === docId);
            if (!err) return;
            const prompt = window.SaluteService.buildAntigravityPromptForError(err);
            this.copyTextToClipboard(prompt, 'Prompt errore copiato! Incollalo in Antigravity.');
        },

        copyFindingPrompt(index, listKey) {
            if (!this.currentReport || !window.SaluteService) return;
            const list = this.currentReport[listKey] || [];
            const item = list[index];
            if (!item) return;
            const prompt = window.SaluteService.buildAntigravityPromptForFinding(item);
            this.copyTextToClipboard(prompt, 'Prompt copiato! Incollalo in Antigravity.');
        },

        copyMasterPrompt() {
            if (!this.currentReport || !window.SaluteService) {
                this.showToast('Esegui prima un controllo Salute.');
                return;
            }
            const prompt = window.SaluteService.buildMasterAntigravityPrompt(this.currentReport);
            this.copyTextToClipboard(prompt, 'Report completo copiato! Incollalo in Antigravity.');
        },

        async toggleErrorStatus(docId, newStatus) {
            try {
                await window.SaluteService.setErrorStatus(docId, newStatus);
                await this.runScan();
                this.showToast(newStatus === 'resolved' ? 'Errore segnato come risolto.' : 'Errore riaperto.');
            } catch (e) {
                alert('Errore aggiornamento stato: ' + e.message);
            }
        },

        async deleteError(docId) {
            if (!confirm('Eliminare definitivamente questo log errore da hub_error_logs?')) return;
            try {
                await window.SaluteService.deleteErrorLog(docId);
                await this.runScan();
                this.showToast('Log errore eliminato.');
            } catch (e) {
                alert('Errore eliminazione: ' + e.message);
            }
        },

        jumpToProjectErrors(projectId) {
            this.filterProject = projectId || 'all';
            this.filterStatus = 'open';
            this.activeTab = 'errors';
            const pSel = document.getElementById('salute-filter-project');
            const sSel = document.getElementById('salute-filter-status');
            if (pSel) pSel.value = this.filterProject;
            if (sSel) sSel.value = 'open';
            this.updateTabStyles();
            this.renderContent();
        },

        async sendTestError() {
            const btn = document.getElementById('btn-salute-test-sensor');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Invio test...';
            }
            try {
                await window.SaluteService.sendTestLog();
                this.activeTab = 'errors';
                this.filterProject = 'all';
                this.filterStatus = 'open';
                const pSel = document.getElementById('salute-filter-project');
                const sSel = document.getElementById('salute-filter-status');
                if (pSel) pSel.value = 'all';
                if (sSel) sSel.value = 'open';
                this.updateTabStyles();
                await this.runScan();
                this.showToast('Test riuscito! L’evento di prova è arrivato su Firebase.');
            } catch (e) {
                const msg = e && e.message ? e.message : String(e);
                if (msg.toLowerCase().includes('permission')) {
                    alert('Il sensore ha provato a scrivere su hub_error_logs ma Firebase ha risposto "Permesso negato": assicurati di aver incollato e cliccato Pubblica sulle regole in Console Firebase.');
                } else {
                    alert('Errore durante il test sensore: ' + msg);
                }
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-flask" style="color:#6366f1;"></i> Testa Sensore';
                }
            }
        }
    };

    window.SaluteUI = SaluteUI;
})();
