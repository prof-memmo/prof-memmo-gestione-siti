const PortalApp = {
    user: null,
    profile: null,
    currentStudentClassCode: null,
    currentClassData: null,
    selectedStudentClaimAvatar: 'assets/avatars/6.png',

    init: function() {
        // Initialize Auth Service
        if (window.fbAuth && window.AuthService) {
            window.AuthService.init(window.fbAuth);
        } else {
            this.showError("Errore di inizializzazione Firebase.");
            return;
        }

        // Check if student code or role is passed via URL query parameter
        const urlParams = new URLSearchParams(window.location.search);
        const codeParam = urlParams.get('code') || urlParams.get('classCode');
        const roleParam = urlParams.get('role');
        const storedRole = sessionStorage.getItem('pm_entry_role');

        const stepParam = urlParams.get('step');
        if (codeParam) {
            this.selectEntryDoor('studente');
            const codeInput = document.getElementById('student-code-input');
            if (codeInput) {
                codeInput.value = codeParam.toUpperCase();
                this.searchStudentClass();
            }
        } else if (stepParam === 'identity' || stepParam === 'profilo' || stepParam === 'onboarding') {
            this.selectRole(roleParam || 'docente');
        } else if (stepParam === 'survey') {
            this.pendingRole = roleParam || 'docente';
            const identityEl = document.getElementById('portal-identity');
            const surveyEl = document.getElementById('portal-survey');
            const doorEl = document.getElementById('portal-door-selection');
            const loginOverlay = document.getElementById('portal-login-overlay');
            if (doorEl) doorEl.style.display = 'none';
            if (loginOverlay) loginOverlay.style.display = 'none';
            if (identityEl) identityEl.style.display = 'none';
            if (surveyEl) surveyEl.style.display = 'flex';
        } else if (roleParam === 'studente') {
            this.selectEntryDoor('studente');
        } else if (roleParam === 'docente') {
            this.selectEntryDoor('docente');
        } else if (roleParam === 'viandante') {
            this.selectEntryDoor('viandante');
        } else if (storedRole) {
            this.pendingRole = storedRole;
        }

        // Listen for Auth changes
        window.AuthService.onAuthStateChanged((user, error) => {
            if (error) {
                console.error("Auth error:", error);
                this.showError("Errore di autenticazione: " + error.message);
                return;
            }
            if (user) {
                this.user = user;
                this.loadUserProfile();
            } else {
                this.user = null;
                this.profile = null;
                const loginOverlay = document.getElementById('portal-login-overlay');
                const doorSelection = document.getElementById('portal-door-selection');
                const identityEl = document.getElementById('portal-identity');
                const surveyEl = document.getElementById('portal-survey');
                
                if (!stepParam) {
                    if (identityEl) identityEl.style.display = 'none';
                    if (surveyEl) surveyEl.style.display = 'none';
                    
                    if (!roleParam && !codeParam) {
                        if (!this.pendingRole) {
                            if (loginOverlay) loginOverlay.style.display = 'none';
                            if (doorSelection) doorSelection.style.display = 'flex';
                        }
                    }
                }
            }
        });
    },

    // --- Door & Mode Controls ---

    selectEntryDoor: function(role) {
        this.hideError();
        this.pendingRole = role || 'docente';
        sessionStorage.setItem('pm_entry_role', this.pendingRole);

        const doorEl = document.getElementById('portal-door-selection');
        const loginOverlay = document.getElementById('portal-login-overlay');
        const secDocente = document.getElementById('section-docente');
        const secStudente = document.getElementById('section-studente');
        const badgeRole = document.getElementById('auth-role-badge');

        if (doorEl) doorEl.style.display = 'none';
        if (loginOverlay) loginOverlay.style.display = 'block';

        if (role === 'studente') {
            if (secDocente) secDocente.style.display = 'none';
            if (secStudente) secStudente.style.display = 'block';
            if (badgeRole) {
                badgeRole.textContent = 'Accesso Studenti';
                badgeRole.style.background = '#ecfdf5';
                badgeRole.style.color = '#065f46';
            }
        } else {
            if (secStudente) secStudente.style.display = 'none';
            if (secDocente) secDocente.style.display = 'block';
            if (badgeRole) {
                if (role === 'docente') {
                    badgeRole.textContent = 'Accesso Docenti';
                    badgeRole.style.background = '#eef2ff';
                    badgeRole.style.color = '#4338ca';
                } else {
                    badgeRole.textContent = 'Accesso Viandanti';
                    badgeRole.style.background = '#fef3c7';
                    badgeRole.style.color = '#b45309';
                }
            }
        }
    },

    backToDoorSelection: function() {
        this.hideError();
        document.documentElement.classList.remove('portal-direct-entry');
        const doorEl = document.getElementById('portal-door-selection');
        const loginOverlay = document.getElementById('portal-login-overlay');
        const identityEl = document.getElementById('portal-identity');
        const surveyEl = document.getElementById('portal-survey');

        if (loginOverlay) loginOverlay.style.display = 'none';
        if (identityEl) identityEl.style.display = 'none';
        if (surveyEl) surveyEl.style.display = 'none';
        if (doorEl) doorEl.style.display = 'flex';
    },

    switchPortalMode: function(mode) {
        this.selectEntryDoor(mode);
    },

    switchStudentSubTab: function(subTab) {
        this.hideError();
        const btnClaim = document.getElementById('subtab-claim');
        const btnLogin = document.getElementById('subtab-login');
        const viewClaim = document.getElementById('subview-student-claim');
        const viewLogin = document.getElementById('subview-student-login');

        if (subTab === 'claim') {
            if (btnClaim) {
                btnClaim.style.background = '#ffffff';
                btnClaim.style.color = 'var(--accent, #4f46e5)';
                btnClaim.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)';
            }
            if (btnLogin) {
                btnLogin.style.background = 'transparent';
                btnLogin.style.color = '#64748b';
                btnLogin.style.boxShadow = 'none';
            }
            if (viewClaim) viewClaim.style.display = 'block';
            if (viewLogin) viewLogin.style.display = 'none';
        } else {
            if (btnLogin) {
                btnLogin.style.background = '#ffffff';
                btnLogin.style.color = 'var(--accent, #4f46e5)';
                btnLogin.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)';
            }
            if (btnClaim) {
                btnClaim.style.background = 'transparent';
                btnClaim.style.color = '#64748b';
                btnClaim.style.boxShadow = 'none';
            }
            if (viewClaim) viewClaim.style.display = 'none';
            if (viewLogin) viewLogin.style.display = 'block';
        }
    },

    selectStudentClaimAvatar: function(el, avatarPath) {
        this.selectedStudentClaimAvatar = avatarPath || 'assets/avatars/6.png';
        const grid = document.getElementById('student-claim-avatar-grid');
        if (grid) {
            grid.querySelectorAll('.avatar-choice-item').forEach(item => item.classList.remove('selected'));
        }
        if (el) {
            el.classList.add('selected');
        }
    },

    resetStudentCodeStep: function() {
        this.hideError();
        this.currentStudentClassCode = null;
        this.currentClassData = null;
        const viewStepCode = document.getElementById('view-student-step-code');
        const viewStepRoster = document.getElementById('view-student-step-roster');
        if (viewStepCode) viewStepCode.style.display = 'block';
        if (viewStepRoster) viewStepRoster.style.display = 'none';
    },

    searchStudentClass: async function() {
        this.hideError();
        const codeInput = document.getElementById('student-code-input');
        const code = (codeInput ? codeInput.value : '').trim().toUpperCase();

        if (!code) {
            this.showError("Inserisci il codice classe.");
            return;
        }

        const btnSearch = document.getElementById('btn-student-find-class');
        const origText = btnSearch ? btnSearch.innerHTML : '';
        if (btnSearch) {
            btnSearch.disabled = true;
            btnSearch.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Ricerca classe...';
        }

        try {
            let data = null;
            try {
                const functions = firebase.functions ? firebase.functions() : firebase.app().functions();
                const getRoster = functions.httpsCallable('getRosterForClaiming');
                const res = await getRoster({ classCode: code });
                data = res.data;
            } catch (fnErr) {
                console.warn("Chiamata getRosterForClaiming non riuscita, fallback diretto Firestore:", fnErr);
                const dbInstance = window.db || (firebase.firestore ? firebase.firestore() : null);
                if (dbInstance) {
                    const snap = await dbInstance.collection("hub_classes").where("code", "==", code).limit(1).get().catch(() => ({ empty: true }));
                    if (snap && !snap.empty) {
                        const cDoc = snap.docs[0];
                        const cData = cDoc.data() || {};
                        const stList = Array.isArray(cData.students) ? cData.students : [];
                        data = {
                            success: true,
                            classId: cDoc.id,
                            className: cData.name || "",
                            school: cData.school || "",
                            city: cData.city || "",
                            teacherId: cData.teacherId || "",
                            teacherName: cData.teacherName || "Docente",
                            unclaimed: stList.filter(s => s && s.claimed !== true).map(s => ({ id: s.studentId, studentId: s.studentId, name: s.name })),
                            claimed: stList.filter(s => s && s.claimed === true).map(s => ({ id: s.studentId, studentId: s.studentId, name: s.name, nickname: s.nickname || s.name, avatar: s.avatar || 'assets/avatars/6.png' }))
                        };
                    } else {
                        throw new Error("Nessuna classe trovata con il codice specificato.");
                    }
                } else {
                    throw fnErr;
                }
            }

            if (!data) {
                throw new Error("Impossibile recuperare i dati della classe.");
            }

            // Normalizzazione robusta dati
            if (data.success === undefined && (data.classId || data.className)) {
                data.success = true;
            }
            if (!data.teacherName) {
                data.teacherName = data.teacher || 'Docente';
            }
            if (!data.unclaimed && data.unclaimedStudents) {
                data.unclaimed = data.unclaimedStudents.map(s => ({ id: s.studentId || s.id, ...s }));
            }
            if (!data.claimed && data.claimedStudents) {
                data.claimed = data.claimedStudents.map(s => ({ id: s.studentId || s.id, ...s }));
            }

            if (!data.success) {
                throw new Error(data.message || "Impossibile recuperare i dati della classe.");
            }

            this.currentStudentClassCode = code;
            this.currentClassData = data;

            // Aggiorna Banner Classe
            const nameEl = document.getElementById('student-found-class-name');
            const subEl = document.getElementById('student-found-class-sub');
            if (nameEl) nameEl.textContent = `Classe: ${data.className} (${code})`;
            if (subEl) subEl.textContent = `Docente: ${data.teacherName} • ${data.school || ''} ${data.city ? '(' + data.city + ')' : ''}`;

            // Popola Dropdown Claim (non ancora attivati)
            const claimSelect = document.getElementById('student-claim-select');
            if (claimSelect) {
                claimSelect.innerHTML = '<option value="">-- Seleziona il tuo nome --</option>';
                const unclaimedList = data.unclaimed || [];
                if (unclaimedList.length === 0) {
                    claimSelect.innerHTML += '<option value="" disabled>Tutti gli studenti hanno già attivato il profilo!</option>';
                } else {
                    unclaimedList.forEach(s => {
                        const opt = document.createElement('option');
                        opt.value = s.id || s.studentId;
                        opt.textContent = s.name;
                        claimSelect.appendChild(opt);
                    });
                }
            }

            // Popola Dropdown Login (già attivati)
            const loginSelect = document.getElementById('student-login-select');
            if (loginSelect) {
                loginSelect.innerHTML = '<option value="">-- Seleziona il tuo profilo --</option>';
                const claimedList = data.claimed || [];
                if (claimedList.length === 0) {
                    loginSelect.innerHTML += '<option value="" disabled>Nessuno studente ha ancora attivato la password</option>';
                } else {
                    claimedList.forEach(s => {
                        const opt = document.createElement('option');
                        opt.value = s.id || s.studentId;
                        opt.textContent = `${s.name} (${s.nickname || 'Senza Nickname'})`;
                        loginSelect.appendChild(opt);
                    });
                }
            }

            // Mostra vista roster
            const viewStepCode = document.getElementById('view-student-step-code');
            const viewStepRoster = document.getElementById('view-student-step-roster');
            if (viewStepCode) viewStepCode.style.display = 'none';
            if (viewStepRoster) viewStepRoster.style.display = 'block';

            // Se ci sono studenti non attivati mostra claim per default, altrimenti login
            if ((data.unclaimed || []).length > 0) {
                this.switchStudentSubTab('claim');
            } else {
                this.switchStudentSubTab('login');
            }

        } catch (e) {
            console.error("Errore ricerca classe studente:", e);
            this.showError("Errore verifica codice classe: " + (e.message || e));
        } finally {
            if (btnSearch) {
                btnSearch.disabled = false;
                btnSearch.innerHTML = origText;
            }
        }
    },

    submitStudentClaim: async function() {
        this.hideError();
        const studentId = (document.getElementById('student-claim-select') ? document.getElementById('student-claim-select').value : '').trim();
        const nickname = (document.getElementById('student-claim-nickname') ? document.getElementById('student-claim-nickname').value : '').trim();
        const password = (document.getElementById('student-claim-password') ? document.getElementById('student-claim-password').value : '').trim();
        const passwordConfirm = (document.getElementById('student-claim-password-confirm') ? document.getElementById('student-claim-password-confirm').value : '').trim();

        if (!this.currentStudentClassCode || !studentId) {
            this.showError("Seleziona il tuo nome dall'elenco della classe.");
            return;
        }

        if (!nickname) {
            this.showError("Scegli un Nickname per il gioco.");
            return;
        }

        if (!password || password.length < 6) {
            this.showError("La password deve contenere almeno 6 caratteri.");
            return;
        }

        if (password !== passwordConfirm) {
            this.showError("Le due password inserite non coincidono.");
            return;
        }

        const btn = document.getElementById('btn-student-submit-claim');
        const origText = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Attivazione in corso...';
        }

        try {
            const functions = firebase.functions ? firebase.functions() : firebase.app().functions();
            const claimFn = functions.httpsCallable('claimStudentSlot');
            const res = await claimFn({
                classCode: this.currentStudentClassCode,
                studentId: studentId,
                nickname: nickname,
                password: password,
                avatar: this.selectedStudentClaimAvatar || 'assets/avatars/6.png'
            });

            const data = res.data;
            if (!data || !data.success || !data.customToken) {
                throw new Error((data && data.message) || "Errore durante l'attivazione del profilo studente.");
            }

            // Sincronizzazione immediata sessione studente in localStorage
            try {
                const sName = (data.student && (data.student.nickname || data.student.name)) || nickname || 'Studente';
                const sAvatar = (data.student && data.student.avatar) || this.selectedStudentClaimAvatar || 'assets/avatars/6.png';
                const sClass = (this.currentStudentClassCode || '').toUpperCase().trim();
                localStorage.setItem('hub_user_name', sName);
                localStorage.setItem('hub_user_role', 'studente');
                localStorage.setItem('hub_user_avatar', sAvatar);
                localStorage.setItem('hub_user_class', sClass);
                localStorage.setItem('pm_student_class', sClass);
                localStorage.setItem('pm_student_name', sName);
                localStorage.setItem('pm_student_id', studentId);
                localStorage.setItem('fanta_user_name', sName);
                localStorage.setItem('fanta_user_role', 'studente');
                localStorage.setItem('fanta_user_avatar', sAvatar);
                localStorage.setItem('fanta_active_team_code', sClass);
            } catch(eStorage) {
                console.warn("Storage sync error claim:", eStorage);
            }

            // Accesso immediato con Custom Token Firebase Auth
            await window.fbAuth.signInWithCustomToken(data.customToken);
            // onAuthStateChanged si occuperà del redirect automatico

        } catch (e) {
            console.error("Errore claim studente:", e);
            this.showError("Attivazione non riuscita: " + (e.message || e));
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origText;
            }
        }
    },

    submitStudentLogin: async function() {
        this.hideError();
        const studentId = (document.getElementById('student-login-select') ? document.getElementById('student-login-select').value : '').trim();
        const password = (document.getElementById('student-login-password') ? document.getElementById('student-login-password').value : '').trim();

        if (!this.currentStudentClassCode || !studentId) {
            this.showError("Seleziona il tuo profilo dall'elenco.");
            return;
        }

        if (!password) {
            this.showError("Inserisci la password.");
            return;
        }

        const btn = document.getElementById('btn-student-submit-login');
        const origText = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Accesso in corso...';
        }

        try {
            const functions = firebase.functions ? firebase.functions() : firebase.app().functions();
            const loginFn = functions.httpsCallable('studentLogin');
            const res = await loginFn({
                classCode: this.currentStudentClassCode,
                studentId: studentId,
                password: password
            });

            const data = res.data;
            if (!data || !data.success || !data.customToken) {
                throw new Error((data && data.message) || "Credenziali non corrette.");
            }

            // Sincronizzazione immediata sessione studente in localStorage
            try {
                const sName = (data.student && (data.student.nickname || data.student.name)) || 'Studente';
                const sAvatar = (data.student && data.student.avatar) || 'assets/avatars/6.png';
                const sClass = (this.currentStudentClassCode || '').toUpperCase().trim();
                localStorage.setItem('hub_user_name', sName);
                localStorage.setItem('hub_user_role', 'studente');
                localStorage.setItem('hub_user_avatar', sAvatar);
                localStorage.setItem('hub_user_class', sClass);
                localStorage.setItem('pm_student_class', sClass);
                localStorage.setItem('pm_student_name', sName);
                localStorage.setItem('pm_student_id', studentId);
                localStorage.setItem('fanta_user_name', sName);
                localStorage.setItem('fanta_user_role', 'studente');
                localStorage.setItem('fanta_user_avatar', sAvatar);
                localStorage.setItem('fanta_active_team_code', sClass);
            } catch(eStorage) {
                console.warn("Storage sync error login:", eStorage);
            }

            // Accesso con Custom Token Firebase Auth
            await window.fbAuth.signInWithCustomToken(data.customToken);
            // onAuthStateChanged si occuperà del redirect automatico

        } catch (e) {
            console.error("Errore login studente:", e);
            this.showError("Accesso non riuscito: " + (e.message || e));
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origText;
            }
        }
    },

    // --- UI Controls ---

    switchTab: function(tabName) {
        // Hide all views
        document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
        // Deactivate all tabs
        document.querySelectorAll('.tab').forEach(el => el.classList.remove('active'));
        
        // Activate target view
        document.getElementById(`view-${tabName}`).classList.add('active');
        
        // Activate target tab if exists
        if (tabName === 'login' || tabName === 'register') {
            const tabs = document.querySelectorAll('.tab');
            if (tabName === 'login') tabs[0].classList.add('active');
            if (tabName === 'register') tabs[1].classList.add('active');
        }
        
        this.hideError();
    },

    checkTerms: function() {
        // La validazione avviene al momento del submit (solo per le registrazioni email)
    },

    showError: function(msg) {
        const errDiv = document.getElementById('error-message');
        errDiv.textContent = msg;
        errDiv.style.display = 'block';
    },

    hideError: function() {
        document.getElementById('error-message').style.display = 'none';
    },

    // --- Auth Actions ---

    loginGoogle: async function() {
        this.hideError();
        const newsEl = document.getElementById('reg-newsletter');
        if (newsEl && newsEl.checked) {
            this.pendingNewsletterConsent = true;
            sessionStorage.setItem('pm_entry_newsletter', '1');
        } else {
            this.pendingNewsletterConsent = false;
            sessionStorage.removeItem('pm_entry_newsletter');
        }
        try {
            await window.AuthService.login();
        } catch(e) {
            this.showError(this.translateError(e));
        }
    },

    submitAuth: async function() {
        this.hideError();
        const newsEl = document.getElementById('reg-newsletter');
        if (newsEl && newsEl.checked) {
            this.pendingNewsletterConsent = true;
            sessionStorage.setItem('pm_entry_newsletter', '1');
        } else {
            this.pendingNewsletterConsent = false;
            sessionStorage.removeItem('pm_entry_newsletter');
        }
        const btn = document.getElementById('btn-reg-email');
        const email = document.getElementById('reg-email').value;
        const pwd = document.getElementById('reg-password').value;
        
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Attendere...';
        
        try {
            // Proviamo prima a loggare l'utente
            await window.AuthService.loginWithEmail(email, pwd);
            // Se funziona, l'utente esiste e la password è giusta. onAuthStateChanged farà il resto.
        } catch(e) {
            // Se l'errore è credenziali non valide / utente non trovato
            if (e.code === 'auth/invalid-credential' || e.code === 'auth/user-not-found' || e.code === 'auth/wrong-password') {
                
                // Forse è un nuovo utente! Controlliamo se ha compilato i dati obbligatori per registrarsi.
                const terms = document.getElementById('reg-terms').checked;
                const age = document.getElementById('reg-age').checked;
                
                if (!terms || !age) {
                    this.showError("Credenziali errate oppure account inesistente. Se sei un nuovo utente, accetta i Termini e conferma l'Età per poterti registrare.");
                    btn.disabled = false;
                    btn.innerHTML = 'Entra / Registrati con Email';
                    return;
                }
                
                // Ha compilato tutto, proviamo a registrarlo!
                try {
                    await window.AuthService.registerWithEmail(email, pwd);
                    // Il nome non è più richiesto alla registrazione via email. Verrà richiesto o gestito altrove se necessario.
                } catch(regError) {
                    if (regError.code === 'auth/email-already-in-use') {
                        // L'utente esiste già, quindi aveva solo sbagliato la password!
                        this.showError("Password errata. Riprova o clicca su 'Hai dimenticato la password?'.");
                    } else {
                        this.showError(this.translateError(regError));
                    }
                    btn.disabled = false;
                    btn.innerHTML = 'Entra / Registrati con Email';
                }
            } else {
                // Altro errore di login
                this.showError(this.translateError(e));
                btn.disabled = false;
                btn.innerHTML = 'Entra / Registrati con Email';
            }
        }
    },

    resetPassword: async function() {
        this.hideError();
        const btn = document.getElementById('btn-reset-submit');
        const email = document.getElementById('reset-email').value;
        
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Invio...';
        
        try {
            await window.AuthService.resetPassword(email);
            alert("Ti abbiamo inviato un'email con il link per ripristinare la password.");
            this.switchTab('login');
        } catch(e) {
            this.showError(this.translateError(e));
        } finally {
            btn.disabled = false;
            btn.innerHTML = 'Invia Link di Ripristino';
        }
    },

    logout: async function() {
        try {
            await window.AuthService.logout();
        } catch(e) {
            console.error("Errore logout:", e);
        }
    },

    // --- Data Loading ---

    loadUserProfile: async function() {
        try {
            // Auto-creazione profilo super-admin per il Prof
            if (this.user.email && this.user.email.toLowerCase() === 'prof.memmo@gmail.com') {
                try {
                    const adminProfile = {
                        anagrafica: { nome: 'Prof. Memmo' },
                        role: 'admin',
                        statusAccount: 'active',
                        email: 'prof.memmo@gmail.com',
                        platforms: {
                            fantaletteratura: { enabled: true },
                            palestra_riflessione: { enabled: true },
                            rotta_degli_eroi: { enabled: true },
                            corte_della_commedia: { enabled: true },
                            ops_storia: { enabled: true },
                            l_oratore: { enabled: true },
                            historygram: { enabled: true },
                            la_ruota_geografica: { enabled: true },
                            quindici_minuti_scrittura: { enabled: true }
                        }
                    };
                    await window.fbDb.hub.collection("hub_users").doc(this.user.uid).set(adminProfile, {merge: true});
                } catch(e) {
                    console.warn("Auto-creazione profilo Admin fallita (probabilmente già esistente o regole restrittive):", e);
                }
            }

            // Controlla se il profilo esiste
            let snap = await window.fbDb.hub.collection("hub_users").doc(this.user.uid).get();
            
            if (!snap.exists) {
                // Se è uno studente virtuale autenticato (stud_...), non ha doc in hub_users ma la sua identità è già convalidata
                const isStudentVirtual = (this.user.uid && this.user.uid.startsWith('stud_')) || (this.user.email && this.user.email.includes('@studente.profmemmo.it'));
                if (isStudentVirtual) {
                    const sClass = localStorage.getItem('pm_student_class') || localStorage.getItem('hub_user_class') || this.currentStudentClassCode || '';
                    const sName = localStorage.getItem('pm_student_name') || localStorage.getItem('hub_user_name') || this.user.displayName || 'Studente';
                    const sAvatar = localStorage.getItem('hub_user_avatar') || 'assets/avatars/6.png';
                    this.profile = {
                        role: 'studente',
                        nome: sName,
                        avatar: sAvatar,
                        classCode: sClass,
                        classe: sClass,
                        statusAccount: 'active'
                    };
                } else {
                    // Recupera il ruolo selezionato alla porta d'ingresso
                    const targetRole = this.pendingRole || sessionStorage.getItem('pm_entry_role') || 'docente';

                    // Paracadute salva-lead: crea subito il profilo base su Firestore per non perdere l'utente
                    try {
                        const initialName = (this.user.displayName || (targetRole === 'docente' ? 'Nuovo Docente' : 'Nuovo Viandante')).trim();
                        const initialEmail = (this.user.email || '').trim().toLowerCase();
                        if (window.UserService && window.UserService.createUserProfile) {
                            const hasNewsConsent = this.pendingNewsletterConsent === true || sessionStorage.getItem('pm_entry_newsletter') === '1';
                            this.profile = await window.UserService.createUserProfile(
                                this.user.uid,
                                initialName,
                                initialEmail,
                                targetRole,
                                { avatar: this.pendingAvatar || 'assets/avatars/6.png' },
                                null,
                                hasNewsConsent
                            );
                        }
                    } catch(createErr) {
                        console.warn("Creazione profilo base immediata non riuscita:", createErr);
                    }

                    this.selectRole(targetRole);
                    return; // Prosegue con completamento identità e questionario.
                }
            } else {
                this.profile = snap.data();
            }
            
            // Aggiornamento additivo consenso Newsletter (Opt-In) se selezionato al login
            const newsCheckbox = document.getElementById('reg-newsletter');
            const wantsNewsletter = (newsCheckbox && newsCheckbox.checked) || this.pendingNewsletterConsent === true || sessionStorage.getItem('pm_entry_newsletter') === '1';
            if (wantsNewsletter) {
                const alreadySubscribed = this.profile.newsletter === true || (this.profile.consents && this.profile.consents.newsletter === true);
                if (!alreadySubscribed && window.fbDb && window.fbDb.hub) {
                    try {
                        const nowIso = new Date().toISOString();
                        await window.fbDb.hub.collection("hub_users").doc(this.user.uid).set({
                            newsletter: true,
                            consents: {
                                ...(this.profile.consents || {}),
                                newsletter: true,
                                newsletterTimestamp: nowIso,
                                source: 'portal_login'
                            },
                            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                        }, { merge: true });
                        this.profile.newsletter = true;
                        if (!this.profile.consents) this.profile.consents = {};
                        this.profile.consents.newsletter = true;
                        this.profile.consents.newsletterTimestamp = nowIso;
                        sessionStorage.removeItem('pm_entry_newsletter');
                    } catch(newsErr) {
                        console.warn("Aggiornamento consenso newsletter al login non riuscito:", newsErr);
                    }
                }
            }
            
            // Sincronizzazione immediata sessione in localStorage per evitare flicker nei giochi (Safari ITP)
            try {
                const isStudent = (this.user && ((this.user.uid && this.user.uid.startsWith('stud_')) || (this.user.email && this.user.email.includes('@studente.profmemmo.it')))) || (this.profile && this.profile.role === 'studente');
                const defaultRole = isStudent ? 'studente' : 'docente';
                const defaultName = isStudent ? 'Studente' : 'Docente';
                const ssoName = (this.profile && this.profile.anagrafica && this.profile.anagrafica.nome) || (this.profile && this.profile.nome) || (this.user && this.user.displayName) || defaultName;
                const ssoRole = (this.profile && (this.profile.role || this.profile.ruolo)) || defaultRole;
                const ssoAvatar = (this.profile && (this.profile.avatar || (this.profile.anagrafica && this.profile.anagrafica.avatar))) || (this.user && this.user.photoURL) || '';
                const ssoPlan = (this.profile && (this.profile.subscription || this.profile.abbonamento)) || 'base';

                localStorage.setItem('hub_user_name', ssoName);
                localStorage.setItem('hub_user_role', ssoRole);
                localStorage.setItem('hub_user_avatar', ssoAvatar);
                localStorage.setItem('hub_user_plan', ssoPlan);
                localStorage.setItem('fanta_user_name', ssoName);
                localStorage.setItem('fanta_user_role', ssoRole);
                localStorage.setItem('fanta_user_avatar', ssoAvatar);
            } catch (syncErr) {
                console.warn("Sincronizzazione localStorage al redirect non riuscita:", syncErr);
            }

            // Reindirizzamento SSO immediato
            const urlParams = new URLSearchParams(window.location.search);
            const redirectTarget = urlParams.get('redirect');
            const isPreview = window.location.pathname.includes('/preview');

            if (redirectTarget) {
                const gameMap = {
                    'fantaletteratura': isPreview ? 'https://prof-memmo.github.io/fantaletteratura/preview/' : 'https://prof-memmo.github.io/fantaletteratura/',
                    'palestra_riflessione': isPreview ? 'https://prof-memmo.github.io/palestra-di-riflessione/preview/' : 'https://prof-memmo.github.io/palestra-di-riflessione/',
                    'palestra-di-riflessione': isPreview ? 'https://prof-memmo.github.io/palestra-di-riflessione/preview/' : 'https://prof-memmo.github.io/palestra-di-riflessione/',
                    'rotta_degli_eroi': isPreview ? 'https://prof-memmo.github.io/la-rotta-degli-eroi/preview/' : 'https://prof-memmo.github.io/la-rotta-degli-eroi/',
                    'la-rotta-degli-eroi': isPreview ? 'https://prof-memmo.github.io/la-rotta-degli-eroi/preview/' : 'https://prof-memmo.github.io/la-rotta-degli-eroi/',
                    'corte_della_commedia': isPreview ? 'https://prof-memmo.github.io/la-corte-della-commedia/preview/' : 'https://prof-memmo.github.io/la-corte-della-commedia/',
                    'la-corte-della-commedia': isPreview ? 'https://prof-memmo.github.io/la-corte-della-commedia/preview/' : 'https://prof-memmo.github.io/la-corte-della-commedia/',
                    'ops_storia': isPreview ? 'https://prof-memmo.github.io/ops-storia/preview/' : 'https://prof-memmo.github.io/ops-storia/',
                    'ops-storia': isPreview ? 'https://prof-memmo.github.io/ops-storia/preview/' : 'https://prof-memmo.github.io/ops-storia/',
                    'l_oratore': isPreview ? 'https://prof-memmo.github.io/l-oratore/preview/' : 'https://prof-memmo.github.io/l-oratore/',
                    'l-oratore': isPreview ? 'https://prof-memmo.github.io/l-oratore/preview/' : 'https://prof-memmo.github.io/l-oratore/',
                    'oratore': isPreview ? 'https://prof-memmo.github.io/l-oratore/preview/' : 'https://prof-memmo.github.io/l-oratore/',
                    'historygram': isPreview ? 'https://prof-memmo.github.io/historygram/preview/' : 'https://prof-memmo.github.io/historygram/',
                    'la_ruota_geografica': isPreview ? 'https://prof-memmo.github.io/la-ruota-geografica/preview/' : 'https://prof-memmo.github.io/la-ruota-geografica/',
                    'la-ruota-geografica': isPreview ? 'https://prof-memmo.github.io/la-ruota-geografica/preview/' : 'https://prof-memmo.github.io/la-ruota-geografica/',
                    'ruota_geografica': isPreview ? 'https://prof-memmo.github.io/la-ruota-geografica/preview/' : 'https://prof-memmo.github.io/la-ruota-geografica/',
                    'quaderno-reader': isPreview ? 'https://prof-memmo.github.io/games/preview/quaderno-reader.html' : 'https://prof-memmo.github.io/games/quaderno-reader.html',
                    'quaderno_reader': isPreview ? 'https://prof-memmo.github.io/games/preview/quaderno-reader.html' : 'https://prof-memmo.github.io/games/quaderno-reader.html',
                    'quaderno': isPreview ? 'https://prof-memmo.github.io/games/preview/quaderno-alternativo.html' : 'https://prof-memmo.github.io/games/quaderno-alternativo.html',
                    'quaderno-alternativo': isPreview ? 'https://prof-memmo.github.io/games/preview/quaderno-alternativo.html' : 'https://prof-memmo.github.io/games/quaderno-alternativo.html',
                    'quaderno_alternativo': isPreview ? 'https://prof-memmo.github.io/games/preview/quaderno-alternativo.html' : 'https://prof-memmo.github.io/games/quaderno-alternativo.html',
                    'parla-con-me': isPreview ? 'https://prof-memmo.github.io/games/preview/parla-con-me.html' : 'https://prof-memmo.github.io/games/parla-con-me.html',
                    'parla_con_me': isPreview ? 'https://prof-memmo.github.io/games/preview/parla-con-me.html' : 'https://prof-memmo.github.io/games/parla-con-me.html',
                    'quindici-minuti-scrittura': isPreview ? 'https://prof-memmo.github.io/quindici-minuti-scrittura/preview/' : 'https://prof-memmo.github.io/quindici-minuti-scrittura/',
                    'quindici_minuti_scrittura': isPreview ? 'https://prof-memmo.github.io/quindici-minuti-scrittura/preview/' : 'https://prof-memmo.github.io/quindici-minuti-scrittura/',
                    'prezzi': isPreview ? 'https://prof-memmo.github.io/games/preview/prezzi.html' : 'https://prof-memmo.github.io/games/prezzi.html',
                    'prezzi.html': isPreview ? 'https://prof-memmo.github.io/games/preview/prezzi.html' : 'https://prof-memmo.github.io/games/prezzi.html',
                    'profilo': isPreview ? 'https://prof-memmo.github.io/games/preview/profilo.html' : 'https://prof-memmo.github.io/games/profilo.html',
                    'profilo.html': isPreview ? 'https://prof-memmo.github.io/games/preview/profilo.html' : 'https://prof-memmo.github.io/games/profilo.html'
                };
                if (gameMap[redirectTarget]) {
                    let targetUrl = gameMap[redirectTarget];
                    const studentClass = localStorage.getItem('pm_student_class') || localStorage.getItem('hub_user_class') || (this.profile && (this.profile.classCode || this.profile.classe)) || '';
                    if (studentClass && !targetUrl.includes('class=')) {
                        const sep = targetUrl.includes('?') ? '&' : '?';
                        targetUrl = `${targetUrl}${sep}class=${encodeURIComponent(studentClass)}`;
                    }
                    window.location.replace(targetUrl);
                    return;
                }
            }

            // La monetizzazione non forza più il redirect a prezzi.html durante il login.
            // La protezione dei contenuti riservati è garantita dai blocchi Capibara (hub-subscription-guard.js).

            // Altrimenti va SEMPRE all'Area Profilo ufficiale
            const profileUrl = isPreview 
                ? 'https://prof-memmo.github.io/games/preview/profilo.html' 
                : 'https://prof-memmo.github.io/games/profilo.html';
            window.location.replace(profileUrl);
            return;

        } catch(e) {
            console.error("Errore recupero profilo:", e);
            this.showError("Impossibile caricare il profilo centrale. Dettaglio: " + e.message);
        }
    },

    pendingRole: 'studente',
    pendingAvatar: 'assets/avatars/6.png',
    pendingIdentity: {
        nome: '',
        scuola: '',
        citta: '',
        classe: '',
        avatar: 'assets/avatars/6.png'
    },

    toggleSingleOption: function(containerId, el) {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.querySelectorAll('.pill-option').forEach(p => p.classList.remove('selected'));
        el.classList.add('selected');
    },

    selectAvatar: function(el, avatarPath) {
        this.pendingAvatar = avatarPath || 'assets/avatars/6.png';
        const grid = document.getElementById('avatar-picker-grid');
        if (grid) {
            grid.querySelectorAll('.avatar-choice-item').forEach(item => item.classList.remove('selected'));
        }
        if (el) {
            el.classList.add('selected');
        }
    },

    selectRole: function(ruolo) {
        this.pendingRole = ruolo || 'studente';
        
        // Configura il badge del ruolo e i campi dello Step 2
        const roleBadge = document.getElementById('identity-role-badge');
        const scuolaGroup = document.getElementById('identity-scuola-group');
        const codeBox = document.getElementById('identity-code-box');
        const labelScuola = document.getElementById('label-scuola');
        const labelCitta = document.getElementById('label-citta');
        
        if (this.pendingRole === 'docente') {
            if (roleBadge) roleBadge.textContent = '👨‍🏫';
            if (scuolaGroup) scuolaGroup.style.display = 'block';
            if (codeBox) codeBox.style.display = 'none';
            if (labelScuola) labelScuola.textContent = '🏫 Istituto Scolastico / Scuola *';
            if (labelCitta) labelCitta.textContent = '📍 Città della Scuola *';
        } else if (this.pendingRole === 'viandante') {
            if (roleBadge) roleBadge.textContent = '🌍';
            if (scuolaGroup) scuolaGroup.style.display = 'none';
            if (codeBox) codeBox.style.display = 'none';
            if (labelCitta) labelCitta.textContent = '📍 La tua Città';
        } else {
            // Studente
            if (roleBadge) roleBadge.textContent = '🎓';
            if (scuolaGroup) scuolaGroup.style.display = 'block';
            if (codeBox) codeBox.style.display = 'block';
            if (labelScuola) labelScuola.textContent = '🏫 Scuola / Istituto';
            if (labelCitta) labelCitta.textContent = '📍 Città';
        }

        // Precompila nome se disponibile dall'account Google
        const nomeInput = document.getElementById('identity-nome');
        if (nomeInput && !nomeInput.value && this.user && this.user.displayName) {
            nomeInput.value = this.user.displayName;
        }

        // Passa allo Step 2: Identità & Personaggio
        const doorEl = document.getElementById('portal-door-selection');
        const loginOverlay = document.getElementById('portal-login-overlay');
        const onboardingEl = document.getElementById('portal-onboarding');
        const identityEl = document.getElementById('portal-identity');
        const surveyEl = document.getElementById('portal-survey');
        if (doorEl) doorEl.style.display = 'none';
        if (loginOverlay) loginOverlay.style.display = 'none';
        if (onboardingEl) onboardingEl.style.display = 'none';
        if (surveyEl) surveyEl.style.display = 'none';
        if (identityEl) identityEl.style.display = 'flex';
    },

    verifyClassCode: async function() {
        const input = document.getElementById('identity-codice-classe');
        const statusBox = document.getElementById('portal-class-status-box');
        const code = (input ? input.value : '').trim().toUpperCase();

        if (!statusBox) return;

        if (!code) {
            statusBox.style.display = 'block';
            statusBox.style.background = '#fef2f2';
            statusBox.style.border = '1px solid #fecaca';
            statusBox.style.color = '#dc2626';
            statusBox.innerHTML = 'Inserisci un codice classe per verificarlo.';
            return;
        }

        const btnSearch = document.getElementById('btn-portal-search-class');
        const origText = btnSearch ? btnSearch.innerHTML : '';
        if (btnSearch) {
            btnSearch.disabled = true;
            btnSearch.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        }

        try {
            const db = firebase.firestore();
            let foundDoc = null;

            // Cerca in collection 'classes'
            const q1 = await db.collection('classes').where('code', '==', code).get().catch(() => ({ empty: true }));
            if (q1 && !q1.empty) foundDoc = q1.docs[0];

            if (!foundDoc) {
                const q2 = await db.collection('classes').where('codice', '==', code).get().catch(() => ({ empty: true }));
                if (q2 && !q2.empty) foundDoc = q2.docs[0];
            }

            if (!foundDoc) {
                const docById = await db.collection('classes').doc(code).get().catch(() => ({ exists: false }));
                if (docById && docById.exists) foundDoc = docById;
            }

            if (!foundDoc) {
                const qFanta = await db.collection('fanta_teams').where('joinCode', '==', code).get().catch(() => ({ empty: true }));
                if (qFanta && !qFanta.empty) foundDoc = qFanta.docs[0];
            }

            if (!foundDoc) {
                statusBox.style.display = 'block';
                statusBox.style.background = '#fef2f2';
                statusBox.style.border = '1px solid #fecaca';
                statusBox.style.color = '#dc2626';
                statusBox.innerHTML = `⚠️ Nessuna classe trovata con il codice <strong>"${code}"</strong>.<br>Puoi lasciarlo vuoto e inserirlo più tardi o ricontrollare con il tuo docente.`;
                return;
            }

            const cData = foundDoc.data() || {};
            const className = cData.name || cData.nome || cData.className || code;
            const schoolName = cData.school || cData.scuola || cData.istituto || (cData.anagrafica && cData.anagrafica.scuola) || '';
            const cityName = cData.city || cData.citta || (cData.anagrafica && cData.anagrafica.citta) || '';
            const teacherName = cData.teacherName || cData.teacher || cData.docente || cData.ownerName || (cData.teacherEmail ? cData.teacherEmail.split('@')[0] : 'Docente');

            // Auto-compila scuola e citta se trovate
            const elScuola = document.getElementById('identity-scuola');
            const elCitta = document.getElementById('identity-citta');
            if (schoolName && elScuola) elScuola.value = schoolName;
            if (cityName && elCitta) elCitta.value = cityName;

            statusBox.style.display = 'block';
            statusBox.style.background = '#ecfdf5';
            statusBox.style.border = '1.5px solid #10b981';
            statusBox.style.color = '#065f46';
            statusBox.innerHTML = `🎉 <strong>Classe Trovata:</strong> ${className} (${code})<br>👨‍🏫 <strong>Docente:</strong> ${teacherName} &bull; 🏫 <strong>Scuola:</strong> ${schoolName || 'Certificata'}`;

        } catch (e) {
            console.error("Errore verifica codice classe onboarding:", e);
            statusBox.style.display = 'block';
            statusBox.style.background = '#fef2f2';
            statusBox.style.border = '1px solid #fecaca';
            statusBox.style.color = '#dc2626';
            statusBox.textContent = "Errore durante la verifica della classe: " + e.message;
        } finally {
            if (btnSearch) {
                btnSearch.disabled = false;
                btnSearch.innerHTML = origText;
            }
        }
    },

    backToRoleSelection: function() {
        this.backToDoorSelection();
    },

    submitIdentity: function() {
        const nome = (document.getElementById('identity-nome') ? document.getElementById('identity-nome').value : '').trim();
        const scuola = (document.getElementById('identity-scuola') ? document.getElementById('identity-scuola').value : '').trim();
        const citta = (document.getElementById('identity-citta') ? document.getElementById('identity-citta').value : '').trim();
        const classe = (document.getElementById('identity-codice-classe') ? document.getElementById('identity-codice-classe').value : '').trim().toUpperCase();

        if (!nome) {
            alert("Per favore, inserisci il tuo Nome e Cognome.");
            return;
        }

        this.pendingIdentity = {
            nome: nome,
            scuola: scuola,
            citta: citta,
            classe: this.pendingRole === 'studente' ? classe : '',
            avatar: this.pendingAvatar || 'assets/avatars/6.png'
        };

        // Passa allo Step 3: Questionario 3 Domande
        const identityEl = document.getElementById('portal-identity');
        const surveyEl = document.getElementById('portal-survey');
        if (identityEl) identityEl.style.display = 'none';
        if (surveyEl) surveyEl.style.display = 'flex';
    },

    submitSurvey: async function(skipped = false) {
        try {
            const nome = this.pendingIdentity.nome || (this.user && this.user.displayName ? this.user.displayName : "Nuovo Docente");
            const email = this.user && this.user.email ? this.user.email : "";
            let surveyData = null;

            if (!skipped) {
                const canaleEl = document.querySelector('#survey-canale-options .pill-option.selected');
                const etaEl = document.querySelector('#survey-eta-options .pill-option.selected');
                const materieEls = document.querySelectorAll('#survey-materie-options .pill-option.selected');

                const canale = canaleEl ? canaleEl.getAttribute('data-value') : 'Non specificato';
                const fasciaEta = etaEl ? etaEl.getAttribute('data-value') : 'Non specificato';
                const materie = Array.from(materieEls).map(el => el.getAttribute('data-value'));

                surveyData = {
                    canale: canale,
                    fasciaEta: fasciaEta,
                    materie: materie,
                    completedAt: new Date().toISOString()
                };
            }

            const surveyEl = document.getElementById('portal-survey');
            if (surveyEl) surveyEl.style.display = 'none';

            if (this.user && this.user.uid && window.UserService) {
                const hasNewsConsent = this.pendingNewsletterConsent === true || sessionStorage.getItem('pm_entry_newsletter') === '1';
                await window.UserService.createUserProfile(
                    this.user.uid, 
                    nome, 
                    email, 
                    this.pendingRole || 'docente', 
                    this.pendingIdentity, 
                    surveyData,
                    hasNewsConsent
                );
                sessionStorage.removeItem('pm_entry_newsletter');
                
                // Ricarica il profilo adesso che esiste
                await this.loadUserProfile();
            } else {
                // In modalità preview / test
                const profileUrl = 'https://prof-memmo.github.io/games/profilo.html';
                console.log("Onboarding docente completato con successo:", { nome, email, identity: this.pendingIdentity, survey: surveyData });
                alert("🎉 Profilo Docente creato con successo! Verrai indirizzato alla tua dashboard.");
            }
        } catch(e) {
            console.error("Errore completamento onboarding:", e);
            alert("Errore durante la registrazione del profilo: " + e.message);
        }
    },

    // --- App Bridge & Render ---
    
    renderPlatforms: function() {
        const container = document.getElementById('platforms-container');
        container.innerHTML = '';
        
        const userPlatforms = this.profile.platforms || {};
        
        // Elenco delle piattaforme previste
        const allPlatforms = [
            { id: 'fantaletteratura', title: 'FantaLetteratura', icon: 'fa-dragon', color: '#a855f7', desc: 'Costruisci la tua squadra di autori e generi letterari sfidandoti in un fanta-campionato culturale.' },
            { id: 'palestra_riflessione', title: 'Palestra di Riflessione', icon: 'fa-brain', color: '#22c55e', desc: 'Esercita il pensiero logico e critico.' },
            { id: 'rotta_degli_eroi', title: 'La Rotta degli Eroi', icon: 'fa-ship', color: '#3b82f6', desc: 'Scegli la tua avventura e il tuo eroe.' },
            { id: 'corte_della_commedia', title: 'Corte della Commedia', icon: 'fa-gavel', color: '#ef4444', desc: 'Processa i personaggi storici.' },
            { id: 'ops_storia', title: 'OPS Storia', icon: 'fa-hourglass', color: '#eab308', desc: 'Missioni storiche a tempo.' },
            { id: 'l_oratore', title: "L'Oratore", icon: 'fa-microphone-lines', color: '#d97706', desc: 'Sfide di retorica, oratoria e debate (QCER A1-C2).' },
            { id: 'historygram', title: 'HistoryGram', icon: 'fa-feather-pointed', color: '#833ab4', desc: "Social network della storia: Revolution Influencer ('800) e Riforma vs Controriforma ('500)." },
            { id: 'la_ruota_geografica', title: 'La Ruota Geografica', icon: 'fa-earth-europe', color: '#0ea5e9', desc: 'Sfida a squadre per esplorare la geografia generale in modo attivo e coinvolgente.' },
            { id: 'quindici_minuti_scrittura', title: '15 Minuti di Laboratorio', icon: 'fa-pen-nib', color: '#b45309', desc: 'Laboratorio quotidiano di grammatica, scrittura e riflessione sulla lingua per LIM e quaderno.' }
        ];

        allPlatforms.forEach(p => {
            const platformData = userPlatforms[p.id] || { enabled: false };
            const isEnabled = platformData.enabled;
            
            let cardClass = "platform-card";
            let onClickAttr = "";
            let statusBadge = "";

            if (isEnabled) {
                onClickAttr = `onclick="PortalApp.openPlatform('${p.id}')"`;
                statusBadge = `<div style="font-size:0.75rem; color:var(--accent); margin-bottom:10px; font-weight:700;">ACCESSO CONSENTITO</div>`;
            } else {
                cardClass += " disabled";
                statusBadge = `<div style="font-size:0.75rem; color:var(--text-muted); margin-bottom:10px; font-weight:700;">NON ABILITATA</div>`;
            }

            const html = `
              <div class="${cardClass}" ${onClickAttr}>
                ${statusBadge}
                <div class="platform-icon" style="color:${p.color};"><i class="fa-solid ${p.icon}"></i></div>
                <h3 class="platform-title">${p.title}</h3>
                <p class="platform-desc">${p.desc}</p>
              </div>
            `;
            container.innerHTML += html;
        });
    },
    openPlatform: function(gameId) {
        const urls = {
            'fantaletteratura': 'https://prof-memmo.github.io/fantaletteratura/index.html',
            'palestra_riflessione': 'https://prof-memmo.github.io/palestra-di-riflessione/index.html',
            'rotta_degli_eroi': 'https://prof-memmo.github.io/la-rotta-degli-eroi/index.html',
            'corte_della_commedia': 'https://prof-memmo.github.io/la-corte-della-commedia/index.html',
            'ops_storia': 'https://prof-memmo.github.io/ops-storia/index.html',
            'l_oratore': 'https://prof-memmo.github.io/l-oratore/index.html',
            'historygram': 'https://prof-memmo.github.io/historygram/index.html',
            'la_ruota_geografica': 'https://prof-memmo.github.io/la-ruota-geografica/index.html',
            'la-ruota-geografica': 'https://prof-memmo.github.io/la-ruota-geografica/index.html',
            'quindici_minuti_scrittura': 'https://prof-memmo.github.io/quindici-minuti-scrittura/index.html',
            'quindici-minuti-scrittura': 'https://prof-memmo.github.io/quindici-minuti-scrittura/index.html'
        };
        if (urls[gameId]) {
            window.location.href = urls[gameId];
        }
    },

    // --- Utility ---
    translateError: function(err) {
        const code = err.code || "";
        if (code === 'auth/user-not-found') return "Utente non trovato. Controlla l'email o registrati.";
        if (code === 'auth/wrong-password') return "Password errata. Riprova.";
        if (code === 'auth/email-already-in-use') return "Esiste già un account con questa email.";
        if (code === 'auth/weak-password') return "La password deve contenere almeno 6 caratteri.";
        if (code === 'auth/invalid-email') return "L'indirizzo email non è valido.";
        return err.message;
    }
};

document.addEventListener("DOMContentLoaded", () => {
    PortalApp.init();
});
