// js/dashboard/social-ui.js
// Interfaccia utente dedicata "Social (IG & FB)" nell'Hub Admin Prof. Memmo.
// Puramente additiva, stile coerente con l'Hub, WCAG AA ad alto contrasto.

(function () {
    'use strict';

    const FORMAT_META = {
        post: {
            label: 'Post (Foto)',
            icon: 'fa-image',
            accept: 'image/jpeg,image/png,image/webp',
            multiple: false,
            hint: 'Carica 1 immagine (JPG, PNG o WEBP). Pubblicabile su Instagram e Facebook con didascalia.'
        },
        carousel: {
            label: 'Carosello',
            icon: 'fa-images',
            accept: 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime',
            multiple: true,
            hint: 'Seleziona da 2 a 10 file (foto o video .mp4). Su Instagram e Facebook viene pubblicato come carosello/album.'
        },
        reel: {
            label: 'Reel (Video .mp4)',
            icon: 'fa-film',
            accept: 'video/mp4,video/quicktime',
            multiple: false,
            hint: 'Carica 1 video verticale 9:16 (.mp4 H.264 + audio AAC) con la musica già montata dentro il file.'
        },
        story: {
            label: 'Storia (1–10 foto/video)',
            icon: 'fa-clock-rotate-left',
            accept: 'video/mp4,video/quicktime,image/jpeg,image/png,image/webp',
            multiple: true,
            hint: 'Carica da 1 a 10 file verticali 9:16 (video .mp4 con musica o foto). Se selezioni più file, verranno pubblicati come Storie in sequenza esatta (#1, #2, ...) e puoi riordinarli o invertirli.'
        }
    };

    const STATUS_META = {
        scheduled: { label: 'Programmato', bg: '#dbeafe', color: '#1e40af', border: '#93c5fd', icon: 'fa-calendar-check' },
        draft: { label: 'Bozza', bg: '#f1f5f9', color: '#334155', border: '#cbd5e1', icon: 'fa-pen-to-square' },
        processing: { label: 'In elaborazione Meta', bg: '#fef3c7', color: '#92400e', border: '#fcd34d', icon: 'fa-spinner fa-spin' },
        published: { label: 'Pubblicato', bg: '#d1fae5', color: '#065f46', border: '#6ee7b7', icon: 'fa-circle-check' },
        failed: { label: 'Errore', bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', icon: 'fa-triangle-exclamation' }
    };

    const SocialUI = {
        posts: [],
        fantaReleases: [],
        fantaCalendarLive: false,
        fantaFilter: 'all',
        activeSubtab: 'publish',
        filterStatus: 'all',
        filterCategory: 'all',
        searchQuery: '',
        editingPostId: null,
        editingExistingMedia: [],
        removedExistingMedia: [],
        linkedFantaReleaseId: null,
        linkedFantaReleaseDate: null,
        selectedFiles: [],
        previewMediaItems: [],
        previewPlatform: 'instagram',
        previewSlideIndex: 0,
        objectUrls: [],
        isSaving: false,
        _hasInitialized: false,
        _unsubscribe: null,
        _unsubscribeFanta: null,

        init: function () {
            const root = document.getElementById('social-dashboard-root');
            if (!root) return;

            if (!this._hasInitialized) {
                this._hasInitialized = true;
                this.injectScopedStyles();
                this.renderShell();
                this.bindFormEvents();
                this.subscribePosts();
                this.subscribeFantaCalendar();
            } else {
                this.renderQueue();
                this.renderFantaCalendar();
                if (this.activeSubtab === 'calendar' && window.SocialCalendarUI && typeof window.SocialCalendarUI.render === 'function') {
                    window.SocialCalendarUI.render(this.posts);
                }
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

        formatDateTime: function (iso) {
            if (!iso) return 'Non programmata';
            try {
                const d = new Date(iso);
                if (isNaN(d.getTime())) return String(iso);
                return `${d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })} alle ${d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
            } catch (e) {
                return String(iso);
            }
        },

        toLocalDateTimeInputValue: function (iso) {
            if (!iso) return '';
            const d = new Date(iso);
            if (isNaN(d.getTime())) return '';
            const pad = n => String(n).padStart(2, '0');
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        },

        showToast: function (message, isError) {
            let toast = document.getElementById('social-hub-toast');
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'social-hub-toast';
                toast.style.cssText = 'position:fixed; bottom:84px; right:24px; background:#0f172a; color:#f8fafc; padding:12px 18px; border-radius:10px; font-size:0.86rem; font-weight:600; box-shadow:0 10px 25px rgba(15,23,42,0.28); z-index:10050; display:none; align-items:center; gap:8px; border:1px solid #334155; max-width:90vw;';
                document.body.appendChild(toast);
            }
            const icon = isError ? 'fa-circle-exclamation' : 'fa-check-circle';
            const color = isError ? '#f87171' : '#34d399';
            toast.innerHTML = `<i class="fa-solid ${icon}" style="color:${color};"></i> <span>${this.escapeHtml(message)}</span>`;
            toast.style.display = 'flex';
            clearTimeout(this._toastTimer);
            this._toastTimer = setTimeout(() => {
                toast.style.display = 'none';
            }, 4000);
        },

        injectScopedStyles: function () {
            if (document.getElementById('social-ui-scoped-styles')) return;
            const style = document.createElement('style');
            style.id = 'social-ui-scoped-styles';
            style.textContent = `
                #social-dashboard-root { box-sizing: border-box; width: 100%; max-width: 100%; overflow-x: hidden; padding-bottom: 48px; }
                #social-dashboard-root *, #social-dashboard-root *::before, #social-dashboard-root *::after { box-sizing: border-box; }
                .social-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; margin-bottom: 20px; }
                .social-layout-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
                .social-form-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 14px; }
                .social-field label { display: block; font-size: 0.85rem; font-weight: 700; color: #0f172a; margin-bottom: 6px; }
                .social-input, .social-select, .social-textarea { width: 100%; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 8px; font-size: 0.92rem; color: #0f172a; background: #ffffff; font-family: inherit; min-height: 44px; }
                .social-textarea { min-height: 110px; resize: vertical; line-height: 1.45; }
                .social-input:focus-visible, .social-select:focus-visible, .social-textarea:focus-visible, .social-btn:focus-visible, .social-filter-btn:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
                .social-check-group { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
                .social-check-pill { display: inline-flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 8px; border: 1px solid #94a3b8; background: #f8fafc; color: #0f172a; font-weight: 700; font-size: 0.88rem; cursor: pointer; min-height: 44px; user-select: none; }
                .social-check-pill input { width: 18px; height: 18px; accent-color: #1d4ed8; cursor: pointer; }
                .social-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 16px; border-radius: 8px; font-weight: 700; font-size: 0.88rem; cursor: pointer; border: 1px solid transparent; min-height: 44px; transition: background 0.15s ease, transform 0.1s ease; }
                .social-btn:active:not(:disabled) { transform: scale(0.98); }
                .social-btn:disabled { opacity: 0.55; cursor: not-allowed; }
                .social-btn-primary { background: #1d4ed8; color: #ffffff; }
                .social-btn-primary:hover:not(:disabled) { background: #1e40af; }
                .social-btn-success { background: #047857; color: #ffffff; }
                .social-btn-success:hover:not(:disabled) { background: #065f46; }
                .social-btn-secondary { background: #e2e8f0; color: #0f172a; border-color: #94a3b8; }
                .social-btn-secondary:hover:not(:disabled) { background: #cbd5e1; }
                .social-btn-danger { background: #b91c1c; color: #ffffff; }
                .social-btn-danger:hover:not(:disabled) { background: #991b1b; }
                .social-filter-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
                .social-filter-btn { padding: 8px 14px; border-radius: 999px; border: 1px solid #94a3b8; background: #ffffff; color: #1e293b; font-weight: 700; font-size: 0.82rem; cursor: pointer; min-height: 44px; }
                .social-filter-btn.active { background: #0f172a; color: #ffffff; border-color: #0f172a; }
                .social-subtab-bar { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 1px solid #cbd5e1; }
                .social-subtab-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 18px; border-radius: 10px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-weight: 800; font-size: 0.9rem; cursor: pointer; min-height: 44px; transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease; }
                .social-subtab-btn:hover { background: #f1f5f9; }
                .social-subtab-btn:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
                .social-subtab-btn.active { background: #1d4ed8; color: #ffffff; border-color: #1d4ed8; }
                .social-subtab-btn.active:hover { background: #1e40af; }
                .social-tab-count { display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px; font-size: 0.74rem; font-weight: 800; background: #e2e8f0; color: #0f172a; }
                .social-subtab-btn.active .social-tab-count { background: rgba(255,255,255,0.24); color: #ffffff; }
                .social-subtab-panel.hidden { display: none !important; }
                .social-preview-strip { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 10px; }
                .social-media-thumb { width: 84px; height: 84px; border-radius: 8px; overflow: hidden; border: 1px solid #cbd5e1; background: #0f172a; position: relative; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
                .social-media-thumb img, .social-media-thumb video { width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: cover; display: block; }
                .social-media-badge { position: absolute; bottom: 4px; right: 4px; background: rgba(15,23,42,0.88); color: #ffffff; font-size: 0.68rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; }
                .social-queue-card { display: flex; gap: 14px; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; padding: 16px; border: 1px solid #cbd5e1; border-radius: 10px; background: #ffffff; margin-bottom: 12px; }
                .social-queue-main { display: flex; gap: 14px; align-items: flex-start; flex: 1 1 320px; min-width: 0; }
                .social-queue-body { flex: 1 1 auto; min-width: 0; }
                .social-queue-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
                .social-badge { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; font-size: 0.76rem; font-weight: 700; border: 1px solid transparent; }
                .social-progress-wrap { margin-top: 10px; background: #e2e8f0; border-radius: 999px; height: 10px; overflow: hidden; display: none; }
                .social-progress-bar { height: 100%; width: 0%; background: #1d4ed8; transition: width 0.2s ease; }
                .social-fanta-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 12px; }
                .social-fanta-card { padding: 14px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
                .social-fanta-link-bar { display: none; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 14px; margin-bottom: 14px; border-radius: 8px; background: #eef2ff; border: 1px solid #a5b4fc; color: #312e81; font-size: 0.85rem; font-weight: 700; }
                .social-composer-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; align-items: start; }
                @media (min-width: 1060px) { .social-composer-grid { grid-template-columns: minmax(0, 1.4fr) minmax(300px, 380px); } }
                .social-thumb-card { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 6px; border: 1px solid #cbd5e1; border-radius: 10px; background: #f8fafc; width: 102px; flex-shrink: 0; }
                .social-thumb-controls { display: flex; gap: 4px; width: 100%; justify-content: space-between; }
                .social-mini-btn { flex: 1; min-height: 36px; min-width: 28px; padding: 4px; border-radius: 6px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-weight: 800; font-size: 0.78rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
                .social-mini-btn:hover:not(:disabled) { background: #e2e8f0; }
                .social-mini-btn:disabled { opacity: 0.35; cursor: not-allowed; }
                .social-mini-btn-del { color: #991b1b; border-color: #fca5a5; background: #fef2f2; }
                .social-mini-btn-del:hover:not(:disabled) { background: #fee2e2; }
                .social-media-order-badge { position: absolute; top: 4px; left: 4px; background: #1d4ed8; color: #ffffff; font-size: 0.68rem; font-weight: 800; padding: 2px 6px; border-radius: 4px; }
                .social-preview-panel { border: 1px solid #cbd5e1; border-radius: 14px; background: #f8fafc; padding: 14px; }
                .social-preview-tabs { display: flex; gap: 8px; margin-bottom: 12px; }
                .social-preview-tab { flex: 1; min-height: 44px; padding: 8px 12px; border-radius: 8px; border: 1px solid #94a3b8; background: #ffffff; color: #0f172a; font-weight: 700; font-size: 0.84rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
                .social-preview-tab.active { background: #0f172a; color: #ffffff; border-color: #0f172a; }
                .social-phone-card { border: 1px solid #cbd5e1; border-radius: 12px; background: #ffffff; overflow: hidden; box-shadow: 0 4px 14px rgba(15,23,42,0.08); }
                .social-phone-header { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
                .social-phone-avatar { width: 34px; height: 34px; border-radius: 50%; overflow: hidden; border: 1px solid #cbd5e1; background: #e2e8f0; flex-shrink: 0; }
                .social-phone-avatar img { width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: cover; display: block; }
                .social-phone-stage { position: relative; width: 100%; background: #0f172a; display: flex; align-items: center; justify-content: center; overflow: hidden; }
                .social-phone-stage.square { aspect-ratio: 1 / 1; max-height: 360px; }
                .social-phone-stage.vertical { aspect-ratio: 9 / 16; max-height: 440px; }
                .social-phone-stage img, .social-phone-stage video { width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: contain; display: block; background: #0f172a; }
                .social-carousel-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 36px; height: 36px; border-radius: 50%; border: none; background: rgba(15,23,42,0.82); color: #ffffff; font-size: 1rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; z-index: 2; }
                .social-carousel-arrow:hover { background: #0f172a; }
                .social-carousel-dots { display: flex; justify-content: center; gap: 6px; padding: 8px 0 4px 0; }
                .social-carousel-dot { width: 8px; height: 8px; border-radius: 50%; border: none; padding: 0; background: #cbd5e1; cursor: pointer; }
                .social-carousel-dot.active { background: #1d4ed8; transform: scale(1.2); }
                .social-phone-caption { padding: 10px 12px 12px 12px; font-size: 0.84rem; color: #0f172a; line-height: 1.45; white-space: pre-wrap; word-break: break-word; }
            `;
            document.head.appendChild(style);
        },

        renderShell: function () {
            const root = document.getElementById('social-dashboard-root');
            if (!root) return;

            root.innerHTML = `
                <div class="hub-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <h2 style="margin:0;"><i class="fa-solid fa-share-nodes" style="color:#db2777;"></i> Social (Instagram &amp; Facebook)</h2>
                    <button type="button" id="btn-social-test-meta" class="social-btn social-btn-secondary">
                        <i class="fa-solid fa-plug-circle-check"></i> Verifica connessione Meta
                    </button>
                </div>

                <div id="social-meta-status-banner" class="glass-panel" style="padding:14px 18px; margin-bottom:18px; display:none; border-left:4px solid #1d4ed8;"></div>
                <div id="social-fanta-drift-banner" class="glass-panel" style="padding:14px 18px; margin-bottom:16px; display:none; border-left:4px solid #d97706; background:#fffbeb; border-color:#fcd34d;"></div>

                <!-- Sotto-tab interne Social (7 tab pulite: Pubblicazione, Coda, Oroscopo, Storie, Reel, Post e Caroselli, Regole & Prompt) -->
                <div class="social-subtab-bar" id="social-subtab-bar" role="tablist" aria-label="Sezioni Social">
                    <button type="button" class="social-subtab-btn active" data-subtab="publish" role="tab" aria-selected="true" aria-controls="social-subtab-panel-publish">
                        <i class="fa-solid fa-calendar-plus"></i> Pubblicazione
                    </button>
                    <button type="button" class="social-subtab-btn" data-subtab="queue" role="tab" aria-selected="false" aria-controls="social-subtab-panel-queue">
                        <i class="fa-solid fa-list-check"></i> Coda <span class="social-tab-count" id="social-tab-count-queue">0</span>
                    </button>
                    <button type="button" class="social-subtab-btn" data-subtab="calendar" role="tab" aria-selected="false" aria-controls="social-subtab-panel-calendar">
                        <i class="fa-solid fa-calendar-days"></i> Calendario
                    </button>
                    <button type="button" class="social-subtab-btn" data-subtab="horoscope" role="tab" aria-selected="false" aria-controls="social-subtab-panel-horoscope">
                        <i class="fa-solid fa-moon"></i> Oroscopo
                    </button>
                    <button type="button" class="social-subtab-btn" data-subtab="stories" role="tab" aria-selected="false" aria-controls="social-subtab-panel-stories">
                        <i class="fa-solid fa-clock-rotate-left"></i> Storie <span class="social-tab-count" id="social-tab-count-stories">0</span>
                    </button>
                    <button type="button" class="social-subtab-btn" data-subtab="reels" role="tab" aria-selected="false" aria-controls="social-subtab-panel-reels">
                        <i class="fa-solid fa-film"></i> Reel <span class="social-tab-count" id="social-tab-count-reels">0</span>
                    </button>
                    <button type="button" class="social-subtab-btn" data-subtab="rubriche" role="tab" aria-selected="false" aria-controls="social-subtab-panel-rubriche">
                        <i class="fa-solid fa-images"></i> Post e Caroselli <span class="social-tab-count" id="social-tab-count-rubriche">0</span>
                    </button>
                    <button type="button" class="social-subtab-btn" data-subtab="rules" role="tab" aria-selected="false" aria-controls="social-subtab-panel-rules">
                        <i class="fa-solid fa-book-open"></i> Regole &amp; Prompt
                    </button>
                </div>

                <!-- TAB 1: PUBBLICAZIONE (Modulo Nuovo/Modifica + Anteprima Live + Calendario 18 Reel FantaLetteratura) -->
                <div id="social-subtab-panel-publish" class="social-subtab-panel" role="tabpanel">
                <div class="social-layout-grid">
                    <!-- Form Nuovo / Modifica Contenuto -->
                    <div class="glass-panel" style="padding:20px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                            <h3 id="social-form-heading" style="margin:0; color:#0f172a; font-size:1.1rem; font-weight:800;">
                                <i class="fa-solid fa-calendar-plus" style="color:#1d4ed8;"></i> Nuovo contenuto Social
                            </h3>
                            <button type="button" id="btn-social-cancel-edit" class="social-btn social-btn-secondary" style="display:none;">
                                <i class="fa-solid fa-xmark"></i> Annulla modifica
                            </button>
                        </div>

                        <div id="social-fanta-link-bar" class="social-fanta-link-bar">
                            <span id="social-fanta-link-label"></span>
                            <button type="button" id="btn-social-unlink-fanta" class="social-btn social-btn-secondary" style="padding:6px 12px; min-height:44px; font-size:0.8rem;">
                                <i class="fa-solid fa-link-slash"></i> Scollega
                            </button>
                        </div>

                        <div class="social-composer-grid">
                        <form id="social-post-form" novalidate>
                            <div class="social-form-row">
                                <div class="social-field">
                                    <label for="social-input-title">Titolo interno (opzionale)</label>
                                    <input type="text" id="social-input-title" class="social-input" maxlength="100" placeholder="Es. Reel Lancio FantaLetteratura #1">
                                </div>
                                <div class="social-field">
                                    <label for="social-input-format">Formato contenuto</label>
                                    <select id="social-input-format" class="social-select">
                                        <option value="post">Post (Foto singola)</option>
                                        <option value="carousel">Carosello (2–10 foto/video)</option>
                                        <option value="reel">Reel (Video .mp4 con musica)</option>
                                        <option value="story">Storia (1–10 foto o video .mp4 con musica)</option>
                                    </select>
                                </div>
                                <div class="social-field">
                                    <label for="social-input-schedule">Data e ora di pubblicazione</label>
                                    <input type="datetime-local" id="social-input-schedule" class="social-input">
                                </div>
                            </div>

                            <div class="social-form-row">
                                <div class="social-field">
                                    <label>Canali di pubblicazione</label>
                                    <div class="social-check-group">
                                        <label class="social-check-pill">
                                            <input type="checkbox" id="social-chk-ig" checked>
                                            <i class="fa-brands fa-instagram" style="color:#c026d3;"></i> Instagram
                                        </label>
                                        <label class="social-check-pill">
                                            <input type="checkbox" id="social-chk-fb" checked>
                                            <i class="fa-brands fa-facebook" style="color:#1d4ed8;"></i> Facebook (Pagina)
                                        </label>
                                    </div>
                                </div>
                                <div class="social-field">
                                    <label>Gestione spazio Firebase Storage</label>
                                    <div class="social-check-group">
                                        <label class="social-check-pill" style="font-weight:600;">
                                            <input type="checkbox" id="social-chk-cleanup" checked>
                                            Elimina il file da Storage dopo la pubblicazione confermata
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div class="social-field" style="margin-bottom:14px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                                    <label for="social-input-files" style="margin:0;">File media già pronti</label>
                                    <button type="button" id="btn-social-reverse-media" class="social-btn social-btn-secondary" style="display:none; padding:6px 12px; min-height:44px; font-size:0.8rem;">
                                        <i class="fa-solid fa-arrow-right-arrow-left"></i> Inverti ordine foto
                                    </button>
                                </div>
                                <input type="file" id="social-input-files" class="social-input" accept="image/jpeg,image/png,image/webp" style="padding:8px;">
                                <div id="social-format-hint" style="font-size:0.82rem; color:#334155; margin-top:6px;"></div>
                                <div id="social-media-preview" class="social-preview-strip"></div>
                                <div id="social-upload-progress-wrap" class="social-progress-wrap">
                                    <div id="social-upload-progress-bar" class="social-progress-bar"></div>
                                </div>
                                <div id="social-upload-progress-text" style="font-size:0.8rem; color:#1e40af; font-weight:700; margin-top:4px;"></div>
                            </div>

                            <div class="social-field" id="social-caption-wrapper" style="margin-bottom:16px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <label for="social-input-caption" style="margin-bottom:6px;">Descrizione / Didascalia</label>
                                    <span id="social-caption-counter" style="font-size:0.78rem; color:#475569; font-weight:600;">0 / 2200</span>
                                </div>
                                <textarea id="social-input-caption" class="social-textarea" maxlength="2200" placeholder="Incolla qui la descrizione e gli hashtag del post o del Reel..."></textarea>
                            </div>

                            <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                                <button type="submit" id="btn-social-save-scheduled" class="social-btn social-btn-primary">
                                    <i class="fa-solid fa-calendar-check"></i> Programma contenuto
                                </button>
                                <button type="button" id="btn-social-save-draft" class="social-btn social-btn-secondary">
                                    <i class="fa-solid fa-floppy-disk"></i> Salva come Bozza
                                </button>
                            </div>
                        </form>

                        <!-- Anteprima Live stile Instagram & Facebook -->
                        <div class="social-preview-panel" id="social-live-preview-panel">
                            <div style="font-size:0.82rem; font-weight:800; color:#334155; text-transform:uppercase; margin-bottom:10px;">
                                <i class="fa-solid fa-mobile-screen-button" style="color:#1d4ed8;"></i> Anteprima sui Social
                            </div>
                            <div class="social-preview-tabs" id="social-preview-tabs">
                                <button type="button" class="social-preview-tab active" data-preview-platform="instagram">
                                    <i class="fa-brands fa-instagram"></i> Instagram
                                </button>
                                <button type="button" class="social-preview-tab" data-preview-platform="facebook">
                                    <i class="fa-brands fa-facebook"></i> Facebook
                                </button>
                            </div>
                            <div id="social-live-preview-card"></div>
                        </div>
                        </div>
                    </div>

                    <!-- Calendario Uscite Reel FantaLetteratura (nascosto in Pubblicazione; monitoraggio disallineamenti attivo nel banner a comparsa) -->
                    <div id="social-fanta-calendar-panel" class="glass-panel" style="padding:20px; display:none;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:10px;">
                            <div>
                                <h3 style="margin:0; color:#0f172a; font-size:1.1rem; font-weight:800;">
                                    <i class="fa-solid fa-calendar-days" style="color:#6366f1;"></i> Calendario Reel FantaLetteratura
                                </h3>
                                <div id="social-fanta-subtitle" style="font-size:0.82rem; color:#475569; margin-top:4px;">
                                    Sincronizzato in sola lettura con il calendario di FantaLetteratura: clicca "Prepara Reel" per precompilare data e titolo e allegare il video .mp4.
                                </div>
                            </div>
                            <span id="social-fanta-progress-badge" class="social-badge" style="background:#eef2ff; color:#312e81; border-color:#a5b4fc;">0 / 18 Reel pronti</span>
                        </div>

                        <div class="social-filter-bar" id="social-fanta-filter-bar">
                            <button type="button" class="social-filter-btn active" data-fanta-filter="all">Tutte (18)</button>
                            <button type="button" class="social-filter-btn" data-fanta-filter="missing">Solo mancanti</button>
                            <button type="button" class="social-filter-btn" data-fanta-filter="seconde">Età Medievale e Moderna</button>
                            <button type="button" class="social-filter-btn" data-fanta-filter="terze_avanzato">Età Contemporanea &amp; Internazionali</button>
                        </div>

                        <div id="social-fanta-calendar-grid" class="social-fanta-grid">
                            <div style="padding:18px; color:#475569; font-size:0.88rem;">Caricamento uscite FantaLetteratura...</div>
                        </div>
                    </div>
                </div>
                </div>

                <!-- TAB 2: CODA COMPLETA (KPI + Ricerca + Filtri semplici + Elenco completo) -->
                <div id="social-subtab-panel-queue" class="social-subtab-panel hidden" role="tabpanel">
                    <div class="social-kpi-grid">
                        <div class="glass-panel" style="padding:16px; border-left:4px solid #1d4ed8;">
                            <div style="font-size:0.78rem; font-weight:700; color:#1e40af; text-transform:uppercase;">Programmati</div>
                            <div id="social-stat-scheduled" style="font-size:1.8rem; font-weight:800; color:#0f172a; margin-top:4px;">0</div>
                            <div style="font-size:0.75rem; color:#475569;">In coda automatica (senza limite 29gg)</div>
                        </div>
                        <div class="glass-panel" style="padding:16px; border-left:4px solid #d97706;">
                            <div style="font-size:0.78rem; font-weight:700; color:#92400e; text-transform:uppercase;">In elaborazione / Bozze</div>
                            <div id="social-stat-pending" style="font-size:1.8rem; font-weight:800; color:#0f172a; margin-top:4px;">0</div>
                            <div style="font-size:0.75rem; color:#475569;">Bozze salvate o video in codifica Meta</div>
                        </div>
                        <div class="glass-panel" style="padding:16px; border-left:4px solid #047857;">
                            <div style="font-size:0.78rem; font-weight:700; color:#065f46; text-transform:uppercase;">Pubblicati</div>
                            <div id="social-stat-published" style="font-size:1.8rem; font-weight:800; color:#065f46; margin-top:4px;">0</div>
                            <div style="font-size:0.75rem; color:#475569;">Usciti su IG / Facebook</div>
                        </div>
                        <div class="glass-panel" style="padding:16px; border-left:4px solid #b91c1c;">
                            <div style="font-size:0.78rem; font-weight:700; color:#991b1b; text-transform:uppercase;">Errori</div>
                            <div id="social-stat-failed" style="font-size:1.8rem; font-weight:800; color:#991b1b; margin-top:4px;">0</div>
                            <div style="font-size:0.75rem; color:#475569;">Da verificare o riprovare</div>
                        </div>
                    </div>

                    <div class="glass-panel" style="padding:20px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
                            <h3 style="margin:0; color:#0f172a; font-size:1.1rem; font-weight:800;">
                                <i class="fa-solid fa-list-check" style="color:#047857;"></i> Coda e Storico Pubblicazioni
                            </h3>
                            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                                <span id="social-queue-count" style="font-size:0.84rem; font-weight:700; color:#334155;">0 contenuti</span>
                                <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.switchSubtab('publish')">
                                    <i class="fa-solid fa-plus"></i> Nuova pubblicazione
                                </button>
                            </div>
                        </div>

                        <div style="margin-bottom:12px;">
                            <input type="search" id="social-queue-search" class="social-input" placeholder="Cerca per titolo o testo nella didascalia (es. Fantaletteratura, Oroscopo, Gennaio...)">
                        </div>

                        <div class="social-filter-bar" id="social-filter-bar" aria-label="Filtro stato">
                            <button type="button" class="social-filter-btn active" data-filter="all">Tutti</button>
                            <button type="button" class="social-filter-btn" data-filter="scheduled">Programmati</button>
                            <button type="button" class="social-filter-btn" data-filter="draft">Bozze</button>
                            <button type="button" class="social-filter-btn" data-filter="processing">In elaborazione</button>
                            <button type="button" class="social-filter-btn" data-filter="published">Pubblicati</button>
                            <button type="button" class="social-filter-btn" data-filter="failed">Errori</button>
                        </div>

                        <div class="social-filter-bar" id="social-category-filter-bar" aria-label="Filtro rubrica">
                            <button type="button" class="social-filter-btn active" data-cat-filter="all">Tutte le rubriche</button>
                            <button type="button" class="social-filter-btn" data-cat-filter="fanta"><i class="fa-solid fa-feather-pointed"></i> Fantaletteratura</button>
                            <button type="button" class="social-filter-btn" data-cat-filter="oroscopo"><i class="fa-solid fa-moon"></i> Oroscopo</button>
                            <button type="button" class="social-filter-btn" data-cat-filter="giochi"><i class="fa-solid fa-gamepad"></i> Portale &amp; Giochi</button>
                        </div>

                        <div id="social-queue-list">
                            <div style="padding:24px; text-align:center; color:#475569; font-size:0.9rem;">
                                Caricamento coda social...
                            </div>
                        </div>
                    </div>
                </div>

                <div id="social-subtab-panel-calendar" class="social-subtab-panel hidden" role="tabpanel"></div>

                <div id="social-subtab-panel-horoscope" class="social-subtab-panel hidden" role="tabpanel">
                    <div id="social-horoscope-root">
                        <div class="glass-panel" style="padding:28px; text-align:center;">
                            <i class="fa-solid fa-moon" style="font-size:2rem; color:#3730a3; margin-bottom:10px; display:block;"></i>
                            <h3 style="margin:0 0 8px 0; color:#0f172a; font-size:1.15rem; font-weight:800;">L'Oroscopo di Prof. Memmo</h3>
                            <p style="margin:0; color:#475569; font-size:0.9rem;">
                                Sezione predisposta e collegata alla coda Social. Il motore grafico e la gestione delle 24 uscite verranno attivati nei prossimi blocchi.
                            </p>
                        </div>
                    </div>
                </div>

                <div id="social-subtab-panel-stories" class="social-subtab-panel hidden" role="tabpanel"></div>
                <div id="social-subtab-panel-reels" class="social-subtab-panel hidden" role="tabpanel"></div>
                <div id="social-subtab-panel-rubriche" class="social-subtab-panel hidden" role="tabpanel"></div>
                <div id="social-subtab-panel-rules" class="social-subtab-panel hidden" role="tabpanel"></div>
            `;

            this.syncFormatControls();
        },

        switchSubtab: function (subtabId) {
            const validTabs = ['publish', 'queue', 'calendar', 'horoscope', 'stories', 'reels', 'rubriche', 'rules'];
            const target = validTabs.includes(subtabId) ? subtabId : 'publish';
            this.activeSubtab = target;

            const bar = document.getElementById('social-subtab-bar');
            if (bar) {
                bar.querySelectorAll('.social-subtab-btn').forEach(btn => {
                    const isActive = btn.getAttribute('data-subtab') === target;
                    btn.classList.toggle('active', isActive);
                    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
                });
            }

            validTabs.forEach(id => {
                const panel = document.getElementById(`social-subtab-panel-${id}`);
                if (panel) panel.classList.toggle('hidden', id !== target);
            });

            if (target === 'calendar' && window.SocialCalendarUI && typeof window.SocialCalendarUI.render === 'function') {
                window.SocialCalendarUI.render(this.posts);
            } else if (target === 'horoscope' && window.SocialHoroscopeUI && typeof window.SocialHoroscopeUI.init === 'function') {
                window.SocialHoroscopeUI.init(this.posts);
            } else if (['stories', 'reels', 'rubriche', 'rules'].includes(target) && window.SocialSectionsUI && typeof window.SocialSectionsUI.renderSubtab === 'function') {
                window.SocialSectionsUI.renderSubtab(target, this.posts);
            }
        },

        prefillNewContent: function (opts) {
            const cfg = opts || {};
            if (this.activeSubtab !== 'publish') {
                this.switchSubtab('publish');
            }
            this.resetForm();

            const titleEl = document.getElementById('social-input-title');
            const formatEl = document.getElementById('social-input-format');
            const schedEl = document.getElementById('social-input-schedule');
            const captionEl = document.getElementById('social-input-caption');

            if (formatEl && cfg.format) formatEl.value = cfg.format;
            if (titleEl && cfg.title) titleEl.value = String(cfg.title).slice(0, 100);
            if (schedEl && cfg.scheduleLocal) schedEl.value = cfg.scheduleLocal;
            if (captionEl && typeof cfg.caption === 'string') captionEl.value = cfg.caption;

            const chkIg = document.getElementById('social-chk-ig');
            const chkFb = document.getElementById('social-chk-fb');
            const chkCleanup = document.getElementById('social-chk-cleanup');
            if (chkIg) chkIg.checked = true;
            if (chkFb) chkFb.checked = true;
            if (chkCleanup) chkCleanup.checked = true;

            this.syncFormatControls();
            this.updateCaptionCounter();
            this.renderLiveSocialPreview();

            if (cfg.fileHint) {
                this.showToast(cfg.fileHint);
            } else {
                this.showToast('Modulo precompilato: allega il file media e conferma la programmazione.');
            }

            const formEl = document.getElementById('social-post-form');
            if (formEl) formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },

        bindFormEvents: function () {
            const formatSel = document.getElementById('social-input-format');
            const fileInput = document.getElementById('social-input-files');
            const captionEl = document.getElementById('social-input-caption');
            const form = document.getElementById('social-post-form');
            const btnDraft = document.getElementById('btn-social-save-draft');
            const btnCancelEdit = document.getElementById('btn-social-cancel-edit');
            const btnTestMeta = document.getElementById('btn-social-test-meta');
            const filterBar = document.getElementById('social-filter-bar');
            const catFilterBar = document.getElementById('social-category-filter-bar');
            const searchInput = document.getElementById('social-queue-search');
            const subtabBar = document.getElementById('social-subtab-bar');
            const fantaFilterBar = document.getElementById('social-fanta-filter-bar');
            const btnUnlinkFanta = document.getElementById('btn-social-unlink-fanta');
            const btnReverseMedia = document.getElementById('btn-social-reverse-media');
            const previewTabs = document.getElementById('social-preview-tabs');

            if (formatSel) {
                formatSel.addEventListener('change', () => {
                    this.syncFormatControls();
                    this.renderLiveSocialPreview();
                });
            }
            if (fileInput) {
                fileInput.addEventListener('change', (e) => {
                    const picked = Array.from(e.target.files || []);
                    if (picked.length === 0) return;
                    const fmt = (formatSel && formatSel.value) || 'post';
                    const isMulti = fmt === 'carousel' || fmt === 'story';
                    if (isMulti && this.selectedFiles.length > 0) {
                        this.selectedFiles = this.selectedFiles.concat(picked).slice(0, 10);
                    } else {
                        this.selectedFiles = isMulti ? picked.slice(0, 10) : [picked[0]];
                    }
                    this.previewSlideIndex = 0;
                    this.renderMediaPreview();
                });
            }
            if (btnReverseMedia) {
                btnReverseMedia.addEventListener('click', () => this.reverseMediaOrder());
            }
            if (previewTabs) {
                previewTabs.addEventListener('click', (e) => {
                    const btn = e.target.closest('.social-preview-tab');
                    if (!btn) return;
                    this.previewPlatform = btn.getAttribute('data-preview-platform') || 'instagram';
                    previewTabs.querySelectorAll('.social-preview-tab').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.renderLiveSocialPreview();
                });
            }
            if (captionEl) {
                captionEl.addEventListener('input', () => {
                    this.updateCaptionCounter();
                    this.renderLiveSocialPreview();
                });
            }
            if (form) {
                form.addEventListener('submit', (e) => {
                    e.preventDefault();
                    this.handleSave('scheduled');
                });
            }
            if (btnDraft) {
                btnDraft.addEventListener('click', () => this.handleSave('draft'));
            }
            if (btnCancelEdit) {
                btnCancelEdit.addEventListener('click', () => this.resetForm());
            }
            if (btnTestMeta) {
                btnTestMeta.addEventListener('click', () => this.handleTestMetaConnection());
            }
            if (filterBar) {
                filterBar.addEventListener('click', (e) => {
                    const btn = e.target.closest('.social-filter-btn');
                    if (!btn) return;
                    this.filterStatus = btn.getAttribute('data-filter') || 'all';
                    filterBar.querySelectorAll('.social-filter-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.renderQueue();
                });
            }
            if (searchInput) {
                searchInput.addEventListener('input', () => {
                    this.searchQuery = (searchInput.value || '').trim().toLowerCase();
                    this.renderQueue();
                });
            }
            if (catFilterBar) {
                catFilterBar.addEventListener('click', (e) => {
                    const btn = e.target.closest('.social-filter-btn');
                    if (!btn) return;
                    this.filterCategory = btn.getAttribute('data-cat-filter') || 'all';
                    catFilterBar.querySelectorAll('.social-filter-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.renderQueue();
                });
            }
            if (subtabBar) {
                subtabBar.addEventListener('click', (e) => {
                    const btn = e.target.closest('.social-subtab-btn');
                    if (!btn) return;
                    this.switchSubtab(btn.getAttribute('data-subtab') || 'queue');
                });
            }
            if (fantaFilterBar) {
                fantaFilterBar.addEventListener('click', (e) => {
                    const btn = e.target.closest('.social-filter-btn');
                    if (!btn) return;
                    this.fantaFilter = btn.getAttribute('data-fanta-filter') || 'all';
                    fantaFilterBar.querySelectorAll('.social-filter-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.renderFantaCalendar();
                });
            }
            if (btnUnlinkFanta) {
                btnUnlinkFanta.addEventListener('click', () => {
                    this.linkedFantaReleaseId = null;
                    this.linkedFantaReleaseDate = null;
                    this.updateFantaLinkBar();
                });
            }
        },

        syncFormatControls: function () {
            const formatSel = document.getElementById('social-input-format');
            const fileInput = document.getElementById('social-input-files');
            const hintEl = document.getElementById('social-format-hint');
            const captionWrap = document.getElementById('social-caption-wrapper');
            if (!formatSel || !fileInput) return;

            const fmt = formatSel.value || 'post';
            const meta = FORMAT_META[fmt] || FORMAT_META.post;
            fileInput.setAttribute('accept', meta.accept);
            fileInput.multiple = !!meta.multiple;
            if (hintEl) hintEl.textContent = meta.hint;
            if (captionWrap) {
                captionWrap.style.opacity = fmt === 'story' ? '0.65' : '1';
            }
            this.renderLiveSocialPreview();
        },

        updateCaptionCounter: function () {
            const captionEl = document.getElementById('social-input-caption');
            const counterEl = document.getElementById('social-caption-counter');
            if (captionEl && counterEl) {
                counterEl.textContent = `${captionEl.value.length} / 2200`;
            }
        },

        clearObjectUrls: function () {
            this.objectUrls.forEach(u => {
                try { URL.revokeObjectURL(u); } catch (e) {}
            });
            this.objectUrls = [];
        },

        moveMediaItem: function (index, delta) {
            const list = this.selectedFiles.length > 0 ? this.selectedFiles : this.editingExistingMedia;
            const target = index + delta;
            if (index < 0 || target < 0 || index >= list.length || target >= list.length) return;
            const tmp = list[index];
            list[index] = list[target];
            list[target] = tmp;
            this.previewSlideIndex = target;
            this.renderMediaPreview();
        },

        reverseMediaOrder: function () {
            const list = this.selectedFiles.length > 0 ? this.selectedFiles : this.editingExistingMedia;
            if (list.length < 2) return;
            list.reverse();
            this.previewSlideIndex = 0;
            this.renderMediaPreview();
            this.showToast('Ordine delle slide invertito!');
        },

        removeMediaItem: function (index) {
            if (this.selectedFiles.length > 0) {
                if (index < 0 || index >= this.selectedFiles.length) return;
                this.selectedFiles.splice(index, 1);
                if (this.selectedFiles.length === 0) {
                    const fi = document.getElementById('social-input-files');
                    if (fi) fi.value = '';
                }
            } else if (this.editingExistingMedia.length > 0) {
                if (index < 0 || index >= this.editingExistingMedia.length) return;
                const removed = this.editingExistingMedia.splice(index, 1)[0];
                if (removed && removed.storagePath) {
                    this.removedExistingMedia.push(removed);
                }
            }
            this.previewSlideIndex = Math.max(0, Math.min(this.previewSlideIndex, Math.max(0, (this.selectedFiles.length || this.editingExistingMedia.length) - 1)));
            this.renderMediaPreview();
        },

        setPreviewSlide: function (index) {
            const total = this.previewMediaItems.length;
            if (total === 0) return;
            this.previewSlideIndex = ((index % total) + total) % total;
            this.renderLiveSocialPreview();
        },

        formatCaptionPreviewHtml: function (rawText) {
            const escaped = this.escapeHtml(rawText || '');
            return escaped.replace(/(#[a-zA-Z0-9_À-ÿ]+)/g, '<span style="color:#1d4ed8; font-weight:600;">$1</span>');
        },

        renderMediaPreview: function () {
            const container = document.getElementById('social-media-preview');
            const btnReverse = document.getElementById('btn-social-reverse-media');
            if (!container) return;
            this.clearObjectUrls();

            const items = [];
            if (this.selectedFiles.length > 0) {
                this.selectedFiles.forEach(file => {
                    const objUrl = URL.createObjectURL(file);
                    this.objectUrls.push(objUrl);
                    const isVideo = (file.type || '').startsWith('video/') || /\.mp4$|\.mov$/i.test(file.name || '');
                    items.push({ url: objUrl, isVideo: isVideo, label: isVideo ? 'VIDEO' : 'FOTO', name: file.name });
                });
            } else if (this.editingExistingMedia.length > 0) {
                this.editingExistingMedia.forEach(m => {
                    const isVideo = m.mediaKind === 'video' || String(m.contentType || '').startsWith('video/');
                    items.push({ url: m.url, isVideo: isVideo, label: isVideo ? 'VIDEO' : 'FOTO', name: m.name || 'media' });
                });
            }

            this.previewMediaItems = items;
            if (this.previewSlideIndex >= items.length) {
                this.previewSlideIndex = Math.max(0, items.length - 1);
            }

            if (btnReverse) {
                btnReverse.style.display = items.length >= 2 ? 'inline-flex' : 'none';
            }

            if (items.length === 0) {
                container.innerHTML = '';
                this.renderLiveSocialPreview();
                return;
            }

            container.innerHTML = items.map((item, idx) => `
                <div class="social-thumb-card" title="${this.escapeHtml(item.name)}">
                    <div class="social-media-thumb" onclick="window.SocialUI.setPreviewSlide(${idx})" style="cursor:pointer; ${idx === this.previewSlideIndex ? 'border:2px solid #1d4ed8;' : ''}">
                        ${item.isVideo
                            ? `<video src="${this.escapeHtml(item.url)}" muted playsinline preload="metadata"></video>`
                            : `<img src="${this.escapeHtml(item.url)}" alt="${this.escapeHtml(item.name)}">`}
                        ${items.length > 1 ? `<span class="social-media-order-badge">#${idx + 1}</span>` : ''}
                        <span class="social-media-badge">${item.label}</span>
                    </div>
                    <div class="social-thumb-controls">
                        ${items.length > 1 ? `
                            <button type="button" class="social-mini-btn" title="Sposta prima" ${idx === 0 ? 'disabled' : ''} onclick="window.SocialUI.moveMediaItem(${idx}, -1)">&larr;</button>
                            <button type="button" class="social-mini-btn" title="Sposta dopo" ${idx === items.length - 1 ? 'disabled' : ''} onclick="window.SocialUI.moveMediaItem(${idx}, 1)">&rarr;</button>
                        ` : ''}
                        <button type="button" class="social-mini-btn social-mini-btn-del" title="Rimuovi file" onclick="window.SocialUI.removeMediaItem(${idx})">&times;</button>
                    </div>
                </div>
            `).join('');

            this.renderLiveSocialPreview();
        },

        renderLiveSocialPreview: function () {
            const cardEl = document.getElementById('social-live-preview-card');
            if (!cardEl) return;

            const formatEl = document.getElementById('social-input-format');
            const captionEl = document.getElementById('social-input-caption');
            const fmt = (formatEl && formatEl.value) || 'post';
            const caption = (captionEl && captionEl.value) || '';
            const platform = this.previewPlatform || 'instagram';
            const isVertical = fmt === 'reel' || fmt === 'story';
            const items = this.previewMediaItems || [];
            const total = items.length;
            const idx = total > 0 ? Math.min(this.previewSlideIndex, total - 1) : 0;
            const current = total > 0 ? items[idx] : null;

            const accountName = platform === 'instagram' ? 'profmemmo' : 'Prof. Memmo Games&Co';
            const subLabel = `${(FORMAT_META[fmt] || FORMAT_META.post).label} • ${platform === 'instagram' ? 'Instagram' : 'Facebook'}`;

            let stageContent = `
                <div style="padding:28px 18px; text-align:center; color:#cbd5e1; font-size:0.84rem;">
                    <i class="fa-regular fa-images" style="font-size:1.8rem; display:block; margin-bottom:8px; color:#94a3b8;"></i>
                    Carica una foto, un carosello o un video .mp4 per vedere l'anteprima qui.
                </div>
            `;

            if (current) {
                stageContent = current.isVideo
                    ? `<video src="${this.escapeHtml(current.url)}" controls playsinline preload="metadata"></video>`
                    : `<img src="${this.escapeHtml(current.url)}" alt="${this.escapeHtml(current.name)}">`;
            }

            const storyBarHtml = fmt === 'story'
                ? `<div style="position:absolute; top:8px; left:10px; right:10px; display:flex; gap:4px; z-index:2;">
                        ${Array.from({ length: Math.max(1, total) }).map((_, sIdx) => `
                            <div style="flex:1; height:3px; background:rgba(255,255,255,0.35); border-radius:4px; overflow:hidden;">
                                <div style="width:${sIdx < idx ? '100%' : (sIdx === idx ? '60%' : '0%')}; height:100%; background:#ffffff; border-radius:4px;"></div>
                            </div>
                        `).join('')}
                   </div>`
                : '';

            const carouselControlsHtml = total > 1
                ? `
                    <span style="position:absolute; top:10px; right:10px; background:rgba(15,23,42,0.84); color:#ffffff; font-size:0.74rem; font-weight:800; padding:3px 8px; border-radius:999px; z-index:2;">
                        ${idx + 1} / ${total}
                    </span>
                    <button type="button" class="social-carousel-arrow" style="left:8px;" aria-label="Slide precedente" onclick="window.SocialUI.setPreviewSlide(${idx - 1})">&lsaquo;</button>
                    <button type="button" class="social-carousel-arrow" style="right:8px;" aria-label="Slide successiva" onclick="window.SocialUI.setPreviewSlide(${idx + 1})">&rsaquo;</button>
                `
                : '';

            const dotsHtml = total > 1
                ? `<div class="social-carousel-dots">${items.map((_, i) => `<button type="button" class="social-carousel-dot ${i === idx ? 'active' : ''}" aria-label="Slide ${i + 1}" onclick="window.SocialUI.setPreviewSlide(${i})"></button>`).join('')}</div>`
                : '';

            const captionBody = fmt === 'story'
                ? `<div class="social-phone-caption" style="color:#475569; font-style:italic; font-size:0.78rem;">Le Storie mostrano solo il file verticale 9:16 (eventuale musica già inclusa nel video).</div>`
                : (caption.trim()
                    ? `<div class="social-phone-caption">${platform === 'instagram' ? `<strong>${this.escapeHtml(accountName)}</strong> ` : ''}${this.formatCaptionPreviewHtml(caption)}</div>`
                    : `<div class="social-phone-caption" style="color:#64748b; font-style:italic;">La tua descrizione apparirà qui in tempo reale...</div>`);

            const fbCaptionTop = (platform === 'facebook' && fmt !== 'story') ? captionBody : '';
            const igActionsRow = (platform === 'instagram' && fmt !== 'story')
                ? `<div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px 2px 12px; color:#0f172a; font-size:1.05rem;">
                        <div style="display:flex; gap:14px;"><i class="fa-regular fa-heart"></i><i class="fa-regular fa-comment"></i><i class="fa-regular fa-paper-plane"></i></div>
                        <i class="fa-regular fa-bookmark"></i>
                   </div>`
                : '';
            const bottomCaption = (platform === 'instagram' || fmt === 'story') ? captionBody : '';
            const fbFooterRow = (platform === 'facebook' && fmt !== 'story')
                ? `<div style="display:flex; justify-content:space-around; padding:8px 10px; border-top:1px solid #e2e8f0; color:#475569; font-size:0.78rem; font-weight:700;">
                        <span><i class="fa-regular fa-thumbs-up"></i> Mi piace</span>
                        <span><i class="fa-regular fa-comment"></i> Commenta</span>
                        <span><i class="fa-solid fa-share"></i> Condividi</span>
                   </div>`
                : '';

            cardEl.innerHTML = `
                <div class="social-phone-card">
                    <div class="social-phone-header">
                        <div class="social-phone-avatar">
                            <img src="favicon.png" alt="Prof. Memmo">
                        </div>
                        <div style="min-width:0;">
                            <div style="font-weight:800; color:#0f172a; font-size:0.86rem; line-height:1.2;">${this.escapeHtml(accountName)}</div>
                            <div style="font-size:0.73rem; color:#475569; font-weight:600;">${this.escapeHtml(subLabel)}</div>
                        </div>
                    </div>
                    ${fbCaptionTop}
                    <div class="social-phone-stage ${isVertical ? 'vertical' : 'square'}">
                        ${storyBarHtml}
                        ${stageContent}
                        ${carouselControlsHtml}
                    </div>
                    ${dotsHtml}
                    ${igActionsRow}
                    ${bottomCaption}
                    ${fbFooterRow}
                </div>
            `;
        },

        subscribePosts: function () {
            if (!window.SocialService) {
                const list = document.getElementById('social-queue-list');
                if (list) list.innerHTML = '<div style="padding:20px; color:#991b1b; font-weight:700;">SocialService non caricato.</div>';
                return;
            }
            if (this._unsubscribe) {
                try { this._unsubscribe(); } catch (e) {}
            }
            this._unsubscribe = window.SocialService.listenToPosts(
                posts => {
                    this.posts = posts || [];
                    this.updateStats();
                    this.renderQueue();
                    this.renderFantaCalendar();
                    if (window.SocialHoroscopeUI && typeof window.SocialHoroscopeUI.onSocialPostsUpdated === 'function') {
                        window.SocialHoroscopeUI.onSocialPostsUpdated(this.posts);
                    }
                    if (window.SocialSectionsUI && typeof window.SocialSectionsUI.onSocialPostsUpdated === 'function') {
                        window.SocialSectionsUI.onSocialPostsUpdated(this.posts);
                    }
                    if (window.SocialCalendarUI && typeof window.SocialCalendarUI.onSocialPostsUpdated === 'function') {
                        window.SocialCalendarUI.onSocialPostsUpdated(this.posts);
                    }
                },
                err => {
                    const list = document.getElementById('social-queue-list');
                    if (list) {
                        const msg = err && err.code === 'permission-denied'
                            ? 'Permessi Firestore non ancora deployati per la collection hub_social_posts (verranno attivati nel Blocco 4).'
                            : `Errore caricamento coda: ${this.escapeHtml(err && err.message ? err.message : String(err))}`;
                        list.innerHTML = `<div style="padding:18px; background:#fef3c7; color:#92400e; border:1px solid #fcd34d; border-radius:8px; font-weight:600;">${msg}</div>`;
                    }
                }
            );
        },

        updateStats: function () {
            const counts = { scheduled: 0, pending: 0, published: 0, failed: 0 };
            this.posts.forEach(p => {
                if (p.status === 'scheduled') counts.scheduled++;
                else if (p.status === 'draft' || p.status === 'processing') counts.pending++;
                else if (p.status === 'published') counts.published++;
                else if (p.status === 'failed') counts.failed++;
            });
            const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
            setTxt('social-stat-scheduled', counts.scheduled);
            setTxt('social-stat-pending', counts.pending);
            setTxt('social-stat-published', counts.published);
            setTxt('social-stat-failed', counts.failed);

            // Aggiorna contatori live sulle tab
            setTxt('social-tab-count-queue', this.posts.length);
            setTxt('social-tab-count-stories', this.posts.filter(p => p.format === 'story').length);
            setTxt('social-tab-count-reels', this.posts.filter(p => p.format === 'reel').length);
            setTxt('social-tab-count-rubriche', this.posts.filter(p => p.format === 'post' || p.format === 'carousel').length);
        },

        setFormBusy: function (busy, label) {
            this.isSaving = busy;
            const btnSched = document.getElementById('btn-social-save-scheduled');
            const btnDraft = document.getElementById('btn-social-save-draft');
            if (btnSched) {
                btnSched.disabled = busy;
                if (busy) {
                    btnSched.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${this.escapeHtml(label || 'Salvataggio...')}`;
                } else {
                    btnSched.innerHTML = this.editingPostId
                        ? '<i class="fa-solid fa-check"></i> Salva modifiche'
                        : '<i class="fa-solid fa-calendar-check"></i> Programma contenuto';
                }
            }
            if (btnDraft) btnDraft.disabled = busy;
        },

        handleSave: async function (targetStatus) {
            if (this.isSaving) return;

            const title = (document.getElementById('social-input-title').value || '').trim();
            const format = document.getElementById('social-input-format').value || 'post';
            const scheduleRaw = (document.getElementById('social-input-schedule').value || '').trim();
            const useIg = !!document.getElementById('social-chk-ig').checked;
            const useFb = !!document.getElementById('social-chk-fb').checked;
            const cleanup = !!document.getElementById('social-chk-cleanup').checked;
            const caption = (document.getElementById('social-input-caption').value || '').trim();

            const platforms = [];
            if (useIg) platforms.push('instagram');
            if (useFb) platforms.push('facebook');

            if (platforms.length === 0) {
                this.showToast('Seleziona almeno un canale (Instagram o Facebook).', true);
                return;
            }

            if (targetStatus === 'scheduled' && !scheduleRaw) {
                this.showToast('Imposta data e ora di pubblicazione oppure usa "Salva come Bozza".', true);
                return;
            }

            let scheduledAtIso = null;
            if (scheduleRaw) {
                const parsed = new Date(scheduleRaw);
                if (isNaN(parsed.getTime())) {
                    this.showToast('Data/ora non valida.', true);
                    return;
                }
                scheduledAtIso = parsed.toISOString();
            }

            const totalMediaCount = this.selectedFiles.length > 0 ? this.selectedFiles.length : this.editingExistingMedia.length;
            if (totalMediaCount === 0) {
                this.showToast('Carica almeno un file media (foto o video .mp4).', true);
                return;
            }
            if (format === 'carousel' && (totalMediaCount < 2 || totalMediaCount > 10)) {
                this.showToast('Il Carosello richiede da 2 a 10 file.', true);
                return;
            }
            if (format === 'story' && totalMediaCount > 10) {
                this.showToast('Una sequenza di Storie supporta al massimo 10 file.', true);
                return;
            }

            const progWrap = document.getElementById('social-upload-progress-wrap');
            const progBar = document.getElementById('social-upload-progress-bar');
            const progText = document.getElementById('social-upload-progress-text');

            this.setFormBusy(true, 'Caricamento media...');

            try {
                let finalMedia = this.editingExistingMedia.slice();
                let oldMediaToCleanup = this.removedExistingMedia.slice();

                if (this.selectedFiles.length > 0) {
                    if (progWrap) progWrap.style.display = 'block';
                    finalMedia = await window.SocialService.uploadMediaFiles(this.selectedFiles, info => {
                        if (progBar) progBar.style.width = `${info.percent}%`;
                        if (progText) progText.textContent = `Caricamento file ${info.index + 1}/${info.total}: ${info.fileName} (${info.percent}%)`;
                    });
                    if (this.editingPostId && this.editingExistingMedia.length > 0) {
                        oldMediaToCleanup = oldMediaToCleanup.concat(this.editingExistingMedia);
                    }
                }

                this.setFormBusy(true, 'Salvataggio su Firestore...');

                const payload = {
                    title: title || (caption ? caption.slice(0, 60) : `${(FORMAT_META[format] || FORMAT_META.post).label}`),
                    format: format,
                    platforms: platforms,
                    caption: caption,
                    media: finalMedia,
                    scheduledAt: scheduledAtIso,
                    cleanupStorageAfterPublish: cleanup,
                    fantaReleaseId: this.linkedFantaReleaseId || null,
                    fantaReleaseDate: this.linkedFantaReleaseDate || null,
                    status: targetStatus,
                    lastError: null
                };

                if (this.editingPostId) {
                    await window.SocialService.updatePost(this.editingPostId, payload);
                    if (oldMediaToCleanup.length > 0) {
                        await window.SocialService.deleteMediaFiles(oldMediaToCleanup);
                    }
                    this.showToast('Contenuto aggiornato con successo.');
                } else {
                    await window.SocialService.createPost(payload);
                    this.showToast(targetStatus === 'scheduled' ? 'Contenuto programmato in coda!' : 'Bozza salvata!');
                }

                this.resetForm();
            } catch (err) {
                console.error('[SocialUI] Errore salvataggio contenuto:', err);
                this.showToast(`Errore: ${err && err.message ? err.message : String(err)}`, true);
            } finally {
                if (progWrap) progWrap.style.display = 'none';
                if (progBar) progBar.style.width = '0%';
                if (progText) progText.textContent = '';
                this.setFormBusy(false);
            }
        },

        startEdit: function (postId) {
            const post = this.posts.find(p => p.id === postId);
            if (!post) return;
            if (this.activeSubtab !== 'publish') {
                this.switchSubtab('publish');
            }

            this.editingPostId = post.id;
            this.editingExistingMedia = Array.isArray(post.media) ? post.media.slice() : [];
            this.removedExistingMedia = [];
            this.previewSlideIndex = 0;
            this.linkedFantaReleaseId = post.fantaReleaseId || null;
            this.linkedFantaReleaseDate = post.fantaReleaseDate || null;
            this.selectedFiles = [];

            const fileInput = document.getElementById('social-input-files');
            if (fileInput) fileInput.value = '';

            document.getElementById('social-input-title').value = post.title || '';
            document.getElementById('social-input-format').value = post.format || 'post';
            document.getElementById('social-input-schedule').value = this.toLocalDateTimeInputValue(post.scheduledAt);
            document.getElementById('social-chk-ig').checked = Array.isArray(post.platforms) && post.platforms.includes('instagram');
            document.getElementById('social-chk-fb').checked = Array.isArray(post.platforms) && post.platforms.includes('facebook');
            document.getElementById('social-chk-cleanup').checked = post.cleanupStorageAfterPublish !== false;
            document.getElementById('social-input-caption').value = post.caption || '';

            const heading = document.getElementById('social-form-heading');
            if (heading) heading.innerHTML = '<i class="fa-solid fa-pen-to-square" style="color:#d97706;"></i> Modifica contenuto in coda';
            const btnCancel = document.getElementById('btn-social-cancel-edit');
            if (btnCancel) btnCancel.style.display = 'inline-flex';
            const btnSave = document.getElementById('btn-social-save-scheduled');
            if (btnSave) btnSave.innerHTML = '<i class="fa-solid fa-check"></i> Salva modifiche';

            this.syncFormatControls();
            this.updateCaptionCounter();
            this.renderMediaPreview();
            this.updateFantaLinkBar();

            const root = document.getElementById('social-dashboard-root');
            if (root) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },

        resetForm: function () {
            this.editingPostId = null;
            this.editingExistingMedia = [];
            this.removedExistingMedia = [];
            this.previewSlideIndex = 0;
            this.linkedFantaReleaseId = null;
            this.linkedFantaReleaseDate = null;
            this.selectedFiles = [];
            this.clearObjectUrls();

            const form = document.getElementById('social-post-form');
            if (form) form.reset();
            const chkIg = document.getElementById('social-chk-ig');
            const chkFb = document.getElementById('social-chk-fb');
            const chkCleanup = document.getElementById('social-chk-cleanup');
            if (chkIg) chkIg.checked = true;
            if (chkFb) chkFb.checked = true;
            if (chkCleanup) chkCleanup.checked = true;

            const heading = document.getElementById('social-form-heading');
            if (heading) heading.innerHTML = '<i class="fa-solid fa-calendar-plus" style="color:#1d4ed8;"></i> Nuovo contenuto Social';
            const btnCancel = document.getElementById('btn-social-cancel-edit');
            if (btnCancel) btnCancel.style.display = 'none';
            const btnSave = document.getElementById('btn-social-save-scheduled');
            if (btnSave) btnSave.innerHTML = '<i class="fa-solid fa-calendar-check"></i> Programma contenuto';

            this.syncFormatControls();
            this.updateCaptionCounter();
            this.renderMediaPreview();
            this.updateFantaLinkBar();
        },

        subscribeFantaCalendar: function () {
            if (!window.SocialService || !window.SocialService.listenToFantaCalendar) return;
            if (this._unsubscribeFanta) {
                try { this._unsubscribeFanta(); } catch (e) {}
            }
            this._unsubscribeFanta = window.SocialService.listenToFantaCalendar((releases, isLive) => {
                this.fantaReleases = releases || [];
                this.fantaCalendarLive = !!isLive;
                this.renderFantaCalendar();
            });
        },

        formatItalianDateOnly: function (ymd) {
            if (!ymd || String(ymd).length < 10) return ymd || 'n/d';
            const parts = String(ymd).slice(0, 10).split('-');
            if (parts.length !== 3) return ymd;
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        },

        updateFantaLinkBar: function () {
            const bar = document.getElementById('social-fanta-link-bar');
            const label = document.getElementById('social-fanta-link-label');
            if (!bar || !label) return;
            if (this.linkedFantaReleaseId) {
                const rel = this.fantaReleases.find(r => r.id === this.linkedFantaReleaseId);
                const desc = rel ? `${rel.groupTitle || rel.title} (${this.formatItalianDateOnly(rel.effectiveDate)})` : this.linkedFantaReleaseId;
                label.innerHTML = `<i class="fa-solid fa-link"></i> Collegato all'uscita FantaLetteratura: ${this.escapeHtml(desc)}`;
                bar.style.display = 'flex';
            } else {
                bar.style.display = 'none';
                label.textContent = '';
            }
        },

        prepareFantaReel: function (releaseId) {
            const rel = this.fantaReleases.find(r => r.id === releaseId);
            if (!rel) return;
            if (this.activeSubtab !== 'publish') {
                this.switchSubtab('publish');
            }

            const existingPost = this.posts.find(p => p.fantaReleaseId === releaseId);
            if (existingPost && existingPost.status !== 'published') {
                this.startEdit(existingPost.id);
                return;
            }

            this.resetForm();
            this.linkedFantaReleaseId = rel.id;
            this.linkedFantaReleaseDate = rel.effectiveDate || rel.date || null;

            const campShort = rel.mode === 'seconde' ? 'Età Medievale e Moderna' : 'Età Contemporanea & Internazionali';
            const titleEl = document.getElementById('social-input-title');
            const formatEl = document.getElementById('social-input-format');
            const schedEl = document.getElementById('social-input-schedule');

            if (titleEl) titleEl.value = `Reel FantaLetteratura (${campShort}) — ${rel.groupTitle || rel.id}`.slice(0, 100);
            if (formatEl) formatEl.value = 'reel';
            if (schedEl && rel.effectiveDate) schedEl.value = `${rel.effectiveDate}T09:00`;

            document.getElementById('social-chk-ig').checked = true;
            document.getElementById('social-chk-fb').checked = true;
            document.getElementById('social-chk-cleanup').checked = true;

            this.syncFormatControls();
            this.updateFantaLinkBar();
            this.showToast(`Modulo precompilato per ${rel.groupTitle || rel.id}: carica il video .mp4 e la descrizione.`);

            const formEl = document.getElementById('social-post-form');
            if (formEl) formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },

        realignFantaPostDate: async function (postId, newYmd, silent) {
            const post = this.posts.find(p => p.id === postId);
            if (!post || !newYmd) return false;
            const currentLocal = this.toLocalDateTimeInputValue(post.scheduledAt);
            const timePart = (currentLocal && currentLocal.includes('T')) ? currentLocal.split('T')[1] : '09:00';
            const updatedIso = new Date(`${newYmd}T${timePart}`).toISOString();
            try {
                await window.SocialService.updatePost(postId, {
                    scheduledAt: updatedIso,
                    fantaReleaseDate: newYmd
                });
                if (!silent) {
                    this.showToast(`Data del Reel riallineata al ${this.formatItalianDateOnly(newYmd)}.`);
                }
                return true;
            } catch (err) {
                if (!silent) {
                    this.showToast(`Errore riallineamento data: ${err && err.message ? err.message : String(err)}`, true);
                }
                return false;
            }
        },

        getFantaDriftedPosts: function () {
            const relById = {};
            (this.fantaReleases || []).forEach(rel => {
                if (rel && rel.id) relById[rel.id] = rel;
            });
            const drifted = [];
            (this.posts || []).forEach(post => {
                if (!post || !post.fantaReleaseId || post.status === 'published') return;
                const rel = relById[post.fantaReleaseId];
                if (!rel || !rel.effectiveDate) return;
                const postDateYmd = post.scheduledAt ? this.toLocalDateTimeInputValue(post.scheduledAt).slice(0, 10) : '';
                if (postDateYmd && postDateYmd !== rel.effectiveDate) {
                    drifted.push({ post, rel, postDateYmd, targetYmd: rel.effectiveDate });
                }
            });
            return drifted;
        },

        realignAllFantaDriftedPosts: async function (btnEl) {
            const drifted = this.getFantaDriftedPosts();
            if (drifted.length === 0) return;
            if (btnEl) {
                btnEl.disabled = true;
                btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Riallineamento...';
            }
            let okCount = 0;
            try {
                for (let i = 0; i < drifted.length; i++) {
                    const ok = await this.realignFantaPostDate(drifted[i].post.id, drifted[i].targetYmd, true);
                    if (ok) okCount++;
                }
                if (okCount === drifted.length) {
                    this.showToast(okCount === 1 ? '1 contenuto FantaLetteratura riallineato.' : `${okCount} contenuti FantaLetteratura riallineati.`);
                } else {
                    this.showToast(`Riallineati ${okCount} di ${drifted.length} contenuti.`, true);
                }
            } finally {
                if (btnEl) {
                    btnEl.disabled = false;
                    btnEl.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> Riallinea ora';
                }
            }
        },

        renderFantaDriftBanner: function () {
            const banner = document.getElementById('social-fanta-drift-banner');
            if (!banner) return;
            const drifted = this.getFantaDriftedPosts();
            if (drifted.length === 0) {
                banner.style.display = 'none';
                banner.innerHTML = '';
                return;
            }
            const itemsSummary = drifted.slice(0, 3).map(d =>
                `<strong>${this.escapeHtml(d.post.title || d.rel.groupTitle || d.rel.id)}</strong> (${this.escapeHtml(this.formatItalianDateOnly(d.postDateYmd))} &rarr; ${this.escapeHtml(this.formatItalianDateOnly(d.targetYmd))})`
            ).join(' &bull; ');
            const extraNote = drifted.length > 3 ? ` e altri ${drifted.length - 3}` : '';
            banner.style.display = 'block';
            banner.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div style="min-width:0; flex:1 1 280px;">
                        <div style="color:#92400e; font-weight:800; font-size:0.9rem; margin-bottom:4px;">
                            <i class="fa-solid fa-calendar-xmark"></i> ${drifted.length === 1 ? '1 girone FantaLetteratura ha cambiato data' : `${drifted.length} gironi FantaLetteratura hanno cambiato data`}
                        </div>
                        <div style="color:#0f172a; font-size:0.83rem; line-height:1.4;">
                            ${itemsSummary}${extraNote}
                        </div>
                    </div>
                    <button type="button" class="social-btn social-btn-primary" onclick="window.SocialUI.realignAllFantaDriftedPosts(this)">
                        <i class="fa-solid fa-arrows-rotate"></i> Riallinea ora (${drifted.length})
                    </button>
                </div>
            `;
        },

        renderFantaCalendar: function () {
            this.renderFantaDriftBanner();
            const grid = document.getElementById('social-fanta-calendar-grid');
            const badge = document.getElementById('social-fanta-progress-badge');
            const subtitle = document.getElementById('social-fanta-subtitle');
            if (!grid) return;

            const all = this.fantaReleases || [];
            const linkedMap = {};
            this.posts.forEach(p => {
                if (p.fantaReleaseId) linkedMap[p.fantaReleaseId] = p;
            });

            const readyCount = all.filter(r => !!linkedMap[r.id]).length;
            if (badge) {
                badge.textContent = `${readyCount} / ${all.length} Reel pronti`;
            }
            if (subtitle) {
                subtitle.textContent = this.fantaCalendarLive
                    ? 'Sincronizzato live con fanta_calendar/releases_config: le date riflettono anche eventuali spostamenti fatti su FantaLetteratura.'
                    : 'Elenco 18 uscite FantaLetteratura: clicca "Prepara Reel" per precompilare data e titolo e allegare il file .mp4.';
            }

            const filtered = all.filter(rel => {
                if (this.fantaFilter === 'missing') return !linkedMap[rel.id];
                if (this.fantaFilter === 'seconde') return rel.mode === 'seconde';
                if (this.fantaFilter === 'terze_avanzato') return rel.mode === 'terze_avanzato';
                return true;
            });

            if (filtered.length === 0) {
                grid.innerHTML = '<div style="padding:18px; color:#475569; font-size:0.88rem; grid-column:1/-1; text-align:center;">Nessuna uscita in questo filtro.</div>';
                return;
            }

            grid.innerHTML = filtered.map(rel => {
                const post = linkedMap[rel.id] || null;
                const isModerna = rel.mode === 'seconde';
                const campBg = isModerna ? '#e0f2fe' : '#f3e8ff';
                const campColor = isModerna ? '#075985' : '#6b21a8';
                const campLabel = isModerna ? 'Età Medievale e Moderna' : 'Età Contemporanea & Internazionali';

                const postDateYmd = post && post.scheduledAt ? this.toLocalDateTimeInputValue(post.scheduledAt).slice(0, 10) : '';
                const dateDrifted = !!(post && post.status !== 'published' && rel.effectiveDate && postDateYmd && postDateYmd !== rel.effectiveDate);

                let statusHtml = '<span class="social-badge" style="background:#fef3c7; color:#92400e; border-color:#fcd34d;"><i class="fa-regular fa-clock"></i> Reel mancante</span>';
                if (post) {
                    const st = STATUS_META[post.status] || STATUS_META.draft;
                    statusHtml = `<span class="social-badge" style="background:${st.bg}; color:${st.color}; border-color:${st.border};"><i class="fa-solid ${st.icon}"></i> ${st.label}</span>`;
                }

                const driftHtml = dateDrifted
                    ? `<div style="padding:8px 10px; border-radius:6px; background:#fff7ed; border:1px solid #fdba74; color:#9a3412; font-size:0.78rem; font-weight:700;">
                            <i class="fa-solid fa-calendar-xmark"></i> Data spostata su FantaLetteratura al ${this.escapeHtml(this.formatItalianDateOnly(rel.effectiveDate))} (Reel al ${this.escapeHtml(this.formatItalianDateOnly(postDateYmd))})
                       </div>`
                    : '';

                let actionsHtml = '';
                if (!post) {
                    actionsHtml = `
                        <button type="button" class="social-btn social-btn-primary" style="width:100%;" onclick="window.SocialUI.prepareFantaReel('${this.escapeHtml(rel.id)}')">
                            <i class="fa-solid fa-film"></i> Prepara Reel
                        </button>
                    `;
                } else if (post.status === 'published') {
                    actionsHtml = `
                        <div style="font-size:0.8rem; color:#065f46; font-weight:700;">
                            <i class="fa-solid fa-circle-check"></i> Già pubblicato
                        </div>
                    `;
                } else {
                    actionsHtml = `
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="social-btn social-btn-secondary" style="flex:1;" onclick="window.SocialUI.startEdit('${this.escapeHtml(post.id)}')">
                                <i class="fa-solid fa-pen"></i> Modifica Reel
                            </button>
                            ${dateDrifted ? `
                                <button type="button" class="social-btn social-btn-primary" style="flex:1;" onclick="window.SocialUI.realignFantaPostDate('${this.escapeHtml(post.id)}', '${this.escapeHtml(rel.effectiveDate)}')">
                                    <i class="fa-solid fa-arrows-rotate"></i> Riallinea data
                                </button>
                            ` : ''}
                        </div>
                    `;
                }

                return `
                    <div class="social-fanta-card">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
                                <span style="font-weight:800; color:#0f172a; font-size:0.9rem;">
                                    <i class="fa-regular fa-calendar"></i> ${this.escapeHtml(this.formatItalianDateOnly(rel.effectiveDate))}
                                </span>
                                ${statusHtml}
                            </div>
                            <div style="margin-bottom:6px;">
                                <span class="social-badge" style="background:${campBg}; color:${campColor};">${campLabel}</span>
                            </div>
                            <div style="font-weight:700; color:#0f172a; font-size:0.88rem; line-height:1.35;">
                                ${this.escapeHtml(rel.groupTitle || rel.title || rel.id)}
                            </div>
                            ${rel.isBlocked ? '<div style="margin-top:6px; font-size:0.76rem; color:#991b1b; font-weight:700;"><i class="fa-solid fa-lock"></i> Uscita bloccata su FantaLetteratura</div>' : ''}
                            ${driftHtml}
                        </div>
                        <div>${actionsHtml}</div>
                    </div>
                `;
            }).join('');
        },

        handleDelete: async function (postId) {
            const post = this.posts.find(p => p.id === postId);
            if (!post) return;
            const ok = window.confirm(`Eliminare "${post.title || 'questo contenuto'}" dalla coda${post.media && post.media.length ? ' (e i relativi file su Storage)' : ''}?`);
            if (!ok) return;

            try {
                await window.SocialService.deletePost(postId, post.media || []);
                if (this.editingPostId === postId) this.resetForm();
                this.showToast('Contenuto eliminato.');
            } catch (err) {
                console.error('[SocialUI] Errore eliminazione:', err);
                this.showToast(`Errore eliminazione: ${err && err.message ? err.message : String(err)}`, true);
            }
        },

        handlePublishNow: async function (postId, btnEl) {
            const post = this.posts.find(p => p.id === postId);
            if (!post) return;
            const ok = window.confirm(`Pubblicare ORA "${post.title || 'questo contenuto'}" su ${(post.platforms || []).join(' + ').toUpperCase()}?`);
            if (!ok) return;

            if (btnEl) {
                btnEl.disabled = true;
                btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Invio...';
            }

            try {
                const res = await window.SocialService.publishPostNow(postId);
                if (res && res.status === 'processing') {
                    this.showToast('Video inviato a Meta: in elaborazione, verrà finalizzato automaticamente.');
                } else if (res && res.ok) {
                    this.showToast('Pubblicazione completata con successo!');
                } else {
                    this.showToast((res && res.error) ? `Errore Meta: ${res.error}` : 'Risposta non valida dal server.', true);
                }
            } catch (err) {
                console.error('[SocialUI] Errore publishPostNow:', err);
                this.showToast(`Errore pubblicazione: ${err && err.message ? err.message : String(err)}`, true);
            } finally {
                if (btnEl) {
                    btnEl.disabled = false;
                    btnEl.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Pubblica ora';
                }
            }
        },

        handleTestMetaConnection: async function () {
            const btn = document.getElementById('btn-social-test-meta');
            const banner = document.getElementById('social-meta-status-banner');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifica...';
            }

            try {
                const res = await window.SocialService.testMetaConnection();
                if (banner) {
                    banner.style.display = 'block';
                    if (res && res.ok) {
                        banner.style.borderLeftColor = '#047857';
                        banner.style.background = '#ecfdf5';
                        banner.innerHTML = `
                            <div style="color:#065f46; font-weight:800; font-size:0.92rem;">
                                <i class="fa-solid fa-circle-check"></i> Connessione Meta attiva!
                            </div>
                            <div style="color:#0f172a; font-size:0.85rem; margin-top:4px;">
                                Pagina Facebook: <strong>${this.escapeHtml(res.fbPageName || res.fbPageId || 'OK')}</strong> &nbsp;|&nbsp;
                                Instagram: <strong>@${this.escapeHtml(res.igUsername || res.igAccountId || 'OK')}</strong>
                            </div>
                        `;
                    } else {
                        banner.style.borderLeftColor = '#b91c1c';
                        banner.style.background = '#fef2f2';
                        banner.innerHTML = `
                            <div style="color:#991b1b; font-weight:800; font-size:0.92rem;">
                                <i class="fa-solid fa-triangle-exclamation"></i> Connessione Meta non configurata o non valida
                            </div>
                            <div style="color:#0f172a; font-size:0.85rem; margin-top:4px;">
                                ${this.escapeHtml((res && res.error) || 'Verifica le credenziali Meta nelle Cloud Functions (Blocco 3 e 4).')}
                            </div>
                        `;
                    }
                }
            } catch (err) {
                if (banner) {
                    banner.style.display = 'block';
                    banner.style.borderLeftColor = '#d97706';
                    banner.style.background = '#fffbeb';
                    banner.innerHTML = `
                        <div style="color:#92400e; font-weight:800; font-size:0.92rem;">
                            <i class="fa-solid fa-circle-info"></i> Cloud Function Meta non ancora deployata
                        </div>
                        <div style="color:#0f172a; font-size:0.85rem; margin-top:4px;">
                            ${this.escapeHtml(err && err.message ? err.message : String(err))}
                        </div>
                    `;
                }
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '<i class="fa-solid fa-plug-circle-check"></i> Verifica connessione Meta';
                }
            }
        },

        classifyPostArea: function (post) {
            if (!post) return 'giochi';
            const title = String(post.title || '');
            const cat = String(post.category || '').toLowerCase();
            if (cat === 'oroscopo' || !!post.horoscopeEditionId || /oroscopo/i.test(title)) {
                return 'oroscopo';
            }
            if (!!post.fantaReleaseId || cat === 'fanta' || cat === 'fantaletteratura' || /fanta\s*letteratura/i.test(title)) {
                return 'fanta';
            }
            return 'giochi';
        },

        renderQueueCardHtml: function (post) {
            const st = STATUS_META[post.status] || STATUS_META.draft;
            const fmt = FORMAT_META[post.format] || FORMAT_META.post;
            const mediaArr = Array.isArray(post.media) ? post.media : [];
            const firstMedia = mediaArr[0] || null;
            const isVideo = firstMedia && (firstMedia.mediaKind === 'video' || String(firstMedia.contentType || '').startsWith('video/'));

            const videoPreviewUrl = (firstMedia && firstMedia.url)
                ? (firstMedia.url.includes('#') ? firstMedia.url : `${firstMedia.url}#t=0.5`)
                : '';

            const thumbHtml = firstMedia && firstMedia.url
                ? `<div class="social-media-thumb">
                        ${isVideo
                            ? `<video src="${this.escapeHtml(videoPreviewUrl)}" muted playsinline preload="metadata"></video>`
                            : `<img src="${this.escapeHtml(firstMedia.url)}" alt="${this.escapeHtml(post.title || 'media')}" loading="lazy">`}
                        <span class="social-media-badge">${mediaArr.length > 1 ? `${mediaArr.length} FILE` : (isVideo ? 'VIDEO' : 'FOTO')}</span>
                   </div>`
                : `<div class="social-media-thumb" style="background:#e2e8f0; color:#475569;">
                        <i class="fa-solid ${fmt.icon}" style="font-size:1.4rem;"></i>
                   </div>`;

            const platformsHtml = (Array.isArray(post.platforms) ? post.platforms : []).map(pl => {
                if (pl === 'instagram') {
                    return '<span class="social-badge" style="background:#fae8ff; color:#86198f; border-color:#e879f9;"><i class="fa-brands fa-instagram"></i> IG</span>';
                }
                return '<span class="social-badge" style="background:#dbeafe; color:#1e40af; border-color:#93c5fd;"><i class="fa-brands fa-facebook"></i> FB</span>';
            }).join(' ');

            const canEditOrPublish = post.status === 'draft' || post.status === 'scheduled' || post.status === 'failed';
            const errorHtml = post.lastError
                ? `<div style="margin-top:8px; padding:8px 10px; background:#fef2f2; border:1px solid #fca5a5; border-radius:6px; color:#991b1b; font-size:0.8rem; font-weight:600; word-break:break-word;">
                        <i class="fa-solid fa-circle-exclamation"></i> ${this.escapeHtml(post.lastError)}
                   </div>`
                : '';

            const storageCleanedNote = post.publishResult && post.publishResult.storageCleaned
                ? ' &bull; <span style="color:#065f46; font-weight:700;">Storage pulito</span>'
                : '';

            const area = this.classifyPostArea(post);
            const areaBadgeHtml = area === 'oroscopo'
                ? '<span class="social-badge" style="background:#eef2ff; color:#3730a3; border-color:#c7d2fe;"><i class="fa-solid fa-moon"></i> Oroscopo</span>'
                : (area === 'fanta'
                    ? '<span class="social-badge" style="background:#fef3c7; color:#92400e; border-color:#fcd34d;"><i class="fa-solid fa-feather-pointed"></i> Fantaletteratura</span>'
                    : '<span class="social-badge" style="background:#ecfdf5; color:#065f46; border-color:#a7f3d0;"><i class="fa-solid fa-gamepad"></i> Portale &amp; Giochi</span>');

            return `
                <div class="social-queue-card">
                    <div class="social-queue-main">
                        ${thumbHtml}
                        <div class="social-queue-body">
                            <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center; margin-bottom:6px;">
                                <span class="social-badge" style="background:${st.bg}; color:${st.color}; border-color:${st.border};">
                                    <i class="fa-solid ${st.icon}"></i> ${st.label}
                                </span>
                                <span class="social-badge" style="background:#f1f5f9; color:#0f172a; border-color:#cbd5e1;">
                                    <i class="fa-solid ${fmt.icon}"></i> ${fmt.label}
                                </span>
                                ${areaBadgeHtml}
                                ${platformsHtml}
                            </div>
                            <div style="font-weight:800; color:#0f172a; font-size:0.98rem; margin-bottom:4px; word-break:break-word;">
                                ${this.escapeHtml(post.title || fmt.label)}
                            </div>
                            ${post.caption
                                ? `<div style="font-size:0.86rem; color:#334155; margin-bottom:6px; white-space:pre-line; max-height:64px; overflow:hidden; word-break:break-word;">${this.escapeHtml(post.caption)}</div>`
                                : ''}
                            <div style="font-size:0.8rem; color:#475569; font-weight:600;">
                                <i class="fa-regular fa-clock"></i> ${this.escapeHtml(this.formatDateTime(post.scheduledAt))}${storageCleanedNote}
                            </div>
                            ${errorHtml}
                        </div>
                    </div>
                    <div class="social-queue-actions">
                        ${canEditOrPublish ? `
                            <button type="button" class="social-btn social-btn-success" onclick="window.SocialUI.handlePublishNow('${this.escapeHtml(post.id)}', this)">
                                <i class="fa-solid fa-paper-plane"></i> Pubblica ora
                            </button>
                            <button type="button" class="social-btn social-btn-secondary" onclick="window.SocialUI.startEdit('${this.escapeHtml(post.id)}')">
                                <i class="fa-solid fa-pen"></i> Modifica
                            </button>
                        ` : ''}
                        <button type="button" class="social-btn social-btn-danger" onclick="window.SocialUI.handleDelete('${this.escapeHtml(post.id)}')">
                            <i class="fa-solid fa-trash"></i> Elimina
                        </button>
                    </div>
                </div>
            `;
        },

        renderQueue: function () {
            const listEl = document.getElementById('social-queue-list');
            const countEl = document.getElementById('social-queue-count');
            if (!listEl) return;

            const q = this.searchQuery || '';
            const filtered = this.posts.filter(p => {
                if (this.filterStatus !== 'all' && p.status !== this.filterStatus) return false;
                const area = this.classifyPostArea(p);
                if (this.filterCategory === 'oroscopo' && area !== 'oroscopo') return false;
                if (this.filterCategory === 'fanta' && area !== 'fanta') return false;
                if (this.filterCategory === 'giochi' && area !== 'giochi') return false;
                if (q) {
                    const hay = `${p.title || ''} ${p.caption || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });

            if (countEl) {
                countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'contenuto' : 'contenuti'}`;
            }

            if (filtered.length === 0) {
                listEl.innerHTML = `
                    <div style="padding:28px; text-align:center; color:#475569; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; font-size:0.92rem;">
                        <i class="fa-solid fa-calendar-days" style="font-size:1.5rem; color:#64748b; margin-bottom:8px; display:block;"></i>
                        Nessun contenuto in questa vista con i filtri selezionati.
                    </div>
                `;
                return;
            }

            listEl.innerHTML = filtered.map(post => this.renderQueueCardHtml(post)).join('');
        }
    };

    window.SocialUI = SocialUI;
})();
