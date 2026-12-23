// --- Social Service (Instagram & Facebook) ---
// Modulo isolato per la gestione della coda social su Firestore (hub_social_posts),
// upload/pulizia media su Firebase Storage (social-media/) e chiamate alle Cloud Functions Meta.

(function () {
    const COLLECTION_NAME = 'hub_social_posts';
    const STORAGE_PREFIX = 'social-media';

    // Fallback sola lettura delle 18 uscite base (i dati/override live di Firestore fanta_calendar/releases_config hanno sempre priorità)
    const FANTA_FALLBACK_RELEASES = [
        { id: 'rel_1', date: '2027-01-19', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 1, groupTitle: 'Gruppo 1: Le Origini' },
        { id: 'rel_2', date: '2027-01-26', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 1, groupTitle: 'Gruppo 1: Neoclassicismo e Primo Romanticismo / Settecento e Alba Ottocento' },
        { id: 'rel_3', date: '2027-02-02', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 2, groupTitle: 'Gruppo 2: La Poesia del Duecento' },
        { id: 'rel_4', date: '2027-02-09', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 2, groupTitle: 'Gruppo 2: Ottocento Risorgimentale / Romanticismo e Realismo' },
        { id: 'rel_5', date: '2027-02-16', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 3, groupTitle: 'Gruppo 3: Il Dolce Stil Novo e le Origini Toscane' },
        { id: 'rel_6', date: '2027-02-23', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 3, groupTitle: 'Gruppo 3: Verismo e Decadentismo / Metà Ottocento' },
        { id: 'rel_7', date: '2027-03-02', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 4, groupTitle: 'Gruppo 4: Il Trecento Letterario' },
        { id: 'rel_8', date: '2027-03-09', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 4, groupTitle: 'Gruppo 4: Primo Novecento e Avanguardie / Fine Ottocento' },
        { id: 'rel_9', date: '2027-03-16', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 5, groupTitle: "Gruppo 5: L'Umanesimo e il Primo Rinascimento" },
        { id: 'rel_10', date: '2027-03-23', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 5, groupTitle: 'Gruppo 5: La Grande Poesia del Novecento / Modernismo' },
        { id: 'rel_11', date: '2027-04-06', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 6, groupTitle: 'Gruppo 6: Il Pieno Rinascimento' },
        { id: 'rel_12', date: '2027-04-13', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 6, groupTitle: "Gruppo 6: La Prosa tra le Due Guerre / Anni '80 Ottocento" },
        { id: 'rel_13', date: '2027-04-20', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 7, groupTitle: 'Gruppo 7: La Controriforma e la Scienza' },
        { id: 'rel_14', date: '2027-04-27', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 7, groupTitle: 'Gruppo 7: Il Secondo Dopoguerra / Generazione Primo Novecento' },
        { id: 'rel_15', date: '2027-05-04', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 8, groupTitle: "Gruppo 8: L'Illuminismo e la Poesia" },
        { id: 'rel_16', date: '2027-05-11', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 8, groupTitle: 'Gruppo 8: Il Neorealismo e Calvino / Anni Dieci e Venti' },
        { id: 'rel_17', date: '2027-05-18', title: 'Reel Fantaletteratura Campionato Età Medievale e Moderna', mode: 'seconde', groupNumber: 9, groupTitle: "Gruppo 9: L'Illuminismo Civile" },
        { id: 'rel_18', date: '2027-05-25', title: 'Reel Fantaletteratura Campionato Età Contemporanea & Internazionali', mode: 'terze_avanzato', groupNumber: 9, groupTitle: 'Gruppo 9: Verso il Tardo Novecento / Dal Secondo Novecento a Oggi' }
    ];

    function sanitizePayload(obj) {
        const clean = {};
        Object.keys(obj || {}).forEach(key => {
            const val = obj[key];
            if (val !== undefined) {
                clean[key] = val;
            }
        });
        return clean;
    }

    function sanitizeFilename(name) {
        const base = String(name || 'media').trim();
        return base
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9._-]/g, '_')
            .replace(/_+/g, '_')
            .slice(0, 90);
    }

    function detectMediaKind(file) {
        const type = String((file && file.type) || '').toLowerCase();
        const name = String((file && file.name) || '').toLowerCase();
        if (type.startsWith('video/') || name.endsWith('.mp4') || name.endsWith('.mov')) {
            return 'video';
        }
        return 'image';
    }

    const SocialService = {
        COLLECTION_NAME: COLLECTION_NAME,
        STORAGE_PREFIX: STORAGE_PREFIX,

        getDb: function () {
            return (window.fbDb && window.fbDb.hub) || window.db || null;
        },

        getCurrentUid: function () {
            const auth = window.fbAuth || window.auth || (window.firebase && window.firebase.auth ? window.firebase.auth() : null);
            return (auth && auth.currentUser && auth.currentUser.uid) ? auth.currentUser.uid : null;
        },

        /**
         * Ascolta in tempo reale la coda dei contenuti social (ordinamento client-side senza indici compositi)
         */
        listenToPosts: function (callback, onError) {
            const db = this.getDb();
            if (!db) {
                if (typeof onError === 'function') onError(new Error('Database Firestore Hub non inizializzato.'));
                return null;
            }

            return db.collection(COLLECTION_NAME).onSnapshot(
                snapshot => {
                    const posts = [];
                    snapshot.forEach(doc => {
                        posts.push(Object.assign({ id: doc.id }, doc.data()));
                    });
                    posts.sort((a, b) => {
                        const tA = Number(a.scheduledAtMs || 0) || (a.createdAt ? Date.parse(a.createdAt) : 0);
                        const tB = Number(b.scheduledAtMs || 0) || (b.createdAt ? Date.parse(b.createdAt) : 0);
                        return tB - tA;
                    });
                    if (typeof callback === 'function') callback(posts);
                },
                err => {
                    console.error('[SocialService] Errore ascolto hub_social_posts:', err);
                    if (typeof onError === 'function') onError(err);
                }
            );
        },

        /**
         * Carica uno o più file media su Firebase Storage nella cartella dedicata social-media/
         */
        uploadMediaFiles: async function (files, onProgress) {
            if (!window.firebase || !window.firebase.storage) {
                throw new Error('Firebase Storage non disponibile nell\'Hub.');
            }
            const fileArray = Array.from(files || []);
            if (fileArray.length === 0) {
                throw new Error('Nessun file selezionato.');
            }

            const storageRef = window.firebase.storage().ref();
            const uploaded = [];

            for (let i = 0; i < fileArray.length; i++) {
                const file = fileArray[i];
                const mediaKind = detectMediaKind(file);
                const safeName = sanitizeFilename(file.name);
                const storagePath = `${STORAGE_PREFIX}/${Date.now()}_${i}_${safeName}`;
                const fileRef = storageRef.child(storagePath);

                const metadata = {
                    contentType: file.type || (mediaKind === 'video' ? 'video/mp4' : 'image/jpeg')
                };

                await new Promise((resolve, reject) => {
                    const uploadTask = fileRef.put(file, metadata);
                    uploadTask.on(
                        'state_changed',
                        snap => {
                            if (typeof onProgress === 'function' && snap.totalBytes > 0) {
                                const filePct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
                                onProgress({
                                    index: i,
                                    total: fileArray.length,
                                    fileName: file.name,
                                    percent: filePct
                                });
                            }
                        },
                        err => reject(err),
                        () => resolve()
                    );
                });

                const url = await fileRef.getDownloadURL();
                uploaded.push({
                    url: url,
                    storagePath: storagePath,
                    name: file.name || safeName,
                    contentType: metadata.contentType,
                    size: Number(file.size || 0),
                    mediaKind: mediaKind
                });
            }

            return uploaded;
        },

        /**
         * Elimina da Firebase Storage i file associati a un post (best-effort)
         */
        deleteMediaFiles: async function (mediaList) {
            if (!window.firebase || !window.firebase.storage) return;
            const list = Array.isArray(mediaList) ? mediaList : [];
            const storageRef = window.firebase.storage().ref();

            for (let i = 0; i < list.length; i++) {
                const item = list[i];
                if (!item || !item.storagePath) continue;
                try {
                    await storageRef.child(item.storagePath).delete();
                } catch (err) {
                    if (!err || err.code !== 'storage/object-not-found') {
                        console.warn('[SocialService] Avviso pulizia Storage:', item.storagePath, err);
                    }
                }
            }
        },

        /**
         * Crea un nuovo elemento nella coda social su Firestore
         */
        createPost: async function (postData) {
            const db = this.getDb();
            if (!db) throw new Error('Database Firestore Hub non inizializzato.');

            const nowIso = new Date().toISOString();
            const scheduledIso = postData.scheduledAt || null;
            const scheduledMs = scheduledIso ? Date.parse(scheduledIso) : null;

            const payload = sanitizePayload({
                title: String(postData.title || '').trim(),
                format: postData.format || 'post',
                platforms: Array.isArray(postData.platforms) ? postData.platforms : ['instagram', 'facebook'],
                caption: String(postData.caption || ''),
                media: Array.isArray(postData.media) ? postData.media : [],
                scheduledAt: scheduledIso,
                scheduledAtMs: Number.isFinite(scheduledMs) ? scheduledMs : null,
                cleanupStorageAfterPublish: postData.cleanupStorageAfterPublish !== false,
                fantaReleaseId: postData.fantaReleaseId || null,
                fantaReleaseDate: postData.fantaReleaseDate || null,
                category: postData.category || null,
                horoscopeEditionId: postData.horoscopeEditionId || null,
                horoscopeSlot: postData.horoscopeSlot || null,
                status: postData.status || (scheduledIso ? 'scheduled' : 'draft'),
                publishResult: null,
                processingState: null,
                lastError: null,
                uid: this.getCurrentUid(),
                createdAt: nowIso,
                updatedAt: nowIso
            });

            const docRef = await db.collection(COLLECTION_NAME).add(payload);
            return Object.assign({ id: docRef.id }, payload);
        },

        /**
         * Aggiorna un post esistente preservando i campi non toccati (Art. 10.4)
         */
        updatePost: async function (postId, patchData) {
            const db = this.getDb();
            if (!db) throw new Error('Database Firestore Hub non inizializzato.');
            if (!postId) throw new Error('ID post mancante.');

            const patch = sanitizePayload(patchData);
            if ('scheduledAt' in patch) {
                const ms = patch.scheduledAt ? Date.parse(patch.scheduledAt) : null;
                patch.scheduledAtMs = Number.isFinite(ms) ? ms : null;
            }
            patch.updatedAt = new Date().toISOString();
            const uid = this.getCurrentUid();
            if (uid) patch.uid = uid;

            await db.collection(COLLECTION_NAME).doc(postId).set(patch, { merge: true });
            return true;
        },

        /**
         * Elimina il post da Firestore e (opzionalmente) i suoi media da Storage
         */
        deletePost: async function (postId, mediaList) {
            const db = this.getDb();
            if (!db) throw new Error('Database Firestore Hub non inizializzato.');
            if (!postId) throw new Error('ID post mancante.');

            if (Array.isArray(mediaList) && mediaList.length > 0) {
                await this.deleteMediaFiles(mediaList);
            }
            await db.collection(COLLECTION_NAME).doc(postId).delete();
            return true;
        },

        /**
         * Legge in tempo reale il calendario delle uscite FantaLetteratura da Firestore (fanta_calendar/releases_config)
         * senza modificare in alcun modo i dati del gioco.
         */
        listenToFantaCalendar: function (callback) {
            const db = this.getDb();
            const mapReleases = (rawReleases, overrides) => {
                const base = (Array.isArray(rawReleases) && rawReleases.length > 0) ? rawReleases : FANTA_FALLBACK_RELEASES;
                const ovMap = overrides || {};
                return base.map(rel => {
                    const ov = ovMap[rel.id] || {};
                    const effectiveDate = ov.date || rel.date || '';
                    return Object.assign({}, rel, {
                        effectiveDate: effectiveDate,
                        isBlocked: ov.blocked === true,
                        isForced: ov.forced === true
                    });
                }).sort((a, b) => String(a.effectiveDate || '').localeCompare(String(b.effectiveDate || '')));
            };

            if (!db) {
                if (typeof callback === 'function') callback(mapReleases(FANTA_FALLBACK_RELEASES, {}), false);
                return null;
            }

            return db.collection('fanta_calendar').doc('releases_config').onSnapshot(
                doc => {
                    const data = (doc && doc.exists) ? (doc.data() || {}) : {};
                    const list = mapReleases(data.releases, data.overrides);
                    if (typeof callback === 'function') callback(list, !!(doc && doc.exists));
                },
                err => {
                    console.warn('[SocialService] Avviso lettura fanta_calendar/releases_config:', err);
                    if (typeof callback === 'function') callback(mapReleases(FANTA_FALLBACK_RELEASES, {}), false);
                }
            );
        },

        /**
         * Verifica connessione Meta (Cloud Function riservata al Super Admin)
         */
        testMetaConnection: async function () {
            if (!window.firebase || !window.firebase.functions) {
                throw new Error('Firebase Functions SDK non caricato.');
            }
            const fn = window.firebase.functions().httpsCallable('testMetaSocialConnection');
            const res = await fn({});
            return (res && res.data) ? res.data : { ok: false };
        },

        /**
         * Pubblica immediatamente un post dalla coda tramite Cloud Function dedicata
         */
        publishPostNow: async function (postId) {
            if (!window.firebase || !window.firebase.functions) {
                throw new Error('Firebase Functions SDK non caricato.');
            }
            if (!postId) throw new Error('ID post mancante.');
            const fn = window.firebase.functions().httpsCallable('publishSocialPostNow');
            const res = await fn({ postId: postId });
            return (res && res.data) ? res.data : { ok: false };
        }
    };

    window.SocialService = SocialService;
})();
