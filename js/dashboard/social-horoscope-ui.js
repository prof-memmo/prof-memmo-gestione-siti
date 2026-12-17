// js/dashboard/social-horoscope-ui.js
// Interfaccia della sotto-tab "Oroscopo" dentro la sezione Social (IG & FB) dell'Hub Admin Prof. Memmo.
// Puramente additiva, zero API AI a pagamento, integrata con SocialService (hub_social_posts) e SocialCanvasRenderer.

(function () {
    'use strict';

    const MONTHS_IT = [
        { num: 1, name: 'Gennaio', days: 31 },
        { num: 2, name: 'Febbraio', days: 28 },
        { num: 3, name: 'Marzo', days: 31 },
        { num: 4, name: 'Aprile', days: 30 },
        { num: 5, name: 'Maggio', days: 31 },
        { num: 6, name: 'Giugno', days: 30 },
        { num: 7, name: 'Luglio', days: 31 },
        { num: 8, name: 'Agosto', days: 31 },
        { num: 9, name: 'Settembre', days: 30 },
        { num: 10, name: 'Ottobre', days: 31 },
        { num: 11, name: 'Novembre', days: 30 },
        { num: 12, name: 'Dicembre', days: 31 }
    ];

    function isLeapYear(y) {
        return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
    }

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function buildYearSlots(year) {
        const slots = [];
        MONTHS_IT.forEach(m => {
            const lastDay = (m.num === 2 && isLeapYear(year)) ? 29 : m.days;
            const mPad = pad2(m.num);
            slots.push({
                id: `oro_${year}_${mPad}a`,
                year: year,
                month: m.num,
                half: 1,
                publishDate: `${year}-${mPad}-01`,
                periodShort: `1–15 ${m.name}`,
                periodLabel: `1–15 ${m.name} ${year}`
            });
            slots.push({
                id: `oro_${year}_${mPad}b`,
                year: year,
                month: m.num,
                half: 2,
                publishDate: `${year}-${mPad}-16`,
                periodShort: `16–${lastDay} ${m.name}`,
                periodLabel: `16–${lastDay} ${m.name} ${year}`
            });
        });
        return slots;
    }

    function cloneDeep(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    const SocialHoroscopeUI = {
        _hasInitialized: false,
        _isLoadingJson: false,
        _jsonLoaded: false,
        _jsonError: null,
        socialPosts: [],
        archiveData: { schemaVersion: 1, defaultPalette: 'pearl', editions: [] },
        editionsById: {},
        selectedYear: 2027,
        selectedEditionId: null,
        workbenchTab: 'part1', // 'part1' | 'part2' | 'stories' | 'editor'
        previewIndex: { part1: 0, part2: 0, stories: 0 },
        approvedMap: {},
        isScheduling: false,
        _renderNonce: 0,

        init: function (posts) {
            if (Array.isArray(posts)) {
                this.socialPosts = posts;
            } else if (window.SocialUI && Array.isArray(window.SocialUI.posts)) {
                this.socialPosts = window.SocialUI.posts;
            }

            const root = document.getElementById('social-horoscope-root');
            if (!root) return;

            if (!this._hasInitialized) {
                this._hasInitialized = true;
                this.injectScopedStyles();
                this.loadArchiveJson();
            } else {
                this.render();
            }
        },

        onSocialPostsUpdated: function (posts) {
            this.socialPosts = Array.isArray(posts) ? posts : [];
            if (this._hasInitialized && this._jsonLoaded) {
                this.render();
            }
        },

        escapeHtml: function (str) {
            return String(str == null ? '' : str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        },

        formatItalianDate: function (ymd) {
            if (!ymd || String(ymd).length < 10) return ymd || 'n/d';
            const parts = String(ymd).slice(0, 10).split('-');
            if (parts.length !== 3) return ymd;
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        },

        showToast: function (msg, isError) {
            if (window.SocialUI && typeof window.SocialUI.showToast === 'function') {
                window.SocialUI.showToast(msg, isError);
            } else {
                window.alert(msg);
            }
        },

        injectScopedStyles: function () {
            if (document.getElementById('social-horoscope-scoped-styles')) return;
            const style = document.createElement('style');
            style.id = 'social-horoscope-scoped-styles';
            style.textContent = `
                #social-horoscope-root { box-sizing: border-box; width: 100%; max-width: 100%; overflow-x: hidden; }
                #social-horoscope-root *, #social-horoscope-root *::before, #social-horoscope-root *::after { box-sizing: border-box; }
                .horo-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 14px; margin-bottom: 18px; }
                .horo-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
                .horo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(265px, 1fr)); gap: 12px; }
                .horo-card { padding: 14px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
                .horo-card-ready { border-color: #818cf8; background: #ffffff; }
                .horo-card-muted { background: #f8fafc; border-style: dashed; }
                .horo-wb-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
                .horo-wb-tab { padding: 9px 14px; border-radius: 8px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-weight: 800; font-size: 0.84rem; cursor: pointer; min-height: 44px; display: inline-flex; align-items: center; gap: 6px; }
                .horo-wb-tab.active { background: #3730a3; color: #ffffff; border-color: #3730a3; }
                .horo-wb-tab:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
                .horo-preview-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; align-items: start; }
                @media (min-width: 960px) { .horo-preview-layout { grid-template-columns: minmax(280px, 420px) minmax(0, 1fr); } }
                .horo-stage-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 14px; padding: 14px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
                .horo-canvas-frame { width: 100%; max-width: 380px; border-radius: 12px; overflow: hidden; box-shadow: 0 8px 24px rgba(15,23,42,0.12); background: #e6e8ee; display: flex; align-items: center; justify-content: center; }
                .horo-canvas-frame.story { max-width: 280px; }
                .horo-canvas-frame canvas, .horo-canvas-frame img { width: 100%; height: auto; max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
                .horo-slide-pills { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
                .horo-pill { padding: 6px 10px; border-radius: 999px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-weight: 700; font-size: 0.78rem; cursor: pointer; min-height: 44px; display: inline-flex; align-items: center; }
                .horo-pill.active { background: #0f172a; color: #ffffff; border-color: #0f172a; }
                .horo-editor-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
                @media (min-width: 960px) { .horo-editor-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
                .horo-sign-edit-card { padding: 14px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; display: flex; flex-direction: column; gap: 8px; }
                .horo-source-box { padding: 10px 12px; border-radius: 8px; background: #f1f5f9; border: 1px solid #cbd5e1; color: #1e293b; font-size: 0.82rem; line-height: 1.4; }
                .horo-approval-bar { padding: 16px; border-radius: 12px; background: #f8fafc; border: 1px solid #cbd5e1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; margin-top: 18px; }
                .horo-progress-wrap { width: 100%; margin-top: 10px; background: #e2e8f0; border-radius: 999px; height: 10px; overflow: hidden; display: none; }
                .horo-progress-bar { height: 100%; width: 0%; background: #3730a3; transition: width 0.2s ease; }
            `;
            document.head.appendChild(style);
        },

        loadArchiveJson: async function () {
            this._isLoadingJson = true;
            this._jsonError = null;
            this.render();

            try {
                const resp = await fetch(`data/oroscopo-edizioni.json?v=${Date.now()}`, { cache: 'no-store' });
                if (!resp.ok) {
                    throw new Error(`HTTP ${resp.status} durante il caricamento di data/oroscopo-edizioni.json`);
                }
                const data = await resp.json();
                this.archiveData = data && typeof data === 'object' ? data : { schemaVersion: 1, defaultPalette: 'pearl', editions: [] };
                this.editionsById = {};
                const list = Array.isArray(this.archiveData.editions) ? this.archiveData.editions : [];
                list.forEach(ed => {
                    if (ed && ed.id) {
                        this.editionsById[ed.id] = cloneDeep(ed);
                    }
                });
                const years = this.getAvailableYears();
                if (!years.includes(this.selectedYear) && years.length > 0) {
                    this.selectedYear = years[0];
                }
                this._jsonLoaded = true;
            } catch (err) {
                console.error('[SocialHoroscopeUI] Errore caricamento archivio Oroscopo:', err);
                this._jsonError = err && err.message ? err.message : String(err);
                this._jsonLoaded = false;
            } finally {
                this._isLoadingJson = false;
                this.render();
            }
        },

        getAvailableYears: function () {
            const set = new Set([2027]);
            Object.keys(this.editionsById).forEach(id => {
                const ed = this.editionsById[id];
                if (ed && Number.isFinite(Number(ed.year))) {
                    set.add(Number(ed.year));
                }
            });
            const maxY = Math.max.apply(null, Array.from(set));
            set.add(maxY + 1);
            return Array.from(set).sort((a, b) => a - b);
        },

        getEditionPostsMap: function (editionId) {
            const map = { part1: null, part2: null, stories: null, all: [] };
            this.socialPosts.forEach(p => {
                if (p && p.horoscopeEditionId === editionId) {
                    map.all.push(p);
                    if (p.horoscopeSlot === 'part1') map.part1 = p;
                    else if (p.horoscopeSlot === 'part2') map.part2 = p;
                    else if (p.horoscopeSlot === 'stories') map.stories = p;
                }
            });
            return map;
        },

        getEditionStatusMeta: function (editionId) {
            const hasEdition = !!this.editionsById[editionId];
            if (!hasEdition) {
                return { code: 'missing', label: 'Da preparare', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1', icon: 'fa-regular fa-clock' };
            }
            const linked = this.getEditionPostsMap(editionId);
            const slots = [linked.part1, linked.part2, linked.stories].filter(Boolean);
            if (slots.length === 0) {
                return { code: 'ready', label: 'Pronta da programmare', bg: '#eef2ff', color: '#3730a3', border: '#a5b4fc', icon: 'fa-solid fa-wand-magic-sparkles' };
            }
            if (slots.some(s => s.status === 'failed')) {
                return { code: 'failed', label: `Errore (${slots.length}/3)`, bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', icon: 'fa-solid fa-triangle-exclamation' };
            }
            if (slots.length === 3 && slots.every(s => s.status === 'published')) {
                return { code: 'published', label: 'Pubblicata (3/3)', bg: '#d1fae5', color: '#065f46', border: '#6ee7b7', icon: 'fa-solid fa-circle-check' };
            }
            if (slots.length === 3) {
                return { code: 'scheduled', label: 'Programmata (3/3)', bg: '#dbeafe', color: '#1e40af', border: '#93c5fd', icon: 'fa-solid fa-calendar-check' };
            }
            return { code: 'partial', label: `Parziale (${slots.length}/3)`, bg: '#fef3c7', color: '#92400e', border: '#fcd34d', icon: 'fa-solid fa-hourglass-half' };
        },

        render: function () {
            const root = document.getElementById('social-horoscope-root');
            if (!root) return;

            if (this._isLoadingJson) {
                root.innerHTML = `
                    <div class="glass-panel" style="padding:28px; text-align:center; color:#334155; font-weight:700;">
                        <i class="fa-solid fa-spinner fa-spin" style="color:#3730a3; margin-right:8px;"></i> Caricamento archivio Oroscopo Prof. Memmo...
                    </div>
                `;
                return;
            }

            if (this._jsonError) {
                root.innerHTML = `
                    <div class="glass-panel" style="padding:24px; border-left:4px solid #b91c1c;">
                        <h3 style="margin:0 0 8px 0; color:#991b1b; font-size:1rem; font-weight:800;">
                            <i class="fa-solid fa-triangle-exclamation"></i> Impossibile caricare data/oroscopo-edizioni.json
                        </h3>
                        <p style="margin:0 0 12px 0; color:#334155; font-size:0.88rem;">${this.escapeHtml(this._jsonError)}</p>
                        <button type="button" class="social-btn social-btn-secondary" onclick="window.SocialHoroscopeUI.loadArchiveJson()">
                            <i class="fa-solid fa-rotate"></i> Riprova
                        </button>
                    </div>
                `;
                return;
            }

            if (this.selectedEditionId && this.editionsById[this.selectedEditionId]) {
                this.renderWorkbench(root, this.editionsById[this.selectedEditionId]);
            } else {
                this.selectedEditionId = null;
                this.renderAnnualOverview(root);
            }
        },

        renderAnnualOverview: function (root) {
            const slots = buildYearSlots(this.selectedYear);
            const years = this.getAvailableYears();

            let countReady = 0;
            let countScheduled = 0;
            let countPublished = 0;
            let countMissing = 0;
            const schedulableIds = [];

            slots.forEach(slot => {
                const st = this.getEditionStatusMeta(slot.id);
                if (st.code === 'missing') {
                    countMissing++;
                } else {
                    countReady++;
                    if (st.code === 'scheduled') countScheduled++;
                    else if (st.code === 'published') countPublished++;
                    if (st.code === 'ready' || st.code === 'partial') {
                        schedulableIds.push(slot.id);
                    }
                }
            });

            root.innerHTML = `
                <div class="horo-kpi-grid">
                    <div class="glass-panel" style="padding:15px; border-left:4px solid #3730a3;">
                        <div style="font-size:0.76rem; font-weight:800; color:#3730a3; text-transform:uppercase;">Pronte nell'archivio</div>
                        <div style="font-size:1.75rem; font-weight:800; color:#0f172a; margin-top:4px;">${countReady} / 24</div>
                        <div style="font-size:0.75rem; color:#475569;">Edizioni ${this.selectedYear} in JSON</div>
                    </div>
                    <div class="glass-panel" style="padding:15px; border-left:4px solid #1d4ed8;">
                        <div style="font-size:0.76rem; font-weight:800; color:#1e40af; text-transform:uppercase;">Programmate</div>
                        <div style="font-size:1.75rem; font-weight:800; color:#0f172a; margin-top:4px;">${countScheduled}</div>
                        <div style="font-size:0.75rem; color:#475569;">In coda IG + FB (3 slot cad.)</div>
                    </div>
                    <div class="glass-panel" style="padding:15px; border-left:4px solid #047857;">
                        <div style="font-size:0.76rem; font-weight:800; color:#065f46; text-transform:uppercase;">Pubblicate</div>
                        <div style="font-size:1.75rem; font-weight:800; color:#065f46; margin-top:4px;">${countPublished}</div>
                        <div style="font-size:0.75rem; color:#475569;">Completate su IG + FB</div>
                    </div>
                    <div class="glass-panel" style="padding:15px; border-left:4px solid #64748b;">
                        <div style="font-size:0.76rem; font-weight:800; color:#334155; text-transform:uppercase;">Da preparare</div>
                        <div style="font-size:1.75rem; font-weight:800; color:#334155; margin-top:4px;">${countMissing}</div>
                        <div style="font-size:0.75rem; color:#475569;">Uscite 1° e 16 del mese</div>
                    </div>
                </div>

                <div class="glass-panel" style="padding:20px;">
                    <div class="horo-toolbar">
                        <div>
                            <h3 style="margin:0; color:#0f172a; font-size:1.12rem; font-weight:800;">
                                <i class="fa-solid fa-moon" style="color:#3730a3;"></i> Piano Annuale — L'Oroscopo di Prof. Memmo (${this.selectedYear})
                            </h3>
                            <div style="font-size:0.83rem; color:#475569; margin-top:4px;">
                                24 uscite fisse (1° e 16 di ogni mese) in stile Grigio Perla: 2 Caroselli da 7 slide (4:5) + 1 sequenza di 4 Storie (9:16) su IG &amp; FB.
                            </div>
                        </div>

                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
                            <label for="horo-year-select" style="font-size:0.84rem; font-weight:700; color:#0f172a;">Anno:</label>
                            <select id="horo-year-select" class="social-select" style="width:auto; min-width:105px;">
                                ${years.map(y => `<option value="${y}" ${y === this.selectedYear ? 'selected' : ''}>${y}</option>`).join('')}
                            </select>
                            <button type="button" class="social-btn social-btn-secondary" onclick="window.SocialHoroscopeUI.loadArchiveJson()">
                                <i class="fa-solid fa-rotate"></i> Ricarica JSON
                            </button>
                            ${schedulableIds.length > 0 ? `
                                <button type="button" id="btn-horo-bulk-schedule" class="social-btn social-btn-primary" ${this.isScheduling ? 'disabled' : ''} onclick="window.SocialHoroscopeUI.scheduleAllReadyForYear()">
                                    <i class="fa-solid fa-calendar-plus"></i> Programma nuove pronte (${schedulableIds.length})
                                </button>
                            ` : ''}
                        </div>
                    </div>

                    <div id="horo-bulk-progress-wrap" class="horo-progress-wrap">
                        <div id="horo-bulk-progress-bar" class="horo-progress-bar"></div>
                    </div>
                    <div id="horo-bulk-progress-text" style="font-size:0.82rem; color:#3730a3; font-weight:700; margin-top:6px; margin-bottom:10px;"></div>

                    <div class="horo-grid">
                        ${slots.map(slot => {
                            const ed = this.editionsById[slot.id] || null;
                            const st = this.getEditionStatusMeta(slot.id);
                            const cardCls = ed ? 'horo-card horo-card-ready' : 'horo-card horo-card-muted';
                            const storySignsLabel = ed && Array.isArray(ed.storySigns)
                                ? ed.storySigns.map(s => window.SocialCanvasRenderer ? window.SocialCanvasRenderer.getSignMeta(s).name : s).join(' · ')
                                : '';
                            const pubDateDisplay = ed ? this.formatItalianDate(ed.publishDate || slot.publishDate) : this.formatItalianDate(slot.publishDate);

                            return `
                                <div class="${cardCls}">
                                    <div>
                                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
                                            <span style="font-weight:800; color:#0f172a; font-size:0.88rem;">
                                                <i class="fa-regular fa-calendar"></i> ${this.escapeHtml(pubDateDisplay)}
                                            </span>
                                            <span class="social-badge" style="background:${st.bg}; color:${st.color}; border-color:${st.border};">
                                                <i class="${st.icon}"></i> ${this.escapeHtml(st.label)}
                                            </span>
                                        </div>
                                        <div style="font-weight:800; color:#0f172a; font-size:0.96rem; margin-bottom:4px;">
                                            ${this.escapeHtml(ed ? (ed.periodLabel || slot.periodLabel) : slot.periodLabel)}
                                        </div>
                                        ${ed ? `
                                            <div style="font-size:0.8rem; color:#475569; line-height:1.4;">
                                                <strong>Storie:</strong> ${this.escapeHtml(storySignsLabel || '3 segni + invito')}
                                            </div>
                                        ` : `
                                            <div style="font-size:0.8rem; color:#64748b; line-height:1.4;">
                                                Slot libero (${this.escapeHtml(slot.id)}): apparirà qui appena caricata nell'archivio JSON.
                                            </div>
                                        `}
                                    </div>
                                    <div>
                                        ${ed ? `
                                            <button type="button" class="social-btn social-btn-primary" style="width:100%;" onclick="window.SocialHoroscopeUI.openEdition('${this.escapeHtml(slot.id)}')">
                                                <i class="fa-solid fa-eye"></i> Anteprima, Fonti &amp; Programma
                                            </button>
                                        ` : `
                                            <div style="font-size:0.78rem; color:#64748b; font-weight:700; text-align:center; padding:8px 4px;">
                                                In attesa di generazione
                                            </div>
                                        `}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;

            const yearSel = document.getElementById('horo-year-select');
            if (yearSel) {
                yearSel.addEventListener('change', (e) => {
                    this.selectedYear = Number(e.target.value) || 2027;
                    this.render();
                });
            }
        },

        openEdition: function (editionId) {
            if (!this.editionsById[editionId]) return;
            this.selectedEditionId = editionId;
            this.workbenchTab = 'part1';
            this.previewIndex = { part1: 0, part2: 0, stories: 0 };
            this.render();
            const root = document.getElementById('social-horoscope-root');
            if (root) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },

        closeEdition: function () {
            this.selectedEditionId = null;
            this.render();
        },

        setWorkbenchTab: function (tabId) {
            this.workbenchTab = tabId;
            this.render();
        },

        setSlideIndex: function (tabKey, idx, maxLen) {
            if (maxLen <= 0) return;
            this.previewIndex[tabKey] = ((idx % maxLen) + maxLen) % maxLen;
            this.renderActiveCanvas();
            this.syncSlidePillActive(tabKey);
        },

        syncSlidePillActive: function (tabKey) {
            const wrap = document.getElementById('horo-slide-pills');
            if (!wrap) return;
            const current = this.previewIndex[tabKey] || 0;
            wrap.querySelectorAll('.horo-pill').forEach((btn, i) => {
                btn.classList.toggle('active', i === current);
            });
            const counter = document.getElementById('horo-slide-counter');
            if (counter) {
                const total = wrap.querySelectorAll('.horo-pill').length;
                counter.textContent = `Slide ${current + 1} di ${total}`;
            }
        },

        renderWorkbench: function (root, ed) {
            const st = this.getEditionStatusMeta(ed.id);
            const linked = this.getEditionPostsMap(ed.id);
            const sched = Object.assign({ part2Time: '08:30', part1Time: '09:00', storiesTime: '09:30' }, ed.schedule || {});
            const isApproved = !!this.approvedMap[ed.id];
            const alreadyFull = !!(linked.part1 && linked.part2 && linked.stories);

            let tabBodyHtml = '';
            if (this.workbenchTab === 'part1' || this.workbenchTab === 'part2') {
                const isPart1 = this.workbenchTab === 'part1';
                const partLabel = isPart1 ? 'Parte 1 (Ariete–Vergine)' : 'Parte 2 (Bilancia–Pesci)';
                const signsOrder = window.SocialCanvasRenderer
                    ? window.SocialCanvasRenderer.ZODIAC_ORDER.filter(z => z.part === (isPart1 ? 1 : 2))
                    : [];
                const pillLabels = ['Copertina'].concat(signsOrder.map(z => z.name));
                const curIdx = this.previewIndex[this.workbenchTab] || 0;
                const capText = (ed.captions && ed.captions[this.workbenchTab]) || '';

                tabBodyHtml = `
                    <div class="horo-preview-layout">
                        <div class="horo-stage-box">
                            <div style="display:flex; width:100%; justify-content:space-between; align-items:center; gap:8px;">
                                <span id="horo-slide-counter" style="font-size:0.82rem; font-weight:800; color:#0f172a;">Slide ${curIdx + 1} di ${pillLabels.length}</span>
                                <div style="display:flex; gap:6px;">
                                    <button type="button" class="social-btn social-btn-secondary" style="padding:6px 12px;" aria-label="Slide precedente" onclick="window.SocialHoroscopeUI.setSlideIndex('${this.workbenchTab}', window.SocialHoroscopeUI.previewIndex['${this.workbenchTab}'] - 1, ${pillLabels.length})">&larr;</button>
                                    <button type="button" class="social-btn social-btn-secondary" style="padding:6px 12px;" aria-label="Slide successiva" onclick="window.SocialHoroscopeUI.setSlideIndex('${this.workbenchTab}', window.SocialHoroscopeUI.previewIndex['${this.workbenchTab}'] + 1, ${pillLabels.length})">&rarr;</button>
                                </div>
                            </div>

                            <div class="horo-canvas-frame" id="horo-live-canvas-frame">
                                <div style="padding:48px 16px; color:#475569; font-weight:700; font-size:0.86rem;">Rendering anteprima 4:5...</div>
                            </div>

                            <div class="horo-slide-pills" id="horo-slide-pills">
                                ${pillLabels.map((lbl, i) => `
                                    <button type="button" class="horo-pill ${i === curIdx ? 'active' : ''}" onclick="window.SocialHoroscopeUI.setSlideIndex('${this.workbenchTab}', ${i}, ${pillLabels.length})">
                                        ${this.escapeHtml(lbl)}
                                    </button>
                                `).join('')}
                            </div>

                            <button type="button" class="social-btn social-btn-secondary" style="width:100%;" onclick="window.SocialHoroscopeUI.downloadCurrentSlide()">
                                <i class="fa-solid fa-download"></i> Scarica questa slide JPEG (1080×1350)
                            </button>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:14px;">
                            <div class="social-field">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <label for="horo-caption-input" style="margin-bottom:6px;">Didascalia Carosello ${this.escapeHtml(partLabel)} (IG &amp; FB)</label>
                                    <span id="horo-caption-counter" style="font-size:0.78rem; color:#475569; font-weight:700;">${capText.length} / 2200</span>
                                </div>
                                <textarea id="horo-caption-input" class="social-textarea" style="min-height:220px;" maxlength="2200">${this.escapeHtml(capText)}</textarea>
                            </div>
                            <div class="horo-source-box">
                                <strong><i class="fa-solid fa-circle-info" style="color:#3730a3;"></i> Nota pubblicazione automatica:</strong>
                                Carosello da <strong>7 slide JPEG 4:5</strong> (sotto il limite 10 di Meta Graph API). Su Instagram la <strong>Parte 2</strong> esce 30 minuti prima della <strong>Parte 1</strong> così la Parte 1 appare per prima a sinistra sulla griglia del profilo.
                            </div>
                        </div>
                    </div>
                `;
            } else if (this.workbenchTab === 'stories') {
                const storyIds = (Array.isArray(ed.storySigns) && ed.storySigns.length >= 3)
                    ? ed.storySigns.slice(0, 3)
                    : ['ariete', 'bilancia', 'capricorno'];
                const allSigns = window.SocialCanvasRenderer ? window.SocialCanvasRenderer.ZODIAC_ORDER : [];
                const pillLabels = storyIds.map((sid, i) => `Storia ${i + 1}: ${window.SocialCanvasRenderer ? window.SocialCanvasRenderer.getSignMeta(sid).name : sid}`).concat(['Storia 4: Invito']);
                const curIdx = this.previewIndex.stories || 0;

                tabBodyHtml = `
                    <div class="horo-preview-layout">
                        <div class="horo-stage-box">
                            <div style="display:flex; width:100%; justify-content:space-between; align-items:center; gap:8px;">
                                <span id="horo-slide-counter" style="font-size:0.82rem; font-weight:800; color:#0f172a;">Slide ${curIdx + 1} di 4</span>
                                <div style="display:flex; gap:6px;">
                                    <button type="button" class="social-btn social-btn-secondary" style="padding:6px 12px;" aria-label="Storia precedente" onclick="window.SocialHoroscopeUI.setSlideIndex('stories', window.SocialHoroscopeUI.previewIndex.stories - 1, 4)">&larr;</button>
                                    <button type="button" class="social-btn social-btn-secondary" style="padding:6px 12px;" aria-label="Storia successiva" onclick="window.SocialHoroscopeUI.setSlideIndex('stories', window.SocialHoroscopeUI.previewIndex.stories + 1, 4)">&rarr;</button>
                                </div>
                            </div>

                            <div class="horo-canvas-frame story" id="horo-live-canvas-frame">
                                <div style="padding:48px 16px; color:#475569; font-weight:700; font-size:0.86rem;">Rendering anteprima 9:16...</div>
                            </div>

                            <div class="horo-slide-pills" id="horo-slide-pills">
                                ${pillLabels.map((lbl, i) => `
                                    <button type="button" class="horo-pill ${i === curIdx ? 'active' : ''}" onclick="window.SocialHoroscopeUI.setSlideIndex('stories', ${i}, 4)">
                                        ${this.escapeHtml(lbl)}
                                    </button>
                                `).join('')}
                            </div>

                            <button type="button" class="social-btn social-btn-secondary" style="width:100%;" onclick="window.SocialHoroscopeUI.downloadCurrentSlide()">
                                <i class="fa-solid fa-download"></i> Scarica questa storia JPEG (1080×1920)
                            </button>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:14px;">
                            <div class="social-field">
                                <label>I 3 segni in rotazione per le Storie (Storia 1, 2 e 3)</label>
                                <div class="social-form-row" style="margin-bottom:0;">
                                    ${[0, 1, 2].map(slotIdx => `
                                        <select class="social-select horo-story-sign-sel" data-story-slot="${slotIdx}">
                                            ${allSigns.map(z => `<option value="${z.id}" ${storyIds[slotIdx] === z.id ? 'selected' : ''}>Storia ${slotIdx + 1}: ${this.escapeHtml(z.name)}</option>`).join('')}
                                        </select>
                                    `).join('')}
                                </div>
                            </div>
                            <div class="social-field">
                                <label for="horo-invite-headline">Titolo Storia 4 (Invito ai due post)</label>
                                <input type="text" id="horo-invite-headline" class="social-input" value="${this.escapeHtml(ed.storyInviteHeadline || 'Leggi tutti i 12 segni nei due post appena usciti!')}">
                            </div>
                            <div class="social-field">
                                <label for="horo-invite-subline">Sottotitolo Storia 4</label>
                                <input type="text" id="horo-invite-subline" class="social-input" value="${this.escapeHtml(ed.storyInviteSubline || 'Parte 1 (Ariete–Vergine) · Parte 2 (Bilancia–Pesci)')}">
                            </div>
                            <div class="horo-source-box">
                                <strong><i class="fa-solid fa-layer-group" style="color:#3730a3;"></i> Pubblicazione in sequenza:</strong>
                                Le 4 Storie vengono inserite in <strong>un unico slot</strong> in coda Social (<code>format: story</code>): l'Hub le pubblica una dietro l'altra nell'ordine esatto (#1 &rarr; #4) sia su Instagram che su Facebook, senza copertine.
                            </div>
                        </div>
                    </div>
                `;
            } else {
                const signs = Array.isArray(ed.signs) ? ed.signs : [];
                tabBodyHtml = `
                    <div class="horo-source-box" style="margin-bottom:14px;">
                        <strong><i class="fa-solid fa-star" style="color:#3730a3;"></i> Quadro astronomico reale (${this.escapeHtml(ed.periodLabel)}):</strong>
                        ${this.escapeHtml(ed.astroNotes || 'Transiti del periodo.')}
                        <div style="margin-top:4px; color:#475569;">
                            Suggerimento formattazione: usa <code>**testo**</code> per evidenziare in indaco grassetto e <code>*testo*</code> per il corsivo. Ogni modifica aggiorna subito le anteprime grafiche.
                        </div>
                    </div>
                    <div class="horo-editor-grid">
                        ${signs.map((s, idx) => {
                            const bodyVal = Array.isArray(s.paragraphs) ? s.paragraphs.join('\n\n') : (s.text || '');
                            return `
                                <div class="horo-sign-edit-card">
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                        <strong style="color:#0f172a; font-size:0.98rem;">${idx + 1}. ${this.escapeHtml(s.name)} <span style="color:#475569; font-weight:600; font-size:0.8rem;">(${this.escapeHtml(s.dates || '')})</span></strong>
                                        <button type="button" class="social-btn social-btn-secondary" style="padding:6px 10px; font-size:0.78rem;" onclick="window.SocialHoroscopeUI.jumpToSignPreview('${this.escapeHtml(s.id)}')">
                                            <i class="fa-solid fa-eye"></i> Vedi slide
                                        </button>
                                    </div>
                                    <div class="social-field">
                                        <label for="horo-edit-body-${this.escapeHtml(s.id)}">Testo slide Carosello (giustificato)</label>
                                        <textarea id="horo-edit-body-${this.escapeHtml(s.id)}" class="social-textarea horo-edit-body" data-sign-id="${this.escapeHtml(s.id)}" style="min-height:145px; font-size:0.84rem;">${this.escapeHtml(bodyVal)}</textarea>
                                    </div>
                                    <div class="social-field">
                                        <label for="horo-edit-hook-${this.escapeHtml(s.id)}">Assaggio Storia (gancio + 2 righe)</label>
                                        <input type="text" id="horo-edit-hook-${this.escapeHtml(s.id)}" class="social-input horo-edit-hook" data-sign-id="${this.escapeHtml(s.id)}" value="${this.escapeHtml(s.storyHook || '')}" placeholder="Titolo gancio storia" style="margin-bottom:6px;">
                                        <textarea class="social-textarea horo-edit-storybody" data-sign-id="${this.escapeHtml(s.id)}" style="min-height:64px; font-size:0.82rem;" placeholder="Testo breve storia">${this.escapeHtml(s.storyBody || '')}</textarea>
                                    </div>
                                    <div class="social-field">
                                        <label for="horo-edit-src-${this.escapeHtml(s.id)}"><i class="fa-solid fa-book-open" style="color:#3730a3;"></i> Fonte storica verificata</label>
                                        <input type="text" id="horo-edit-src-${this.escapeHtml(s.id)}" class="social-input horo-edit-source" data-sign-id="${this.escapeHtml(s.id)}" value="${this.escapeHtml(s.source || '')}" style="font-size:0.82rem;">
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `;
            }

            root.innerHTML = `
                <div class="glass-panel" style="padding:20px;">
                    <div class="horo-toolbar" style="border-bottom:1px solid #e2e8f0; padding-bottom:14px;">
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-secondary" onclick="window.SocialHoroscopeUI.closeEdition()">
                                <i class="fa-solid fa-arrow-left"></i> Piano annuale
                            </button>
                            <div>
                                <h3 style="margin:0; color:#0f172a; font-size:1.15rem; font-weight:800;">
                                    L'Oroscopo di Prof. Memmo — ${this.escapeHtml(ed.periodLabel || ed.id)}
                                </h3>
                                <div style="font-size:0.8rem; color:#475569; margin-top:2px;">
                                    Uscita prevista: <strong>${this.escapeHtml(this.formatItalianDate(ed.publishDate))}</strong> &bull; Palette: <strong>Grigio Perla</strong>
                                </div>
                            </div>
                        </div>
                        <span class="social-badge" style="background:${st.bg}; color:${st.color}; border-color:${st.border};">
                            <i class="${st.icon}"></i> ${this.escapeHtml(st.label)}
                        </span>
                    </div>

                    <!-- Programmazione date/orari e canali -->
                    <div class="social-form-row" style="margin-bottom:16px;">
                        <div class="social-field">
                            <label for="horo-pub-date">Data uscita</label>
                            <input type="date" id="horo-pub-date" class="social-input" value="${this.escapeHtml(ed.publishDate || '')}">
                        </div>
                        <div class="social-field">
                            <label for="horo-time-p2">Ora Carosello Parte 2 (esce prima)</label>
                            <input type="time" id="horo-time-p2" class="social-input" value="${this.escapeHtml(sched.part2Time)}">
                        </div>
                        <div class="social-field">
                            <label for="horo-time-p1">Ora Carosello Parte 1 (appare a sinistra)</label>
                            <input type="time" id="horo-time-p1" class="social-input" value="${this.escapeHtml(sched.part1Time)}">
                        </div>
                        <div class="social-field">
                            <label for="horo-time-st">Ora Sequenza 4 Storie</label>
                            <input type="time" id="horo-time-st" class="social-input" value="${this.escapeHtml(sched.storiesTime)}">
                        </div>
                    </div>

                    <!-- Workbench Internal Tabs -->
                    <div class="horo-wb-tabs" role="tablist">
                        <button type="button" class="horo-wb-tab ${this.workbenchTab === 'part1' ? 'active' : ''}" onclick="window.SocialHoroscopeUI.setWorkbenchTab('part1')">
                            <i class="fa-solid fa-images"></i> Carosello Parte 1 (7)
                        </button>
                        <button type="button" class="horo-wb-tab ${this.workbenchTab === 'part2' ? 'active' : ''}" onclick="window.SocialHoroscopeUI.setWorkbenchTab('part2')">
                            <i class="fa-solid fa-images"></i> Carosello Parte 2 (7)
                        </button>
                        <button type="button" class="horo-wb-tab ${this.workbenchTab === 'stories' ? 'active' : ''}" onclick="window.SocialHoroscopeUI.setWorkbenchTab('stories')">
                            <i class="fa-solid fa-clock-rotate-left"></i> Storie (4)
                        </button>
                        <button type="button" class="horo-wb-tab ${this.workbenchTab === 'editor' ? 'active' : ''}" onclick="window.SocialHoroscopeUI.setWorkbenchTab('editor')">
                            <i class="fa-solid fa-pen-to-square"></i> Testi &amp; Verifica Fonti (12)
                        </button>
                    </div>

                    <div id="horo-workbench-body">${tabBodyHtml}</div>

                    <!-- Barra Approvazione & Invio in Coda Social -->
                    <div class="horo-approval-bar">
                        <div style="display:flex; flex-direction:column; gap:10px; flex:1 1 320px;">
                            <div class="social-check-group">
                                <label class="social-check-pill">
                                    <input type="checkbox" id="horo-chk-ig" checked>
                                    <i class="fa-brands fa-instagram" style="color:#c026d3;"></i> Instagram
                                </label>
                                <label class="social-check-pill">
                                    <input type="checkbox" id="horo-chk-fb" checked>
                                    <i class="fa-brands fa-facebook" style="color:#1d4ed8;"></i> Facebook
                                </label>
                                <label class="social-check-pill" style="font-weight:600;">
                                    <input type="checkbox" id="horo-chk-cleanup" checked>
                                    Pulisci Storage dopo pubblicazione
                                </label>
                            </div>
                            <label class="social-check-pill" style="background:#ffffff; border-color:#3730a3; color:#0f172a;">
                                <input type="checkbox" id="horo-chk-approve" ${isApproved ? 'checked' : ''}>
                                <span>Ho verificato testi, grafiche e fonti storiche: approvo questa edizione</span>
                            </label>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:8px; min-width:260px;">
                            <button type="button" id="btn-horo-schedule-edition" class="social-btn social-btn-success" ${(!isApproved || this.isScheduling || alreadyFull) ? 'disabled' : ''} onclick="window.SocialHoroscopeUI.scheduleSingleEdition('${this.escapeHtml(ed.id)}')">
                                <i class="fa-solid fa-calendar-check"></i> ${alreadyFull ? 'Già programmata (3/3)' : 'Programma in coda Social (3 slot)'}
                            </button>
                            ${alreadyFull ? `
                                <button type="button" class="social-btn social-btn-secondary" onclick="window.SocialUI.switchSubtab('queue')">
                                    <i class="fa-solid fa-list-check"></i> Vai alla Coda Social
                                </button>
                            ` : ''}
                        </div>

                        <div id="horo-sched-progress-wrap" class="horo-progress-wrap">
                            <div id="horo-sched-progress-bar" class="horo-progress-bar"></div>
                        </div>
                        <div id="horo-sched-progress-text" style="width:100%; font-size:0.82rem; color:#3730a3; font-weight:700;"></div>
                    </div>
                </div>
            `;

            this.bindWorkbenchEvents(ed);
            if (this.workbenchTab !== 'editor') {
                this.renderActiveCanvas();
            }
        },

        bindWorkbenchEvents: function (ed) {
            const pubDate = document.getElementById('horo-pub-date');
            const tP2 = document.getElementById('horo-time-p2');
            const tP1 = document.getElementById('horo-time-p1');
            const tSt = document.getElementById('horo-time-st');
            if (!ed.schedule) ed.schedule = { part2Time: '08:30', part1Time: '09:00', storiesTime: '09:30' };

            if (pubDate) pubDate.addEventListener('change', () => { ed.publishDate = pubDate.value; });
            if (tP2) tP2.addEventListener('change', () => { ed.schedule.part2Time = tP2.value; });
            if (tP1) tP1.addEventListener('change', () => { ed.schedule.part1Time = tP1.value; });
            if (tSt) tSt.addEventListener('change', () => { ed.schedule.storiesTime = tSt.value; });

            const capInput = document.getElementById('horo-caption-input');
            const capCounter = document.getElementById('horo-caption-counter');
            if (capInput && (this.workbenchTab === 'part1' || this.workbenchTab === 'part2')) {
                const key = this.workbenchTab;
                capInput.addEventListener('input', () => {
                    if (!ed.captions) ed.captions = {};
                    ed.captions[key] = capInput.value;
                    if (capCounter) capCounter.textContent = `${capInput.value.length} / 2200`;
                });
            }

            document.querySelectorAll('.horo-story-sign-sel').forEach(sel => {
                sel.addEventListener('change', () => {
                    const idx = Number(sel.getAttribute('data-story-slot'));
                    if (!Array.isArray(ed.storySigns)) ed.storySigns = ['ariete', 'bilancia', 'capricorno'];
                    ed.storySigns[idx] = sel.value;
                    this.render();
                });
            });

            const invHead = document.getElementById('horo-invite-headline');
            const invSub = document.getElementById('horo-invite-subline');
            if (invHead) invHead.addEventListener('input', () => { ed.storyInviteHeadline = invHead.value; if (this.previewIndex.stories === 3) this.renderActiveCanvas(); });
            if (invSub) invSub.addEventListener('input', () => { ed.storyInviteSubline = invSub.value; if (this.previewIndex.stories === 3) this.renderActiveCanvas(); });

            document.querySelectorAll('.horo-edit-body').forEach(ta => {
                ta.addEventListener('input', () => {
                    const sid = ta.getAttribute('data-sign-id');
                    const sign = (ed.signs || []).find(s => s.id === sid);
                    if (sign) {
                        sign.paragraphs = ta.value.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
                    }
                });
            });
            document.querySelectorAll('.horo-edit-hook').forEach(inp => {
                inp.addEventListener('input', () => {
                    const sid = inp.getAttribute('data-sign-id');
                    const sign = (ed.signs || []).find(s => s.id === sid);
                    if (sign) sign.storyHook = inp.value;
                });
            });
            document.querySelectorAll('.horo-edit-storybody').forEach(ta => {
                ta.addEventListener('input', () => {
                    const sid = ta.getAttribute('data-sign-id');
                    const sign = (ed.signs || []).find(s => s.id === sid);
                    if (sign) sign.storyBody = ta.value;
                });
            });
            document.querySelectorAll('.horo-edit-source').forEach(inp => {
                inp.addEventListener('input', () => {
                    const sid = inp.getAttribute('data-sign-id');
                    const sign = (ed.signs || []).find(s => s.id === sid);
                    if (sign) sign.source = inp.value;
                });
            });

            const chkApprove = document.getElementById('horo-chk-approve');
            const btnSched = document.getElementById('btn-horo-schedule-edition');
            if (chkApprove) {
                chkApprove.addEventListener('change', () => {
                    this.approvedMap[ed.id] = !!chkApprove.checked;
                    const linked = this.getEditionPostsMap(ed.id);
                    const alreadyFull = !!(linked.part1 && linked.part2 && linked.stories);
                    if (btnSched) {
                        btnSched.disabled = !chkApprove.checked || this.isScheduling || alreadyFull;
                    }
                });
            }
        },

        jumpToSignPreview: function (signId) {
            if (!window.SocialCanvasRenderer) return;
            const meta = window.SocialCanvasRenderer.getSignMeta(signId);
            const partTab = meta.part === 2 ? 'part2' : 'part1';
            const partSigns = window.SocialCanvasRenderer.ZODIAC_ORDER.filter(z => z.part === meta.part);
            const idx = partSigns.findIndex(z => z.id === meta.id);
            this.workbenchTab = partTab;
            this.previewIndex[partTab] = idx >= 0 ? idx + 1 : 0;
            this.render();
        },

        renderActiveCanvas: async function () {
            const frame = document.getElementById('horo-live-canvas-frame');
            const ed = this.selectedEditionId ? this.editionsById[this.selectedEditionId] : null;
            if (!frame || !ed || !window.SocialCanvasRenderer) return;

            const nonce = ++this._renderNonce;
            const tab = this.workbenchTab;
            const idx = this.previewIndex[tab] || 0;
            const signsMap = {};
            (ed.signs || []).forEach(s => { if (s && s.id) signsMap[s.id] = s; });

            try {
                let canvas = null;
                if (tab === 'part1' || tab === 'part2') {
                    const partNum = tab === 'part2' ? 2 : 1;
                    if (idx === 0) {
                        canvas = await window.SocialCanvasRenderer.renderHoroscopeCover(ed, partNum);
                    } else {
                        const partSigns = window.SocialCanvasRenderer.ZODIAC_ORDER.filter(z => z.part === partNum);
                        const meta = partSigns[idx - 1] || partSigns[0];
                        const sData = Object.assign({}, meta, signsMap[meta.id] || {});
                        canvas = await window.SocialCanvasRenderer.renderHoroscopeSignSlide(ed, sData);
                    }
                } else if (tab === 'stories') {
                    if (idx === 3) {
                        canvas = await window.SocialCanvasRenderer.renderHoroscopeStoryInvite(ed);
                    } else {
                        const storyIds = (Array.isArray(ed.storySigns) && ed.storySigns.length >= 3)
                            ? ed.storySigns.slice(0, 3)
                            : ['ariete', 'bilancia', 'capricorno'];
                        const sid = storyIds[idx] || storyIds[0];
                        const meta = window.SocialCanvasRenderer.getSignMeta(sid);
                        const sData = Object.assign({}, meta, signsMap[meta.id] || {});
                        canvas = await window.SocialCanvasRenderer.renderHoroscopeStorySign(ed, sData);
                    }
                }

                if (nonce !== this._renderNonce || !canvas) return;
                frame.innerHTML = '';
                frame.appendChild(canvas);
            } catch (err) {
                console.error('[SocialHoroscopeUI] Errore rendering anteprima Canvas:', err);
                if (nonce === this._renderNonce) {
                    frame.innerHTML = `<div style="padding:20px; color:#991b1b; font-weight:700; font-size:0.84rem;">Errore rendering: ${this.escapeHtml(err.message || String(err))}</div>`;
                }
            }
        },

        downloadCurrentSlide: async function () {
            const frame = document.getElementById('horo-live-canvas-frame');
            const canvas = frame ? frame.querySelector('canvas') : null;
            const ed = this.selectedEditionId ? this.editionsById[this.selectedEditionId] : null;
            if (!canvas || !ed || !window.SocialCanvasRenderer) return;
            try {
                const tab = this.workbenchTab;
                const idx = this.previewIndex[tab] || 0;
                const blob = await window.SocialCanvasRenderer.canvasToJpegBlob(canvas, 0.92);
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${ed.id}_${tab}_slide_${idx + 1}.jpg`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setTimeout(() => URL.revokeObjectURL(url), 1500);
            } catch (err) {
                this.showToast(`Errore esportazione JPEG: ${err.message || String(err)}`, true);
            }
        },

        buildScheduleIso: function (ymd, hhmm) {
            const safeDate = String(ymd || '').trim();
            const safeTime = String(hhmm || '09:00').trim();
            const parsed = new Date(`${safeDate}T${safeTime}`);
            if (isNaN(parsed.getTime())) {
                throw new Error(`Data/ora non valida: ${safeDate} ${safeTime}`);
            }
            return parsed.toISOString();
        },

        scheduleEditionCore: async function (ed, options, onProgress) {
            if (!window.SocialService || !window.SocialCanvasRenderer) {
                throw new Error('Servizi Social o motore Canvas non disponibili.');
            }
            const platforms = (options && Array.isArray(options.platforms) && options.platforms.length > 0)
                ? options.platforms
                : ['instagram', 'facebook'];
            const cleanup = options ? options.cleanup !== false : true;
            const linked = this.getEditionPostsMap(ed.id);
            const sched = Object.assign({ part2Time: '08:30', part1Time: '09:00', storiesTime: '09:30' }, ed.schedule || {});
            const pubDate = ed.publishDate;
            if (!pubDate) throw new Error(`Data di uscita mancante per ${ed.id}`);

            const report = (pct, text) => { if (typeof onProgress === 'function') onProgress(pct, text); };

            report(5, `Generazione 18 immagini JPEG per ${ed.periodLabel}...`);
            const assets = await window.SocialCanvasRenderer.buildEditionAssets(ed);

            let created = 0;

            if (!linked.part2) {
                report(20, `Caricamento Carosello Parte 2 (7 slide) su Storage...`);
                const mediaP2 = await window.SocialService.uploadMediaFiles(assets.part2Files);
                await window.SocialService.createPost({
                    title: `Oroscopo ${ed.periodLabel} — Parte 2 (Bilancia–Pesci)`,
                    format: 'carousel',
                    platforms: platforms,
                    caption: (ed.captions && ed.captions.part2) || '',
                    media: mediaP2,
                    scheduledAt: this.buildScheduleIso(pubDate, sched.part2Time),
                    cleanupStorageAfterPublish: cleanup,
                    category: 'oroscopo',
                    horoscopeEditionId: ed.id,
                    horoscopeSlot: 'part2',
                    status: 'scheduled'
                });
                created++;
            }

            if (!linked.part1) {
                report(55, `Caricamento Carosello Parte 1 (7 slide) su Storage...`);
                const mediaP1 = await window.SocialService.uploadMediaFiles(assets.part1Files);
                await window.SocialService.createPost({
                    title: `Oroscopo ${ed.periodLabel} — Parte 1 (Ariete–Vergine)`,
                    format: 'carousel',
                    platforms: platforms,
                    caption: (ed.captions && ed.captions.part1) || '',
                    media: mediaP1,
                    scheduledAt: this.buildScheduleIso(pubDate, sched.part1Time),
                    cleanupStorageAfterPublish: cleanup,
                    category: 'oroscopo',
                    horoscopeEditionId: ed.id,
                    horoscopeSlot: 'part1',
                    status: 'scheduled'
                });
                created++;
            }

            if (!linked.stories) {
                report(82, `Caricamento Sequenza 4 Storie su Storage...`);
                const mediaSt = await window.SocialService.uploadMediaFiles(assets.storyFiles);
                await window.SocialService.createPost({
                    title: `Oroscopo ${ed.periodLabel} — Sequenza 4 Storie`,
                    format: 'story',
                    platforms: platforms,
                    caption: '',
                    media: mediaSt,
                    scheduledAt: this.buildScheduleIso(pubDate, sched.storiesTime),
                    cleanupStorageAfterPublish: cleanup,
                    category: 'oroscopo',
                    horoscopeEditionId: ed.id,
                    horoscopeSlot: 'stories',
                    status: 'scheduled'
                });
                created++;
            }

            report(100, `Completato (${created} slot inseriti in coda Social).`);
            return created;
        },

        scheduleSingleEdition: async function (editionId) {
            if (this.isScheduling) return;
            const ed = this.editionsById[editionId];
            if (!ed) return;
            if (!this.approvedMap[ed.id]) {
                this.showToast('Spunta prima la casella di approvazione dopo aver verificato testi, grafiche e fonti.', true);
                return;
            }

            const useIg = document.getElementById('horo-chk-ig') ? !!document.getElementById('horo-chk-ig').checked : true;
            const useFb = document.getElementById('horo-chk-fb') ? !!document.getElementById('horo-chk-fb').checked : true;
            const cleanup = document.getElementById('horo-chk-cleanup') ? !!document.getElementById('horo-chk-cleanup').checked : true;
            const platforms = [];
            if (useIg) platforms.push('instagram');
            if (useFb) platforms.push('facebook');
            if (platforms.length === 0) {
                this.showToast('Seleziona almeno un canale (Instagram o Facebook).', true);
                return;
            }

            const ok = window.confirm(`Programmare in coda Social l'edizione "${ed.periodLabel}" (2 Caroselli + 1 Sequenza 4 Storie) per il ${this.formatItalianDate(ed.publishDate)} su ${platforms.join(' + ').toUpperCase()}?`);
            if (!ok) return;

            this.isScheduling = true;
            const btn = document.getElementById('btn-horo-schedule-edition');
            const pWrap = document.getElementById('horo-sched-progress-wrap');
            const pBar = document.getElementById('horo-sched-progress-bar');
            const pTxt = document.getElementById('horo-sched-progress-text');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Programmazione...';
            }
            if (pWrap) pWrap.style.display = 'block';

            try {
                const count = await this.scheduleEditionCore(ed, { platforms, cleanup }, (pct, txt) => {
                    if (pBar) pBar.style.width = `${pct}%`;
                    if (pTxt) pTxt.textContent = txt;
                });
                this.showToast(`Edizione ${ed.periodLabel} programmata (${count} slot aggiunti in coda Social)!`);
            } catch (err) {
                console.error('[SocialHoroscopeUI] Errore programmazione edizione:', err);
                this.showToast(`Errore programmazione: ${err && err.message ? err.message : String(err)}`, true);
            } finally {
                this.isScheduling = false;
                this.render();
            }
        },

        scheduleAllReadyForYear: async function () {
            if (this.isScheduling) return;
            const slots = buildYearSlots(this.selectedYear);
            const toSchedule = slots
                .map(s => this.editionsById[s.id])
                .filter(ed => {
                    if (!ed) return false;
                    const st = this.getEditionStatusMeta(ed.id);
                    return st.code === 'ready' || st.code === 'partial';
                });

            if (toSchedule.length === 0) {
                this.showToast('Nessuna nuova edizione pronta da programmare per questo anno.');
                return;
            }

            const ok = window.confirm(`Programmare in blocco ${toSchedule.length} edizioni pronte dell'Oroscopo ${this.selectedYear} su Instagram + Facebook (con pulizia automatica Storage)?`);
            if (!ok) return;

            this.isScheduling = true;
            const btn = document.getElementById('btn-horo-bulk-schedule');
            const pWrap = document.getElementById('horo-bulk-progress-wrap');
            const pBar = document.getElementById('horo-bulk-progress-bar');
            const pTxt = document.getElementById('horo-bulk-progress-text');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Programmazione in blocco...';
            }
            if (pWrap) pWrap.style.display = 'block';

            let doneEditions = 0;
            try {
                for (let i = 0; i < toSchedule.length; i++) {
                    const ed = toSchedule[i];
                    await this.scheduleEditionCore(ed, { platforms: ['instagram', 'facebook'], cleanup: true }, (pct, txt) => {
                        const globalPct = Math.round(((i + pct / 100) / toSchedule.length) * 100);
                        if (pBar) pBar.style.width = `${globalPct}%`;
                        if (pTxt) pTxt.textContent = `[${i + 1}/${toSchedule.length}] ${txt}`;
                    });
                    doneEditions++;
                }
                this.showToast(`Programmazione completata: ${doneEditions} edizioni inserite in coda Social!`);
            } catch (err) {
                console.error('[SocialHoroscopeUI] Errore programmazione in blocco:', err);
                this.showToast(`Errore durante il blocco (${doneEditions}/${toSchedule.length} completate): ${err && err.message ? err.message : String(err)}`, true);
            } finally {
                this.isScheduling = false;
                this.render();
            }
        }
    };

    window.SocialHoroscopeUI = SocialHoroscopeUI;
})();
