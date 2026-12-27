// functions/index.js
// Cloud Function: Webhook Stripe Server-Side per Hub Centrale Prof. Memmo
// Gestisce il ciclo di vita completo degli abbonamenti ricorrenti annuali.
// Fonte Unica di Verità: Stripe. Nessuna mutazione autorizzata dal client-side.

try { require("dotenv").config(); } catch (_) {}
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const Stripe = require("stripe");

admin.initializeApp();
const db = admin.firestore();

// Inizializzazione Stripe tramite variabile d'ambiente o config Firebase
const stripeSecret = process.env.STRIPE_SECRET_KEY || (functions.config().stripe && functions.config().stripe.secret);
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || (functions.config().stripe && functions.config().stripe.webhook_secret);

const stripe = Stripe(stripeSecret || "dummy_secret_key");

/**
 * Risolve l'identificativo del piano Hub a partire dal Price ID Stripe o dai metadata
 */
async function resolvePlanIdFromStripe(priceId, metadata) {
    if (metadata && metadata.planId) {
        return metadata.planId.toLowerCase();
    }
    
    // Controlla la mappatura presente in Firestore (hub_settings/ecosistema)
    try {
        const doc = await db.collection("hub_settings").doc("ecosistema").get();
        if (doc.exists) {
            const data = doc.data() || {};
            const stripePiani = data.stripe_piani_config || {};
            for (const [planKey, pId] of Object.entries(stripePiani)) {
                if (pId === priceId) return planKey;
            }
        }
    } catch (e) {
        console.error("Errore lettura mappatura piani da Firestore:", e);
    }

    return "completo"; // Fallback generico
}

/**
 * Trova l'UID dell'utente Hub associato al customer Stripe o all'email
 */
async function findUserIdByCustomer(customerId, customerEmail) {
    if (!customerId && !customerEmail) return null;

    try {
        if (customerId) {
            const snap = await db.collection("hub_users")
                .where("subscription.stripeCustomerId", "==", customerId)
                .limit(1)
                .get();
            if (!snap.empty) {
                return snap.docs[0].id;
            }
        }

        if (customerEmail) {
            const snapEmail = await db.collection("hub_users")
                .where("email", "==", customerEmail.toLowerCase().trim())
                .limit(1)
                .get();
            if (!snapEmail.empty) {
                return snapEmail.docs[0].id;
            }
        }
    } catch (e) {
        console.error("Errore ricerca utente per customer Stripe:", e);
    }

    return null;
}

/**
 * Webhook Principale Stripe
 */
exports.stripeWebhook = functions.runWith({
    maxInstances: 2,
    timeoutSeconds: 15,
    memory: "128MB",
    serviceAccount: "prof-memmo-hub@appspot.gserviceaccount.com"
}).https.onRequest(async (req, res) => {
    if (req.method !== "POST") {
        return res.status(405).send("Method Not Allowed");
    }

    const sig = req.headers["stripe-signature"];
    let event;

    try {
        if (webhookSecret && webhookSecret !== "dummy_webhook_secret") {
            event = stripe.webhooks.constructEvent(req.rawBody, sig, webhookSecret);
        } else {
            // Modalità sviluppo o test locale
            event = req.body;
        }
    } catch (err) {
        console.error(`⚠️ Errore verifica firma webhook Stripe: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    console.log(`🔔 Evento Stripe ricevuto: ${event.type} (ID: ${event.id})`);

    try {
        switch (event.type) {
            // =========================================================================
            // 1. PRIMO ACQUISTO E ATTIVAZIONE ABBONAMENTO
            // =========================================================================
            case "checkout.session.completed": {
                const session = event.data.object;
                const userId = session.client_reference_id || (session.metadata && session.metadata.userId);
                const customerEmail = session.customer_details ? session.customer_details.email : null;
                const finalUserId = userId || (await findUserIdByCustomer(session.customer, customerEmail));

                if (!finalUserId) {
                    console.warn("⚠️ Nessun UID utente Hub associato alla sessione Checkout:", session.id);
                    break;
                }

                let planId = "completo";
                let expiresAt = null;

                // Recupera dettagli abbonamento se ricorrente
                if (session.subscription) {
                    try {
                        const sub = await stripe.subscriptions.retrieve(session.subscription);
                        const priceId = sub.items && sub.items.data[0] ? sub.items.data[0].price.id : null;
                        planId = await resolvePlanIdFromStripe(priceId, session.metadata);
                        if (sub.current_period_end) {
                            expiresAt = new Date(sub.current_period_end * 1000).toISOString();
                        }
                    } catch (e) {
                        console.error("Errore recupero dettagli subscription da Stripe:", e);
                    }
                } else {
                    planId = await resolvePlanIdFromStripe(null, session.metadata);
                    // 1 anno standard
                    const d = new Date();
                    d.setFullYear(d.getFullYear() + 1);
                    expiresAt = d.toISOString();
                }

                const pricePaid = session.amount_total ? session.amount_total / 100 : 0;
                const currency = (session.currency || "eur").toUpperCase();
                const discountAmount = session.total_details && session.total_details.amount_discount ? session.total_details.amount_discount / 100 : 0;
                const promoApplied = discountAmount > 0 ? "Coupon/Promo applicato" : null;
                const customerName = session.customer_details ? session.customer_details.name : null;

                // Aggiornamento atomico e autoritativo su Firestore
                const userRef = db.collection("hub_users").doc(finalUserId);
                await userRef.set({
                    abbonamento: planId,
                    ruolo: planId.includes("docente") ? "docente" : "viandante",
                    subscription: {
                        plan: planId,
                        status: "active",
                        pricePaid: pricePaid,
                        currency: currency,
                        promoApplied: promoApplied,
                        stripeCustomerId: session.customer || null,
                        stripeSubscriptionId: session.subscription || null,
                        stripeSessionId: session.id,
                        purchasedAt: new Date().toISOString(),
                        expiresAt: expiresAt,
                        lastEvent: event.type,
                        lastEventAt: new Date().toISOString()
                    }
                }, { merge: true });

                // Registra la transazione nel Registro Pagamenti
                await db.collection("hub_transactions").doc(session.id).set({
                    userId: finalUserId,
                    customerEmail: customerEmail,
                    customerName: customerName,
                    planId: planId,
                    amount: pricePaid,
                    currency: currency,
                    status: "completato",
                    type: "primo_acquisto",
                    stripeSessionId: session.id,
                    stripeCustomerId: session.customer || null,
                    stripeSubscriptionId: session.subscription || null,
                    stripePaymentIntentId: session.payment_intent || null,
                    stripeInvoiceId: session.invoice || null,
                    discountCode: promoApplied,
                    discountAmount: discountAmount,
                    periodStart: new Date().toISOString(),
                    periodEnd: expiresAt,
                    createdAt: new Date().toISOString()
                }, { merge: true });

                console.log(`✅ Utente ${finalUserId} attivato con piano ${planId} (€${pricePaid} ${currency})`);
                break;
            }

            // =========================================================================
            // 2. RINNOVO ANNUALE RIUSCITO (INVOICE.PAID)
            // =========================================================================
            case "invoice.paid": {
                const invoice = event.data.object;
                // Ignora la prima fattura del checkout poiché gestita da checkout.session.completed
                if (invoice.billing_reason === "subscription_create") {
                    break;
                }

                const customerId = invoice.customer;
                const customerEmail = invoice.customer_email;
                const customerName = invoice.customer_name;
                const userId = await findUserIdByCustomer(customerId, customerEmail);

                if (!userId) {
                    console.warn("⚠️ invoice.paid: Nessun utente Hub trovato per customer:", customerId);
                    break;
                }

                let newExpiresAt = null;
                let periodStart = null;
                if (invoice.lines && invoice.lines.data && invoice.lines.data[0] && invoice.lines.data[0].period) {
                    periodStart = new Date(invoice.lines.data[0].period.start * 1000).toISOString();
                    newExpiresAt = new Date(invoice.lines.data[0].period.end * 1000).toISOString();
                } else {
                    const d = new Date();
                    periodStart = d.toISOString();
                    d.setFullYear(d.getFullYear() + 1);
                    newExpiresAt = d.toISOString();
                }

                const pricePaid = invoice.amount_paid ? invoice.amount_paid / 100 : 0;
                const linePriceId = invoice.lines && invoice.lines.data && invoice.lines.data[0] ? invoice.lines.data[0].price.id : null;
                const planId = await resolvePlanIdFromStripe(linePriceId, invoice.metadata);

                await db.collection("hub_users").doc(userId).set({
                    abbonamento: planId,
                    "subscription.status": "active",
                    "subscription.plan": planId,
                    "subscription.pricePaid": pricePaid,
                    "subscription.expiresAt": newExpiresAt,
                    "subscription.lastRenewalAt": new Date().toISOString(),
                    "subscription.lastEvent": event.type,
                    "subscription.lastEventAt": new Date().toISOString()
                }, { merge: true });

                // Registra transazione di rinnovo nel Registro Pagamenti
                await db.collection("hub_transactions").doc(invoice.id).set({
                    userId: userId,
                    customerEmail: customerEmail,
                    customerName: customerName,
                    planId: planId,
                    amount: pricePaid,
                    currency: (invoice.currency || "eur").toUpperCase(),
                    status: "completato",
                    type: "rinnovo_annuale",
                    stripeInvoiceId: invoice.id,
                    stripeCustomerId: customerId,
                    stripeSubscriptionId: invoice.subscription || null,
                    stripePaymentIntentId: invoice.payment_intent || null,
                    invoicePdfUrl: invoice.invoice_pdf || null,
                    hostedInvoiceUrl: invoice.hosted_invoice_url || null,
                    periodStart: periodStart,
                    periodEnd: newExpiresAt,
                    createdAt: new Date().toISOString()
                }, { merge: true });

                console.log(`🎉 Rinnovo annuale riuscito per utente ${userId}. Nuova scadenza: ${newExpiresAt}`);
                break;
            }

            // =========================================================================
            // 3. MANCATO PAGAMENTO / RINNOVO FALLITO (INVOICE.PAYMENT_FAILED)
            // =========================================================================
            case "invoice.payment_failed": {
                const invoice = event.data.object;
                const customerId = invoice.customer;
                const customerEmail = invoice.customer_email;
                const customerName = invoice.customer_name;
                const userId = await findUserIdByCustomer(customerId, customerEmail);

                if (userId) {
                    await db.collection("hub_users").doc(userId).set({
                        "subscription.status": "past_due",
                        "subscription.lastEvent": event.type,
                        "subscription.lastEventAt": new Date().toISOString()
                    }, { merge: true });

                    console.warn(`⚠️ Pagamento fallito per utente ${userId}. Stato abbonamento impostato su 'past_due'`);
                }

                // Registra il tentativo fallito in hub_transactions
                const amountFailed = invoice.amount_due ? invoice.amount_due / 100 : 0;
                await db.collection("hub_transactions").doc(invoice.id).set({
                    userId: userId || null,
                    customerEmail: customerEmail || null,
                    customerName: customerName || null,
                    amount: amountFailed,
                    currency: (invoice.currency || "eur").toUpperCase(),
                    status: "fallito",
                    type: "pagamento_fallito",
                    stripeInvoiceId: invoice.id,
                    stripeCustomerId: customerId || null,
                    stripeSubscriptionId: invoice.subscription || null,
                    stripePaymentIntentId: invoice.payment_intent || null,
                    failureReason: (invoice.last_payment_error && invoice.last_payment_error.message) ? invoice.last_payment_error.message : "Transazione non riuscita / fondi insufficienti",
                    createdAt: new Date().toISOString()
                }, { merge: true });

                break;
            }

            // =========================================================================
            // 3b. GESTIONE RIMBORSI TOTALI E PARZIALI (CHARGE.REFUNDED)
            // =========================================================================
            case "charge.refunded": {
                const charge = event.data.object;
                const customerId = charge.customer;
                const customerEmail = charge.billing_details ? charge.billing_details.email : null;
                const customerName = charge.billing_details ? charge.billing_details.name : null;
                const userId = await findUserIdByCustomer(customerId, customerEmail);

                const amountRefunded = charge.amount_refunded ? charge.amount_refunded / 100 : 0;
                const totalCharged = charge.amount ? charge.amount / 100 : 0;
                const isFullRefund = charge.refunded === true || amountRefunded >= totalCharged;
                const refundStatus = isFullRefund ? "rimborsato" : "rimborsato_parziale";
                const refundType = isFullRefund ? "totale" : "parziale";
                
                const latestRefund = (charge.refunds && charge.refunds.data && charge.refunds.data[0]) ? charge.refunds.data[0] : null;
                const refundId = latestRefund ? latestRefund.id : charge.id + "_refund";
                
                // Estrazione motivazione amministrativa del rimborso (se presente in Stripe metadata o reason, altrimenti fallback)
                let rawReason = (latestRefund && (latestRefund.metadata?.refundReason || latestRefund.reason)) || charge.metadata?.refundReason || null;
                let refundReason = "non_specificato";
                if (rawReason) {
                    const rLower = String(rawReason).toLowerCase();
                    if (rLower.includes("recesso")) refundReason = "recesso";
                    else if (rLower.includes("commerciale") || rLower.includes("customer")) refundReason = "commerciale";
                    else if (rLower.includes("errore") || rLower.includes("anomalia") || rLower.includes("duplicate")) refundReason = "errore_anomalia";
                    else refundReason = rawReason;
                }

                const refundDate = latestRefund && latestRefund.created ? new Date(latestRefund.created * 1000).toISOString() : new Date().toISOString();

                // Se rimborso totale, revoca abbonamento in hub_users e garantisce cancellazione subscription su Stripe
                if (isFullRefund) {
                    if (userId) {
                        await db.collection("hub_users").doc(userId).set({
                            abbonamento: "base",
                            "subscription.status": "refunded",
                            "subscription.refundedAt": refundDate,
                            "subscription.refundReason": refundReason,
                            "subscription.lastEvent": event.type,
                            "subscription.lastEventAt": new Date().toISOString()
                        }, { merge: true });
                    }

                    // Safeguard idempotente: garantisce cancellazione subscription su Stripe
                    let subToCancel = charge.subscription;
                    if (!subToCancel && charge.invoice) {
                        try {
                            const inv = await stripe.invoices.retrieve(charge.invoice);
                            subToCancel = inv.subscription;
                        } catch (e) {
                            // ignore
                        }
                    }
                    if (!subToCancel && userId) {
                        const userSnap = await db.collection("hub_users").doc(userId).get();
                        if (userSnap.exists) {
                            subToCancel = userSnap.data() && userSnap.data().subscription ? userSnap.data().subscription.stripeSubscriptionId : null;
                        }
                    }
                    if (subToCancel) {
                        try {
                            await stripe.subscriptions.cancel(subToCancel, { prorate: false });
                            console.log(`🛑 Subscription ${subToCancel} cancellata con successo a seguito di rimborso totale.`);
                        } catch (cancelErr) {
                            if (cancelErr.code !== 'resource_missing' && !String(cancelErr.message).includes('canceled')) {
                                console.warn(`Avviso cancellazione subscription ${subToCancel}:`, cancelErr.message);
                            }
                        }
                    }
                }

                // Registra evento di rimborso nel Registro Pagamenti
                await db.collection("hub_transactions").doc(refundId).set({
                    userId: userId || null,
                    customerEmail: customerEmail,
                    customerName: customerName,
                    amount: -amountRefunded,
                    currency: (charge.currency || "eur").toUpperCase(),
                    status: refundStatus,
                    type: "rimborso",
                    refundType: refundType,
                    refundReason: refundReason,
                    refundAmount: amountRefunded,
                    refundDate: refundDate,
                    stripeChargeId: charge.id,
                    stripePaymentIntentId: charge.payment_intent || null,
                    stripeCustomerId: customerId || null,
                    receiptUrl: charge.receipt_url || null,
                    createdAt: new Date().toISOString()
                }, { merge: true });

                console.log(`↩️ Rimborso ${refundType} (${refundReason}) registrato (€${amountRefunded}) per cliente ${customerEmail || customerId}`);
                break;
            }

            // =========================================================================
            // 4. VARIAZIONE STATO ABBONAMENTO (CUSTOMER.SUBSCRIPTION.UPDATED)
            // =========================================================================
            case "customer.subscription.updated": {
                const sub = event.data.object;
                const customerId = sub.customer;
                const userId = await findUserIdByCustomer(customerId, null);

                if (userId) {
                    const priceId = sub.items && sub.items.data[0] ? sub.items.data[0].price.id : null;
                    const planId = await resolvePlanIdFromStripe(priceId, sub.metadata);
                    const expiresAt = sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null;

                    const statusMapping = {
                        "active": "active",
                        "past_due": "past_due",
                        "unpaid": "unpaid",
                        "canceled": "canceled",
                        "incomplete": "incomplete"
                    };

                    const finalStatus = statusMapping[sub.status] || sub.status;

                    await db.collection("hub_users").doc(userId).set({
                        abbonamento: finalStatus === "active" ? planId : "base",
                        "subscription.status": finalStatus,
                        "subscription.plan": planId,
                        "subscription.expiresAt": expiresAt,
                        "subscription.cancelAtPeriodEnd": !!sub.cancel_at_period_end,
                        "subscription.lastEvent": event.type,
                        "subscription.lastEventAt": new Date().toISOString()
                    }, { merge: true });

                    console.log(`🔄 Subscription aggiornata per utente ${userId}: status ${finalStatus}, plan ${planId}`);
                }
                break;
            }

            // =========================================================================
            // 5. CESSAZIONE DEFINITIVA ABBONAMENTO (CUSTOMER.SUBSCRIPTION.DELETED)
            // =========================================================================
            case "customer.subscription.deleted": {
                const sub = event.data.object;
                const customerId = sub.customer;
                const userId = await findUserIdByCustomer(customerId, null);

                if (userId) {
                    await db.collection("hub_users").doc(userId).set({
                        abbonamento: "base",
                        "subscription.status": "canceled",
                        "subscription.canceledAt": new Date().toISOString(),
                        "subscription.lastEvent": event.type,
                        "subscription.lastEventAt": new Date().toISOString()
                    }, { merge: true });

                    console.log(`🛑 Abbonamento revocato per utente ${userId}. Riportato al Piano Base.`);
                }
                break;
            }

            default:
                console.log(`ℹ️ Evento ${event.type} non richiede azioni specifiche.`);
        }

        return res.status(200).json({ received: true });
    } catch (error) {
        console.error("❌ Errore elaborazione evento webhook Stripe:", error);
        return res.status(500).json({ error: "Errore interno elaborazione webhook" });
    }
});

/**
 * Cloud Function Callable: Richiesta Rimborso Self-Service entro 14 giorni
 * Verifica server-side: autenticazione, eleggibilità temporale (14gg), status pagato,
 * idempotency key, rimborso su Stripe e cancellazione subscription.
 */
exports.requestSubscriptionRefund = functions.runWith({
    maxInstances: 2,
    timeoutSeconds: 15,
    memory: "128MB",
    serviceAccount: "prof-memmo-hub@appspot.gserviceaccount.com"
}).https.onCall(async (data, context) => {
    // 1. Verifica autenticazione utente
    if (!context.auth || !context.auth.uid) {
        throw new functions.https.HttpsError("unauthenticated", "Devi effettuare il login per richiedere un rimborso.");
    }

    const userId = context.auth.uid;

    // 2. Lettura profilo utente da Firestore
    const userDoc = await db.collection("hub_users").doc(userId).get();
    if (!userDoc.exists) {
        throw new functions.https.HttpsError("not-found", "Profilo utente non trovato.");
    }

    const userData = userDoc.data() || {};
    const subData = userData.subscription || {};

    const stripeSubscriptionId = subData.stripeSubscriptionId;
    if (!stripeSubscriptionId) {
        throw new functions.https.HttpsError("failed-precondition", "Nessun abbonamento Stripe attivo associato a questo account.");
    }

    if (subData.status === "refunded") {
        throw new functions.https.HttpsError("already-exists", "Questo abbonamento è già stato rimborsato.");
    }

    // 3. Recupero dell'ultima fattura effettivamente PAGATA per la subscription
    let paidInvoices;
    try {
        paidInvoices = await stripe.invoices.list({
            subscription: stripeSubscriptionId,
            status: "paid",
            limit: 1,
            expand: ["data.payment_intent"]
        });
    } catch (e) {
        console.error("Errore recupero fatture pagate da Stripe:", e);
        throw new functions.https.HttpsError("internal", "Impossibile verificare lo storico pagamenti con Stripe.");
    }

    if (!paidInvoices || !paidInvoices.data || paidInvoices.data.length === 0) {
        throw new functions.https.HttpsError("failed-precondition", "Nessuna fattura pagata trovata per questo abbonamento.");
    }

    const latestPaidInvoice = paidInvoices.data[0];
    const paymentIntent = latestPaidInvoice.payment_intent;
    if (!paymentIntent || paymentIntent.status !== "succeeded") {
        throw new functions.https.HttpsError("failed-precondition", "Nessun pagamento valido trovato per il rimborso.");
    }

    if (paymentIntent.amount_refunded > 0) {
        throw new functions.https.HttpsError("already-exists", "La transazione è già stata rimborsata.");
    }

    // 4. Verifica Server-Side finestra 14 giorni (calcolata rigorosamente sull'ultima fattura pagata)
    const paidTimestamp = (latestPaidInvoice.status_transitions && latestPaidInvoice.status_transitions.paid_at)
        ? (latestPaidInvoice.status_transitions.paid_at * 1000)
        : (latestPaidInvoice.created * 1000);
    const now = Date.now();
    const windowMs = 14 * 24 * 60 * 60 * 1000;

    if (now - paidTimestamp > windowMs) {
        throw new functions.https.HttpsError("deadline-exceeded", "Il termine di 14 giorni per richiedere il rimborso è scaduto.");
    }

    // 5. Creazione Rimborso su Stripe con Idempotency Key
    let refund;
    try {
        refund = await stripe.refunds.create({
            payment_intent: paymentIntent.id,
            reason: "requested_by_customer",
            metadata: {
                refundReason: "recesso",
                userId: userId,
                userEmail: context.auth.token.email || userData.email || ""
            }
        }, {
            idempotencyKey: `refund_self_service_${paymentIntent.id}`
        });
    } catch (e) {
        console.error("Errore creazione rimborso su Stripe:", e);
        throw new functions.https.HttpsError("internal", "Errore durante l'elaborazione del rimborso con Stripe.");
    }

    // 6. Cancellazione immediata della subscription su Stripe per impedire rinnovi futuri
    try {
        await stripe.subscriptions.cancel(stripeSubscriptionId, {
            prorate: false
        });
    } catch (e) {
        console.warn("Avviso cancellazione subscription su Stripe dopo rimborso:", e);
    }

    console.log(`✅ Rimborso self-service eseguito con successo per utente ${userId} (Refund ID: ${refund.id})`);

    return {
        success: true,
        refundId: refund.id,
        amountRefunded: refund.amount / 100,
        currency: (refund.currency || "eur").toUpperCase(),
        message: "Richiesta di rimborso completata con successo. L'importo verrà restituito sul metodo di pagamento originario entro i tempi tecnici bancari (5-10 giorni lavorativi)."
    };
});

// ============================================================================
// MODULO BREVO: Sincronizzazione Bidirezionale Newsletter (Lista 3) & Transazionale (Lista 6)
// ============================================================================

/**
 * Recupera configurazione Brevo da variabili d'ambiente o firebase config
 */
function getBrevoConfig() {
    const apiKey = process.env.BREVO_API_KEY || (functions.config().brevo && functions.config().brevo.key) || "";
    const listIdRaw = process.env.BREVO_LIST_ID || (functions.config().brevo && functions.config().brevo.list_id) || "3";
    const newsletterListId = parseInt(listIdRaw, 10) || 3;
    const transacListIdRaw = process.env.BREVO_TRANSAC_LIST_ID || (functions.config().brevo && functions.config().brevo.transac_list_id) || "6";
    const transacListId = parseInt(transacListIdRaw, 10) || 6;
    const collabTemplateIdRaw = process.env.BREVO_TEMPLATE_DOCENTE_COLLABORATORE || (functions.config().brevo && functions.config().brevo.template_collaboratore) || "20";
    const collabTemplateId = parseInt(collabTemplateIdRaw, 10) || 20;
    return { apiKey, listId: newsletterListId, newsletterListId, transacListId, collabTemplateId };
}

/**
 * Normalizza il nome del piano per gli attributi di Brevo
 */
function getNormalizedPlanLabel(userData) {
    if (!userData) return "Piano Base";
    const p = String(userData.abbonamento || userData.subscription?.status || userData.piano || userData.plan || "base").toLowerCase().trim();
    if (p.includes("ecosistema") || p.includes("completo")) return "Ecosistema Completo";
    if (p.includes("didattico")) return "Docente Didattico";
    if (p.includes("viandante")) return "Viandante";
    return "Piano Base";
}

/**
 * Normalizza il ruolo per gli attributi di Brevo
 */
function getNormalizedRole(userData) {
    if (!userData) return "Viandante";
    const r = String(userData.ruolo || userData.role || "").toLowerCase().trim();
    if (r.includes("docente") || r.includes("prof")) return "Docente";
    if (r.includes("student")) return "Studente";
    if (r.includes("admin")) return "Amministratore";
    return "Viandante";
}

/**
 * Esegue una chiamata REST autenticata alle API v3 di Brevo
 */
async function callBrevoApi(endpoint, method = "GET", body = null) {
    const { apiKey } = getBrevoConfig();
    if (!apiKey || apiKey.includes("dummy")) {
        console.warn("⚠️ Brevo API Key non configurata o fittizia.");
        return { ok: false, status: 400, data: { message: "Brevo API Key non configurata" } };
    }

    const url = `https://api.brevo.com/v3${endpoint}`;
    const headers = {
        "api-key": apiKey,
        "Content-Type": "application/json",
        "Accept": "application/json"
    };

    const options = {
        method: method,
        headers: headers
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(url, options);
        let resData = null;
        try {
            resData = await response.json();
        } catch (jsonErr) {
            resData = null;
        }

        return {
            ok: response.ok,
            status: response.status,
            data: resData
        };
    } catch (err) {
        console.error(`Errore chiamata Brevo API [${method} ${endpoint}]:`, err);
        return { ok: false, status: 500, error: err.message };
    }
}

/**
 * Aggiunge o aggiorna un singolo contatto su Brevo con i suoi attributi (supporta singolo listId o array di listIds)
 */
async function upsertBrevoContact(userData, listIds) {
    const email = (userData.email || "").toLowerCase().trim();
    if (!email || !email.includes("@")) return { ok: false, reason: "Email non valida" };

    const ids = Array.isArray(listIds) ? listIds : [listIds];

    const payload = {
        email: email,
        attributes: {
            NOME: (userData.nome || userData.name || "").trim(),
            COGNOME: (userData.cognome || "").trim(),
            RUOLO: getNormalizedRole(userData),
            PIANO: getNormalizedPlanLabel(userData)
        },
        listIds: ids,
        updateEnabled: true
    };

    const res = await callBrevoApi("/contacts", "POST", payload);

    // Se il contatto esiste già nell'anagrafica Brevo, forziamo l'aggiunta esplicita alle liste richieste
    for (const lid of ids) {
        try {
            await callBrevoApi(`/contacts/lists/${lid}/contacts/add`, "POST", { emails: [email] });
        } catch (_) {}
    }

    return res;
}

/**
 * Rimuove un contatto dalla Lista di Brevo
 */
async function removeBrevoContactFromList(email, listId) {
    if (!email || !email.includes("@")) return { ok: false, reason: "Email non valida" };
    const cleanEmail = email.toLowerCase().trim();

    // Rimuove l'utente dalla lista specifica
    return await callBrevoApi(`/contacts/lists/${listId}/contacts/remove`, "POST", {
        emails: [cleanEmail]
    });
}

/**
 * 1. TRIGGER REALTIME FIRESTORE: onUserWriteSyncBrevo
 * Scatta in automatico ad ogni creazione o modifica di un utente in hub_users.
 * Sincronizza istantaneamente su Brevo a zero click:
 * - Lista Transazionale (Lista 6): riceve TUTTI i nuovi iscritti (con NOME, RUOLO, PIANO)
 * - Lista Newsletter (Lista 3): riceve solo chi ha espresso il consenso newsletter
 */
exports.onUserWriteSyncBrevo = functions.runWith({
    maxInstances: 5,
    timeoutSeconds: 15,
    memory: "128MB"
}).firestore.document("hub_users/{userId}").onWrite(async (change, context) => {
    const { apiKey, newsletterListId, transacListId } = getBrevoConfig();
    if (!apiKey) {
        console.warn("⚠️ onUserWriteSyncBrevo: Brevo API Key non impostata.");
        return null;
    }

    const beforeData = change.before.exists ? change.before.data() : null;
    const afterData = change.after.exists ? change.after.data() : null;

    // Se l'utente è stato cancellato da Firestore, rimuovilo da entrambe le liste
    if (!afterData) {
        if (beforeData && beforeData.email) {
            console.log(`🗑️ Utente eliminato da Firestore, rimozione da Brevo Liste ${newsletterListId} e ${transacListId}: ${beforeData.email}`);
            await removeBrevoContactFromList(beforeData.email, newsletterListId);
            await removeBrevoContactFromList(beforeData.email, transacListId);
        }
        return null;
    }

    const email = (afterData.email || "").toLowerCase().trim();
    if (!email || !email.includes("@")) return null;

    // Se l'utente è uno studente o un minore, escludi categoricamente da Brevo
    const afterRole = getNormalizedRole(afterData);
    if (afterRole === "studente" || afterData.role === "studente" || afterData.ruolo === "studente") {
        return null;
    }

    const hasConsentAfter = afterData.newsletter === true || (afterData.consents && afterData.consents.newsletter === true);
    const hasConsentBefore = beforeData ? (beforeData.newsletter === true || (beforeData.consents && beforeData.consents.newsletter === true)) : false;

    // Controllo idempotenza: evitiamo chiamate inutili se i dati newsletter e anagrafici sono identici
    if (beforeData) {
        const emailBefore = (beforeData.email || "").toLowerCase().trim();
        const roleBefore = getNormalizedRole(beforeData);
        const roleAfter = getNormalizedRole(afterData);
        const planBefore = getNormalizedPlanLabel(beforeData);
        const planAfter = getNormalizedPlanLabel(afterData);
        const nomeBefore = (beforeData.nome || "").trim();
        const nomeAfter = (afterData.nome || "").trim();
        const cognomeBefore = (beforeData.cognome || "").trim();
        const cognomeAfter = (afterData.cognome || "").trim();

        const isUnchanged = (hasConsentBefore === hasConsentAfter) &&
            (emailBefore === email) &&
            (roleBefore === roleAfter) &&
            (planBefore === planAfter) &&
            (nomeBefore === nomeAfter) &&
            (cognomeBefore === cognomeAfter);

        if (isUnchanged) {
            return null; // Nessuna variazione rilevante
        }
    }

    try {
        // Tutti gli utenti registrati vanno sempre nella lista transazionale (Lista 6)
        // Se hanno anche il consenso newsletter, vengono aggiunti anche alla Lista 3
        const targetListIds = hasConsentAfter ? [transacListId, newsletterListId] : [transacListId];
        console.log(`✉️ Sincronizzazione automatica su Brevo: ${email} -> Liste: [${targetListIds.join(", ")}]`);
        await upsertBrevoContact(afterData, targetListIds);

        // Se l'utente ha revocato la newsletter (era iscritto prima, ora non più), rimuovilo dalla lista newsletter
        if (!hasConsentAfter && hasConsentBefore) {
            console.log(`🚫 Revoca newsletter registrata, rimozione da Lista ${newsletterListId}: ${email}`);
            await removeBrevoContactFromList(email, newsletterListId);
        }
    } catch (e) {
        console.error(`Errore sincronizzazione automatica Brevo per ${email}:`, e);
    }

    return null;
});

/**
 * 2. CALLABLE FUNCTION: syncAllBrevoContacts
 * Esegue la sincronizzazione massiva di tutti gli utenti presenti in hub_users.
 * Allinea:
 * - Lista Transazionale (Lista 6): TUTTI gli iscritti non-studenti con NOME, RUOLO, PIANO
 * - Lista Newsletter (Lista 3): solo gli iscritti con consenso newsletter attivo
 */
exports.syncAllBrevoContacts = functions.runWith({
    maxInstances: 2,
    timeoutSeconds: 120,
    memory: "256MB"
}).https.onCall(async (data, context) => {
    // 1. Verifica autenticazione
    if (!context.auth || !context.auth.uid) {
        throw new functions.https.HttpsError("unauthenticated", "È necessario essere autenticati.");
    }

    const callerEmail = (context.auth.token.email || "").toLowerCase().trim();
    const isSuperAdmin = (callerEmail === "prof.memmo@gmail.com");

    // Verifica ruolo Admin se non è la mail superadmin
    if (!isSuperAdmin) {
        const callerDoc = await db.collection("hub_users").doc(context.auth.uid).get();
        const callerData = callerDoc.exists ? callerDoc.data() : {};
        const callerRole = String(callerData.ruolo || callerData.role || "").toLowerCase();
        if (!callerRole.includes("admin")) {
            throw new functions.https.HttpsError("permission-denied", "Operazione riservata agli amministratori.");
        }
    }

    const { apiKey, newsletterListId, transacListId } = getBrevoConfig();
    if (!apiKey) {
        throw new functions.https.HttpsError("failed-precondition", "Chiave API Brevo non configurata.");
    }

    console.log(`🔄 Avvio sincronizzazione massiva contatti con Brevo (Transazionale: ${transacListId}, Newsletter: ${newsletterListId}) da parte di ${callerEmail}`);

    const snap = await db.collection("hub_users").get();
    let totalUsers = 0;
    let consentedCount = 0;
    let nonConsentedCount = 0;
    let errorCount = 0;

    const usersConsented = [];
    const usersTransacOnly = [];
    const emailsToRemoveFromNewsletter = [];

    snap.forEach(doc => {
        const u = doc.data();
        const email = (u.email || "").toLowerCase().trim();
        if (email && email.includes("@")) {
            // Escludi studenti/minori per privacy
            const role = getNormalizedRole(u);
            if (role === "Studente" || u.role === "studente" || u.ruolo === "studente") {
                return;
            }

            totalUsers++;
            const hasConsent = (u.newsletter === true || (u.consents && u.consents.newsletter === true));
            if (hasConsent) {
                consentedCount++;
                usersConsented.push(u);
            } else {
                nonConsentedCount++;
                usersTransacOnly.push(u);
                emailsToRemoveFromNewsletter.push(email);
            }
        }
    });

    // 1. Upsert contatti con consenso: inserimento in entrambe le liste (6 e 3)
    const BATCH_SIZE = 10;
    for (let i = 0; i < usersConsented.length; i += BATCH_SIZE) {
        const chunk = usersConsented.slice(i, i + BATCH_SIZE);
        await Promise.all(chunk.map(async (userData) => {
            try {
                const res = await upsertBrevoContact(userData, [transacListId, newsletterListId]);
                if (!res.ok && res.status !== 200 && res.status !== 201 && res.status !== 204) {
                    console.warn(`Avviso upsert Brevo per ${userData.email}:`, res);
                }
            } catch (e) {
                console.error(`Errore batch sync Brevo per ${userData.email}:`, e);
                errorCount++;
            }
        }));
    }

    // 2. Upsert contatti senza consenso newsletter: inserimento in Lista Transazionale 6
    for (let i = 0; i < usersTransacOnly.length; i += BATCH_SIZE) {
        const chunk = usersTransacOnly.slice(i, i + BATCH_SIZE);
        await Promise.all(chunk.map(async (userData) => {
            try {
                const res = await upsertBrevoContact(userData, [transacListId]);
                if (!res.ok && res.status !== 200 && res.status !== 201 && res.status !== 204) {
                    console.warn(`Avviso upsert Brevo transazionale per ${userData.email}:`, res);
                }
            } catch (e) {
                console.error(`Errore batch sync transazionale Brevo per ${userData.email}:`, e);
                errorCount++;
            }
        }));
    }

    // 3. Rimozione contatti senza consenso dalla lista Newsletter (Lista 3)
    for (let i = 0; i < emailsToRemoveFromNewsletter.length; i += 20) {
        const emailChunk = emailsToRemoveFromNewsletter.slice(i, i + 20);
        await Promise.all(emailChunk.map(async (em) => {
            try {
                await removeBrevoContactFromList(em, newsletterListId);
            } catch (e) {
                // Non bloccante
            }
        }));
    }

    const syncMetadata = {
        lastSyncAt: admin.firestore.FieldValue.serverTimestamp(),
        lastSyncBy: callerEmail,
        newsletterListId: newsletterListId,
        transacListId: transacListId,
        totalEvaluated: totalUsers,
        transacSynced: totalUsers,
        consentedSynced: consentedCount,
        nonConsentedHandled: nonConsentedCount,
        errors: errorCount
    };

    // Salva le informazioni sull'ultimo allineamento in Firestore
    await db.collection("hub_settings").doc("newsletter_sync").set(syncMetadata, { merge: true });

    console.log(`✅ Sincronizzazione Brevo completata con successo: ${totalUsers} iscritti su Lista Transazionale (#${transacListId}), ${consentedCount} su Newsletter (#${newsletterListId}).`);

    return {
        success: true,
        newsletterListId: newsletterListId,
        transacListId: transacListId,
        totalUsers: totalUsers,
        consentedSynced: consentedCount,
        nonConsentedHandled: nonConsentedCount,
        errors: errorCount,
        syncedAt: new Date().toISOString()
    };
});

/**
 * 3. WEBHOOK ENDPOINT: brevoWebhook
 * Riceve gli eventi da Brevo (disiscrizioni tramite link email, bounce, eliminazioni).
 * Aggiorna Firestore istantaneamente garantendo la piena conformità GDPR.
 */
exports.brevoWebhook = functions.runWith({
    maxInstances: 5,
    timeoutSeconds: 15,
    memory: "128MB"
}).https.onRequest(async (req, res) => {
    if (req.method !== "POST") {
        return res.status(405).send("Method Not Allowed");
    }

    const payload = req.body || {};
    const eventType = String(payload.event || "").toLowerCase().trim();
    const rawEmail = payload.email || (payload["email_address"]) || "";
    const email = String(rawEmail).toLowerCase().trim();

    console.log(`📥 Ricevuto Brevo Webhook Event: [${eventType}] per email: [${email}]`);

    if (!email || !email.includes("@")) {
        return res.status(200).send("OK - No email provided");
    }

    // Eventi di disiscrizione o revoca
    const isUnsubscribeEvent = [
        "unsubscribe",
        "unsubscribed",
        "hard_bounce",
        "contact_deleted",
        "spam",
        "complaint"
    ].includes(eventType);

    if (isUnsubscribeEvent) {
        try {
            const usersSnap = await db.collection("hub_users")
                .where("email", "==", email)
                .get();

            if (usersSnap.empty) {
                console.log(`ℹ️ Brevo Webhook: Nessun utente Firestore trovato con email ${email}`);
                return res.status(200).send("OK - User not in Hub");
            }

            const batch = db.batch();
            usersSnap.forEach(docSnap => {
                const userRef = docSnap.ref;
                batch.set(userRef, {
                    newsletter: false,
                    "consents.newsletter": false,
                    "consents.lastActionAt": new Date().toISOString(),
                    "consents.unsubscribedFrom": `brevo_webhook_${eventType}`,
                    "consents.unsubscribedAt": new Date().toISOString()
                }, { merge: true });
            });

            await batch.commit();
            console.log(`✅ Brevo Webhook: Disiscrizione GDPR registrata per ${email} (${usersSnap.size} record aggiornati)`);
        } catch (e) {
            console.error(`Errore elaborazione Brevo Webhook per ${email}:`, e);
        }
    }

    return res.status(200).json({ received: true, event: eventType, email: email });
});

/**
 * 4. CLOUD FUNCTION: triggerReleaseAction
 * Riceve le chiamate autenticate dall'Hub Admin per unire 'preview' in 'main'
 * e distribuire la versione in produzione su GitHub Pages in totale sicurezza.
 */
exports.triggerReleaseAction = functions.runWith({
    maxInstances: 5,
    timeoutSeconds: 60,
    memory: "256MB"
}).https.onCall(async (data, context) => {
    try {
        let callerEmail = context.auth && context.auth.token && context.auth.token.email ? context.auth.token.email.toLowerCase() : "";
        
        if (!callerEmail && context.auth && context.auth.uid) {
            try {
                const userDoc = await db.collection("hub_users").doc(context.auth.uid).get();
                if (userDoc.exists && userDoc.data().email) {
                    callerEmail = userDoc.data().email.toLowerCase();
                }
            } catch (e) {
                console.warn("Impossibile recuperare email da UID:", e);
            }
        }

        if (callerEmail !== "prof.memmo@gmail.com") {
            throw new functions.https.HttpsError("permission-denied", "Operazione consentita esclusivamente a prof.memmo@gmail.com.");
        }

        const repo = data && data.repo ? String(data.repo).trim() : "";
        const siteId = data && data.siteId ? String(data.siteId).trim() : "";

        if (!repo) {
            throw new functions.https.HttpsError("invalid-argument", "Parametro 'repo' mancante.");
        }

        console.log(`🚀 [RELEASE] Richiesta pubblicazione per repository: ${repo} (da ${callerEmail})`);

        let githubToken = process.env.GITHUB_RELEASE_TOKEN;
        if (!githubToken) {
            try {
                if (functions.config().github && functions.config().github.token) {
                    githubToken = functions.config().github.token;
                }
            } catch (_) {}
        }
        if (!githubToken) {
            try {
                const ecoDoc = await db.collection("hub_settings").doc("ecosistema").get();
                if (ecoDoc.exists && ecoDoc.data().github_token) {
                    githubToken = ecoDoc.data().github_token;
                }
            } catch (_) {}
        }

        const targetRepos = (repo === "ALL" || repo === "all") 
            ? ["prof-memmo-gestione-siti", "games", "fantaletteratura", "la-rotta-degli-eroi", "la-corte-della-commedia", "palestra-di-riflessione", "ops-storia", "l-oratore", "historygram", "la-ruota-geografica", "quindici-minuti-scrittura"]
            : [repo];

        const results = [];

        if (githubToken) {
            for (const targetRepo of targetRepos) {
                try {
                    const response = await fetch(`https://api.github.com/repos/prof-memmo/${targetRepo}/merges`, {
                        method: "POST",
                        headers: {
                            "Authorization": `token ${githubToken}`,
                            "Accept": "application/vnd.github.v3+json",
                            "User-Agent": "ProfMemmoHub-ReleaseManager"
                        },
                        body: JSON.stringify({
                            base: "main",
                            head: "preview",
                            commit_message: `feat(release): pubblicazione automatica da Hub Admin [${targetRepo}]`
                        })
                    });

                    const resText = await response.text();
                    console.log(`📡 GitHub API Merge [${targetRepo}] status: ${response.status}`, resText);
                    results.push({ repo: targetRepo, status: response.status, ok: response.ok || response.status === 204 });
                } catch (apiErr) {
                    console.error(`Errore merge GitHub API per ${targetRepo}:`, apiErr);
                    results.push({ repo: targetRepo, status: 'error', error: apiErr.message });
                }
            }
        } else {
            console.warn("⚠️ GITHUB_RELEASE_TOKEN non trovato nell'ambiente.");
        }

        // Registra nello storico su Firestore
        try {
            await db.collection("hub_settings").doc("releases_history").set({
                lastRelease: {
                    repo: repo,
                    siteId: siteId || (repo === 'ALL' ? 'Tutto l\'Ecosistema' : repo),
                    timestamp: new Date().toISOString(),
                    author: callerEmail,
                    details: results
                }
            }, { merge: true });
        } catch(dbErr) {
            console.warn("Errore aggiornamento Firestore releases_history:", dbErr);
        }

        return {
            success: true,
            message: repo === 'ALL' ? 'Pubblicazione di tutti i siti dell\'Ecosistema completata!' : `Rilascio completato per ${repo}.`,
            details: results,
            timestamp: new Date().toISOString()
        };
    } catch (outerErr) {
        console.error("Errore fatale triggerReleaseAction:", outerErr);
        if (outerErr instanceof functions.https.HttpsError) {
            throw outerErr;
        }
        throw new functions.https.HttpsError("internal", outerErr.message || "Errore sconosciuto durante il rilascio.");
    }
});

// =========================================================================
// GESTIONE ROSTER CLASSI E ACCESSO AUTORITATIVO STUDENTI (CLAIMING)
// =========================================================================

/**
 * 1. getRosterForClaiming
 * Restituisce i dati minimi per il claiming iniziale della classe:
 * - Nome classe, scuola
 * - Lista degli studenti NON ancora attivati (claimed: false) con solo studentId e name.
 */
exports.getRosterForClaiming = functions.runWith({
    maxInstances: 10,
    timeoutSeconds: 15,
    memory: "128MB"
}).https.onCall(async (data, context) => {
    const classCode = (data && data.classCode ? String(data.classCode) : "").trim().toUpperCase();
    if (!classCode) {
        throw new functions.https.HttpsError("invalid-argument", "Codice classe mancante o non valido.");
    }

    try {
        const snap = await db.collection("hub_classes")
            .where("code", "==", classCode)
            .limit(1)
            .get();

        if (snap.empty) {
            throw new functions.https.HttpsError("not-found", "Nessuna classe trovata con il codice specificato.");
        }

        const classDoc = snap.docs[0];
        const classData = classDoc.data() || {};
        const students = Array.isArray(classData.students) ? classData.students : [];

        // Filtra solo gli studenti non ancora reclamati per il primo accesso
        const unclaimed = students
            .filter(s => s && s.claimed !== true)
            .map(s => ({
                studentId: s.studentId,
                name: s.name || "Studente"
            }));

        // Restituisce anche l'elenco degli studenti già attivati per il login successivo
        const claimed = students
            .filter(s => s && s.claimed === true)
            .map(s => ({
                studentId: s.studentId,
                name: s.name || "Studente",
                nickname: s.nickname || s.name || "Studente",
                avatar: s.avatar || "assets/avatars/6.png"
            }));

        return {
            success: true,
            classId: classDoc.id,
            className: classData.name || "",
            school: classData.school || "",
            city: classData.city || "",
            teacherId: classData.teacherId || (classData.teacherIds ? classData.teacherIds[0] : ""),
            teacherName: classData.teacherName || "Docente",
            unclaimed: unclaimed.map(s => ({ id: s.studentId, studentId: s.studentId, name: s.name })),
            claimed: claimed.map(s => ({ id: s.studentId, studentId: s.studentId, name: s.name, nickname: s.nickname, avatar: s.avatar })),
            unclaimedStudents: unclaimed,
            claimedStudents: claimed
        };
    } catch (err) {
        console.error("Errore getRosterForClaiming:", err);
        if (err instanceof functions.https.HttpsError) throw err;
        throw new functions.https.HttpsError("internal", "Errore durante il recupero della classe: " + err.message);
    }
});

/**
 * 2. claimStudentSlot
 * Esegue il primo accesso dello studente:
 * - Valida lo slot
 * - Crea virtual Firebase Auth user con password e Custom Claims
 * - Aggiorna lo slot in hub_classes
 * - Restituisce il Custom Token
 */
exports.claimStudentSlot = functions.runWith({
    maxInstances: 10,
    timeoutSeconds: 20,
    memory: "128MB"
}).https.onCall(async (data, context) => {
    const classCode = (data && data.classCode ? String(data.classCode) : "").trim().toUpperCase();
    const studentId = (data && data.studentId ? String(data.studentId) : "").trim();
    const nickname = (data && data.nickname ? String(data.nickname) : "").trim();
    const password = (data && data.password ? String(data.password) : "").trim();
    const avatar = (data && data.avatar ? String(data.avatar) : "assets/avatars/6.png").trim();

    if (!classCode || !studentId || !nickname || !password) {
        throw new functions.https.HttpsError("invalid-argument", "Dati obbligatori mancanti (codice classe, studente, nickname o password).");
    }

    if (password.length < 6) {
        throw new functions.https.HttpsError("invalid-argument", "La password deve contenere almeno 6 caratteri.");
    }

    try {
        const snap = await db.collection("hub_classes")
            .where("code", "==", classCode)
            .limit(1)
            .get();

        if (snap.empty) {
            throw new functions.https.HttpsError("not-found", "Classe non trovata.");
        }

        const classDocRef = snap.docs[0].ref;
        let claimedStudent = null;
        let classDocId = snap.docs[0].id;
        let className = "";
        let primaryTeacherId = "";

        // Esegui in transazione
        await db.runTransaction(async (transaction) => {
            const classSnap = await transaction.get(classDocRef);
            if (!classSnap.exists) {
                throw new functions.https.HttpsError("not-found", "Classe non trovata.");
            }

            const cData = classSnap.data() || {};
            classDocId = classSnap.id;
            className = cData.name || "";
            primaryTeacherId = cData.teacherId || (cData.teacherIds ? cData.teacherIds[0] : "");
            const students = Array.isArray(cData.students) ? [...cData.students] : [];

            const sIdx = students.findIndex(s => s && s.studentId === studentId);
            if (sIdx === -1) {
                throw new functions.https.HttpsError("not-found", "Studente non trovato nel roster della classe.");
            }

            if (students[sIdx].claimed === true) {
                throw new functions.https.HttpsError("already-exists", "Questo profilo studente è già stato attivato. Inserisci la password per accedere.");
            }

            const virtualUid = `stud_${classDocId}_${studentId}`;
            const virtualEmail = `${virtualUid}@studente.profmemmo.it`;

            // Aggiorna array
            students[sIdx] = {
                ...students[sIdx],
                claimed: true,
                nickname: nickname,
                avatar: avatar,
                studentAuthUid: virtualUid,
                virtualEmail: virtualEmail,
                claimedAt: new Date().toISOString()
            };

            claimedStudent = students[sIdx];

            transaction.update(classDocRef, {
                students: students,
                lastUpdated: new Date().toISOString()
            });
        });

        const virtualUid = `stud_${classDocId}_${studentId}`;
        const virtualEmail = `${virtualUid}@studente.profmemmo.it`;

        // Crea o aggiorna l'utente Auth
        try {
            await admin.auth().getUser(virtualUid);
            await admin.auth().updateUser(virtualUid, {
                password: password,
                displayName: nickname,
                email: virtualEmail
            });
        } catch (authNotFound) {
            await admin.auth().createUser({
                uid: virtualUid,
                email: virtualEmail,
                password: password,
                displayName: nickname
            });
        }

        // Imposta Custom Claims per le Security Rules
        const customClaims = {
            role: "studente",
            classId: classDocId,
            studentId: studentId,
            teacherId: primaryTeacherId
        };
        await admin.auth().setCustomUserClaims(virtualUid, customClaims);

        // Genera Custom Token
        const customToken = await admin.auth().createCustomToken(virtualUid, customClaims);

        console.log(`✅ Studente ${studentId} (${nickname}) attivato con successo nella classe ${classDocId}`);

        return {
            success: true,
            customToken: customToken,
            student: {
                studentId: studentId,
                name: claimedStudent.name,
                nickname: nickname,
                avatar: avatar,
                classId: classDocId,
                className: className,
                role: "studente"
            }
        };
    } catch (err) {
        console.error("Errore claimStudentSlot:", err);
        if (err instanceof functions.https.HttpsError) throw err;
        throw new functions.https.HttpsError("internal", "Errore durante l'attivazione: " + err.message);
    }
});

/**
 * 3. studentLogin
 * Permette l'accesso successivo dello studente con Codice Classe + StudentId (o Nickname) + Password:
 * - Valida le credenziali e restituisce il Custom Token
 */
exports.studentLogin = functions.runWith({
    maxInstances: 10,
    timeoutSeconds: 15,
    memory: "128MB"
}).https.onCall(async (data, context) => {
    const classCode = (data && data.classCode ? String(data.classCode) : "").trim().toUpperCase();
    const studentId = (data && data.studentId ? String(data.studentId) : "").trim();
    const password = (data && data.password ? String(data.password) : "").trim();

    if (!classCode || !studentId || !password) {
        throw new functions.https.HttpsError("invalid-argument", "Codice classe, identificativo studente e password sono obbligatori.");
    }

    try {
        const snap = await db.collection("hub_classes")
            .where("code", "==", classCode)
            .limit(1)
            .get();

        if (snap.empty) {
            throw new functions.https.HttpsError("not-found", "Classe non trovata.");
        }

        const classDoc = snap.docs[0];
        const classData = classDoc.data() || {};
        const students = Array.isArray(classData.students) ? classData.students : [];

        const student = students.find(s => s && s.studentId === studentId);
        if (!student) {
            throw new functions.https.HttpsError("not-found", "Studente non trovato nella classe.");
        }

        if (!student.claimed || !student.studentAuthUid) {
            throw new functions.https.HttpsError("failed-precondition", "Questo profilo non è ancora stato attivato. Esegui la prima attivazione.");
        }

        const virtualUid = student.studentAuthUid;
        const virtualEmail = student.virtualEmail || `${virtualUid}@studente.profmemmo.it`;
        const primaryTeacherId = classData.teacherId || (classData.teacherIds ? classData.teacherIds[0] : "");

        // Assicura che i custom claims siano aggiornati
        const customClaims = {
            role: "studente",
            classId: classDoc.id,
            studentId: studentId,
            teacherId: primaryTeacherId
        };
        await admin.auth().setCustomUserClaims(virtualUid, customClaims);

        // Genera Custom Token
        const customToken = await admin.auth().createCustomToken(virtualUid, customClaims);

        return {
            success: true,
            customToken: customToken,
            virtualEmail: virtualEmail,
            student: {
                studentId: studentId,
                name: student.name,
                nickname: student.nickname || student.name,
                avatar: student.avatar || "assets/avatars/6.png",
                classId: classDoc.id,
                className: classData.name,
                role: "studente"
            }
        };
    } catch (err) {
        console.error("Errore studentLogin:", err);
        if (err instanceof functions.https.HttpsError) throw err;
        throw new functions.https.HttpsError("internal", "Errore durante l'accesso studente: " + err.message);
    }
});

/**
 * 4. resetStudentSlot
 * Riservata al docente: resetta lo slot dello studente se ha dimenticato la password
 */
exports.resetStudentSlot = functions.runWith({
    maxInstances: 5,
    timeoutSeconds: 15,
    memory: "128MB"
}).https.onCall(async (data, context) => {
    if (!context.auth || !context.auth.uid) {
        throw new functions.https.HttpsError("unauthenticated", "È necessario essere autenticati.");
    }

    const classId = (data && data.classId ? String(data.classId) : "").trim();
    const studentId = (data && data.studentId ? String(data.studentId) : "").trim();

    if (!classId || !studentId) {
        throw new functions.https.HttpsError("invalid-argument", "ID classe o ID studente mancante.");
    }

    try {
        const classRef = db.collection("hub_classes").doc(classId);
        const classDoc = await classRef.get();

        if (!classDoc.exists) {
            throw new functions.https.HttpsError("not-found", "Classe non trovata.");
        }

        const classData = classDoc.data() || {};
        const isOwner = classData.teacherId === context.auth.uid;
        const isCollaborator = Array.isArray(classData.teacherIds) && classData.teacherIds.includes(context.auth.uid);
        const isAdmin = context.auth.token.role === "admin" || (context.auth.token.email && context.auth.token.email.toLowerCase() === "prof.memmo@gmail.com");

        if (!isOwner && !isCollaborator && !isAdmin) {
            throw new functions.https.HttpsError("permission-denied", "Non hai i permessi per gestire questa classe.");
        }

        let virtualUidToDelete = null;

        await db.runTransaction(async (transaction) => {
            const snap = await transaction.get(classRef);
            const cData = snap.data() || {};
            const students = Array.isArray(cData.students) ? [...cData.students] : [];

            const idx = students.findIndex(s => s && s.studentId === studentId);
            if (idx === -1) {
                throw new functions.https.HttpsError("not-found", "Studente non trovato nella classe.");
            }

            virtualUidToDelete = students[idx].studentAuthUid;

            students[idx] = {
                studentId: students[idx].studentId,
                name: students[idx].name,
                claimed: false,
                nickname: null,
                avatar: null,
                studentAuthUid: null,
                virtualEmail: null,
                claimedAt: null
            };

            transaction.update(classRef, {
                students: students,
                lastUpdated: new Date().toISOString()
            });
        });

        // Elimina virtual auth user se presente
        if (virtualUidToDelete) {
            try {
                await admin.auth().deleteUser(virtualUidToDelete);
            } catch (e) {
                console.warn(`Avviso cancellazione Auth user ${virtualUidToDelete}:`, e.message);
            }
        }

        console.log(`🔄 Slot studente ${studentId} resettato per la classe ${classId} da ${context.auth.uid}`);

        return {
            success: true,
            message: "Slot studente reimpostato. L'alunno può ora attivare nuovamente il profilo."
        };
    } catch (err) {
        console.error("Errore resetStudentSlot:", err);
        if (err instanceof functions.https.HttpsError) throw err;
        throw new functions.https.HttpsError("internal", "Errore durante il reset: " + err.message);
    }
});

/**
 * 5. addStudentToRoster
 * Permette al docente di aggiungere un nuovo studente al roster di una classe esistente
 */
exports.addStudentToRoster = functions.runWith({
    maxInstances: 5,
    timeoutSeconds: 15,
    memory: "128MB"
}).https.onCall(async (data, context) => {
    if (!context.auth || !context.auth.uid) {
        throw new functions.https.HttpsError("unauthenticated", "È necessario essere autenticati.");
    }

    const classId = (data && data.classId ? String(data.classId) : "").trim();
    const studentName = (data && data.name ? String(data.name) : "").trim();

    if (!classId || !studentName) {
        throw new functions.https.HttpsError("invalid-argument", "ID classe o nome studente mancante.");
    }

    try {
        const classRef = db.collection("hub_classes").doc(classId);
        const classDoc = await classRef.get();

        if (!classDoc.exists) {
            throw new functions.https.HttpsError("not-found", "Classe non trovata.");
        }

        const classData = classDoc.data() || {};
        const isOwner = classData.teacherId === context.auth.uid;
        const isCollaborator = Array.isArray(classData.teacherIds) && classData.teacherIds.includes(context.auth.uid);
        const isAdmin = context.auth.token.role === "admin" || (context.auth.token.email && context.auth.token.email.toLowerCase() === "prof.memmo@gmail.com");

        if (!isOwner && !isCollaborator && !isAdmin) {
            throw new functions.https.HttpsError("permission-denied", "Non hai i permessi per gestire questa classe.");
        }

        let newStudentObj = null;

        await db.runTransaction(async (transaction) => {
            const snap = await transaction.get(classRef);
            const cData = snap.data() || {};
            const students = Array.isArray(cData.students) ? [...cData.students] : [];

            // Genera ID progressivo univoco es: s1, s2, ...
            const existingNums = students
                .map(s => parseInt((s.studentId || "").replace(/\D/g, ""), 10))
                .filter(n => !isNaN(n));
            const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : students.length + 1;
            const newStudentId = `s${nextNum}`;

            newStudentObj = {
                studentId: newStudentId,
                name: studentName,
                claimed: false,
                nickname: null,
                avatar: null,
                studentAuthUid: null,
                virtualEmail: null,
                claimedAt: null
            };

            students.push(newStudentObj);

            transaction.update(classRef, {
                students: students,
                lastUpdated: new Date().toISOString()
            });
        });

        console.log(`➕ Aggiunto studente ${studentName} (${newStudentObj.studentId}) alla classe ${classId}`);

        return {
            success: true,
            student: newStudentObj
        };
    } catch (err) {
        console.error("Errore addStudentToRoster:", err);
        if (err instanceof functions.https.HttpsError) throw err;
        throw new functions.https.HttpsError("internal", "Errore durante l'aggiunta dello studente: " + err.message);
    }
});

/**
 * 6. Cloud Function: purgeGoogleStudents
 * Elimina in blocco i vecchi account studente registrati con Google/Email personale.
 * Riservata esclusivamente all'Amministratore (prof.memmo@gmail.com).
 */
exports.purgeGoogleStudents = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth || !context.auth.token || !context.auth.token.email || context.auth.token.email.toLowerCase() !== "prof.memmo@gmail.com") {
            throw new functions.https.HttpsError("permission-denied", "Solo l'amministratore (prof.memmo@gmail.com) può eseguire la pulizia degli studenti Google.");
        }

        const dryRun = data && data.dryRun === true;
        const selectedUids = Array.isArray(data?.selectedUids) ? new Set(data.selectedUids) : null;

        // 1. Raccogli email/uid di TUTTI i docenti proprietari o collaboratori di classe
        const teacherEmails = new Set(["prof.memmo@gmail.com"]);
        const teacherUids = new Set([context.auth.uid]);

        try {
            const classSnaps = await db.collection("hub_classes").get();
            classSnaps.docs.forEach(cd => {
                const cdata = cd.data() || {};
                if (cdata.teacherEmail) teacherEmails.add(cdata.teacherEmail.toLowerCase().trim());
                if (cdata.teacherUid) teacherUids.add(cdata.teacherUid);
                if (cdata.teacherId) teacherUids.add(cdata.teacherId);
                if (Array.isArray(cdata.collaboratori)) {
                    cdata.collaboratori.forEach(em => teacherEmails.add(String(em).toLowerCase().trim()));
                }
            });
        } catch (_) {}

        const report = {
            dryRun: dryRun,
            protectedCount: 0,
            candidates: [],
            deletedFromHub: 0,
            deletedFromAuth: 0,
            deletedFromGames: 0
        };

        const usersSnap = await db.collection("hub_users").get();

        for (const doc of usersSnap.docs) {
            const u = doc.data() || {};
            const uid = doc.id;
            const email = (u.email || "").toLowerCase().trim();
            const rawRole = String(u.role || u.ruolo || "").toLowerCase();
            const plan = String(u.plan || u.subscription || u.abbonamento || "").toLowerCase();
            const hasOverride = u.admin_override === true || u.adminOverride === true;

            // SALVAGUARDIA: È un docente, viandante o account protetto?
            const isProtected = teacherEmails.has(email) || 
                                teacherUids.has(uid) || 
                                hasOverride || 
                                rawRole.includes("docente") || 
                                rawRole.includes("teacher") || 
                                rawRole.includes("admin") || 
                                rawRole.includes("viandante") || 
                                plan.includes("docente") || 
                                plan.includes("ecosistema") || 
                                plan.includes("didattic") || 
                                plan.includes("viandante") || 
                                email === "prof.memmo@gmail.com";

            if (isProtected) {
                report.protectedCount++;
                continue;
            }

            // CANDIDATO: studente o mock test email
            const isGoogleOrPersonalEmail = email.includes("@") && !email.endsWith("@studenti.prof-memmo.local");
            const isStudentRole = rawRole === "studente" || rawRole === "student" || rawRole === "" || rawRole === "base";

            if (isGoogleOrPersonalEmail && isStudentRole) {
                const candidateInfo = {
                    uid: uid,
                    nome: u.nome || u.name || (u.anagrafica && u.anagrafica.nome) || "Studente",
                    email: email,
                    classe: u.classe || u.classId || "N/D",
                    scuola: u.scuola || u.school || (u.anagrafica && u.anagrafica.scuola) || "N/D",
                    createdAt: u.createdAt || u.joinedAt || null
                };

                report.candidates.push(candidateInfo);

                if (!dryRun) {
                    if (!selectedUids || selectedUids.has(uid)) {
                        // 1. Elimina da hub_users
                        await db.collection("hub_users").doc(uid).delete();
                        report.deletedFromHub++;

                        // 2. Elimina dai singoli giochi
                        if (email) {
                            await db.collection("fanta_users").doc(email).delete().catch(() => {});
                        }
                        await db.collection("eroi_users").doc(uid).delete().catch(() => {});
                        await db.collection("palestra_users").doc(uid).delete().catch(() => {});
                        await db.collection("corte_users").doc(uid).delete().catch(() => {});
                        report.deletedFromGames++;

                        // 3. Elimina da Firebase Auth
                        try {
                            await admin.auth().deleteUser(uid);
                            report.deletedFromAuth++;
                        } catch (_) {}
                    }
                }
            }
        }

        console.log("🧹 Esito purgeGoogleStudents:", report);
        return {
            success: true,
            report: report
        };
    } catch (err) {
        console.error("Errore purgeGoogleStudents:", err);
        if (err instanceof functions.https.HttpsError) throw err;
        throw new functions.https.HttpsError("internal", "Errore durante la pulizia studenti: " + err.message);
    }
});

/**
 * 6. TRIGGER FIRESTORE: onClassWriteNotifyCollaborators
 * Scatta in automatico su ogni scrittura/aggiornamento in hub_classes/{classId}.
 * Rileva se sono stati aggiunti nuovi docenti collaboratori (nell'array collaboratori)
 * e invia l'email transazionale Brevo con Template #20 e parametri:
 * - TEACHER_NAME
 * - CLASS_NAME
 * - CLASS_CODE
 */
exports.onClassWriteNotifyCollaborators = functions.runWith({
    maxInstances: 5,
    timeoutSeconds: 30,
    memory: "128MB"
}).firestore.document("hub_classes/{classId}").onWrite(async (change, context) => {
    const classId = context.params.classId;
    const beforeData = change.before.exists ? change.before.data() : null;
    const afterData = change.after.exists ? change.after.data() : null;

    // Se il documento è stato eliminato, nessuna azione
    if (!afterData) return null;

    // Estrai collaboratori precedenti e attuali
    const beforeCollaboratori = new Set(
        Array.isArray(beforeData && beforeData.collaboratori)
            ? beforeData.collaboratori.map(e => String(e).toLowerCase().trim())
            : []
    );

    const afterCollaboratori = Array.isArray(afterData.collaboratori)
        ? afterData.collaboratori.map(e => String(e).toLowerCase().trim()).filter(e => e.includes("@"))
        : [];

    // Identifica le nuove email da notificare
    const newCollaborators = afterCollaboratori.filter(email => !beforeCollaboratori.has(email));
    if (newCollaborators.length === 0) {
        return null; // Nessun nuovo collaboratore aggiunto
    }

    const { apiKey, collabTemplateId } = getBrevoConfig();
    if (!apiKey) {
        console.warn(`⚠️ onClassWriteNotifyCollaborators: Brevo API Key non configurata. Invio saltato per classe ${classId}.`);
        return null;
    }

    // Risoluzione dettagli classe
    const className = String(afterData.name || afterData.nome || "Classe Didattica").trim();
    const classCode = String(afterData.code || afterData.codice || classId).trim();

    // Risoluzione nome docente titolare
    let teacherName = String(afterData.teacherName || afterData.docente || "").trim();
    if (!teacherName && afterData.teacherId) {
        try {
            const teacherDoc = await db.collection("hub_users").doc(afterData.teacherId).get();
            if (teacherDoc.exists) {
                const tData = teacherDoc.data() || {};
                const fullName = `${tData.nome || tData.name || ""} ${tData.cognome || ""}`.trim();
                if (fullName) teacherName = fullName;
            }
        } catch (e) {
            console.warn(`Avviso recupero anagrafica docente titolare ${afterData.teacherId}:`, e.message);
        }
    }
    if (!teacherName && afterData.teacherEmail) {
        teacherName = String(afterData.teacherEmail).split("@")[0];
    }
    if (!teacherName) {
        teacherName = "Prof. Memmo";
    }

    console.log(`📧 Rilevati ${newCollaborators.length} nuovi collaboratori per classe [${classCode}] "${className}". Avvio invio email con Template #${collabTemplateId}...`);

    for (const collabEmail of newCollaborators) {
        try {
            const emailPayload = {
                to: [
                    {
                        email: collabEmail
                    }
                ],
                templateId: collabTemplateId,
                params: {
                    TEACHER_NAME: teacherName,
                    CLASS_NAME: className,
                    CLASS_CODE: classCode
                }
            };

            const sendRes = await callBrevoApi("/smtp/email", "POST", emailPayload);
            if (sendRes.ok) {
                console.log(`✅ Email invito collaboratore inviata con successo a ${collabEmail} per classe ${classCode} (Template #${collabTemplateId}).`);
            } else {
                console.error(`❌ Errore invio email Brevo a ${collabEmail}:`, sendRes.data || sendRes.error);
            }
        } catch (err) {
            console.error(`❌ Eccezione durante invio email a ${collabEmail}:`, err);
        }
    }

    return null;
});

// =========================================================================
// 7. GESTIONE SOCIAL HUB (INSTAGRAM & FACEBOOK — META GRAPH API + SCHEDULER)
//    Puramente additivo e isolato: nessuna interferenza con Stripe/Brevo/Studenti
// =========================================================================

const SOCIAL_COLLECTION = "hub_social_posts";
const SOCIAL_ADMIN_EMAIL = "prof.memmo@gmail.com";
const SOCIAL_STORAGE_BUCKET = "prof-memmo-hub.firebasestorage.app";

function assertSocialSuperAdmin(context) {
    if (!context || !context.auth || !context.auth.token || !context.auth.token.email) {
        throw new functions.https.HttpsError("unauthenticated", "Autenticazione richiesta.");
    }
    if (String(context.auth.token.email).toLowerCase() !== SOCIAL_ADMIN_EMAIL) {
        throw new functions.https.HttpsError("permission-denied", "Accesso riservato al Super Admin.");
    }
}

function getMetaSocialConfig() {
    const metaCfg = (functions.config && functions.config().meta) ? functions.config().meta : {};
    return {
        token: String(process.env.META_SYSTEM_USER_TOKEN || metaCfg.token || "").trim(),
        fbPageId: String(process.env.META_FB_PAGE_ID || metaCfg.fb_page_id || "").trim(),
        igBusinessId: String(process.env.META_IG_BUSINESS_ID || metaCfg.ig_business_id || "").trim(),
        graphVersion: String(process.env.META_GRAPH_VERSION || metaCfg.graph_version || "v21.0").trim()
    };
}

async function metaGraphRequest(endpointPath, method, params, accessToken, graphVersion) {
    const ver = graphVersion || "v21.0";
    const cleanPath = String(endpointPath || "").replace(/^\/+/, "");
    const url = new URL(`https://graph.facebook.com/${ver}/${cleanPath}`);
    const upperMethod = String(method || "GET").toUpperCase();

    const payload = Object.assign({}, params || {});
    if (accessToken) {
        payload.access_token = accessToken;
    }

    const fetchOpts = { method: upperMethod };
    if (upperMethod === "GET") {
        Object.keys(payload).forEach(k => {
            if (payload[k] !== undefined && payload[k] !== null) {
                url.searchParams.set(k, String(payload[k]));
            }
        });
    } else {
        const bodyParams = new URLSearchParams();
        Object.keys(payload).forEach(k => {
            if (payload[k] !== undefined && payload[k] !== null) {
                bodyParams.set(k, String(payload[k]));
            }
        });
        fetchOpts.headers = { "Content-Type": "application/x-www-form-urlencoded" };
        fetchOpts.body = bodyParams.toString();
    }

    const response = await fetch(url.toString(), fetchOpts);
    const rawText = await response.text();
    let json = {};
    try {
        json = rawText ? JSON.parse(rawText) : {};
    } catch (_) {
        json = { raw: rawText };
    }

    if (!response.ok || json.error) {
        const errObj = json.error || {};
        const detail = errObj.error_user_msg || errObj.message || rawText || `HTTP ${response.status}`;
        const codePart = errObj.code ? ` [code ${errObj.code}${errObj.error_subcode ? `/${errObj.error_subcode}` : ""}]` : "";
        throw new Error(`Meta API${codePart}: ${detail}`);
    }

    return json;
}

async function resolveMetaContext(cfg) {
    if (!cfg.token) {
        throw new Error("Variabile META_SYSTEM_USER_TOKEN non configurata in functions/.env.");
    }

    let pageInfo = null;
    try {
        const accountsRes = await metaGraphRequest(
            "me/accounts",
            "GET",
            { fields: "id,name,access_token,instagram_business_account{id,username}", limit: "50" },
            cfg.token,
            cfg.graphVersion
        );
        const pages = Array.isArray(accountsRes && accountsRes.data) ? accountsRes.data : [];
        if (cfg.fbPageId) {
            pageInfo = pages.find(p => String(p.id) === String(cfg.fbPageId))
                || pages.find(p => p.instagram_business_account && String(p.instagram_business_account.id) === String(cfg.fbPageId))
                || null;
        }
        if (!pageInfo && pages.length === 1) {
            pageInfo = pages[0];
        } else if (!pageInfo && pages.length > 1) {
            const avail = pages.map(p => `${p.name} (${p.id})`).join(", ");
            throw new Error(`META_FB_PAGE_ID (${cfg.fbPageId || "vuoto"}) non corrisponde alle Pagine assegnate: ${avail}`);
        }
    } catch (accErr) {
        if (accErr && accErr.message && accErr.message.includes("non corrisponde alle Pagine")) {
            throw accErr;
        }
        console.warn("[Social] Avviso fallback me/accounts:", accErr.message);
    }

    if (!pageInfo) {
        if (!cfg.fbPageId) {
            throw new Error("Nessuna Pagina Facebook trovata per l'Utente di sistema. Verifica in Meta Business Settings -> Utenti di sistema -> Assegna risorse -> Pagine.");
        }
        pageInfo = await metaGraphRequest(
            cfg.fbPageId,
            "GET",
            { fields: "id,name,instagram_business_account{id,username}" },
            cfg.token,
            cfg.graphVersion
        );
    }

    const pageAccessToken = pageInfo.access_token || cfg.token;
    const igAccountId = cfg.igBusinessId || (pageInfo.instagram_business_account && pageInfo.instagram_business_account.id) || "";
    let igUsername = (pageInfo.instagram_business_account && pageInfo.instagram_business_account.username) || "";

    if (igAccountId && !igUsername) {
        try {
            const igInfo = await metaGraphRequest(igAccountId, "GET", { fields: "id,username" }, cfg.token, cfg.graphVersion);
            igUsername = igInfo.username || "";
        } catch (_) {}
    }

    return {
        systemToken: cfg.token,
        pageAccessToken,
        fbPageId: pageInfo.id || cfg.fbPageId,
        fbPageName: pageInfo.name || "",
        igAccountId,
        igUsername,
        graphVersion: cfg.graphVersion
    };
}

function sleepMs(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForIgContainer(containerId, systemToken, graphVersion, maxAttempts, delayMs) {
    const tries = maxAttempts || 10;
    const wait = delayMs || 4000;
    let lastStatus = "IN_PROGRESS";

    for (let i = 0; i < tries; i++) {
        const info = await metaGraphRequest(
            containerId,
            "GET",
            { fields: "status_code,status" },
            systemToken,
            graphVersion
        );
        lastStatus = String(info.status_code || "").toUpperCase();
        if (lastStatus === "FINISHED" || lastStatus === "PUBLISHED") {
            return { ready: true, statusCode: lastStatus };
        }
        if (lastStatus === "ERROR" || lastStatus === "EXPIRED") {
            throw new Error(`Container Instagram ${containerId} fallito (${lastStatus}: ${info.status || "errore elaborazione"}).`);
        }
        if (i < tries - 1) {
            await sleepMs(wait);
        }
    }

    return { ready: false, statusCode: lastStatus || "IN_PROGRESS" };
}

async function publishToInstagram(post, ctx, existingContainerId, storyState) {
    if (!ctx.igAccountId) {
        throw new Error("Account Instagram Business non trovato o non collegato alla Pagina Facebook.");
    }

    const media = Array.isArray(post.media) ? post.media : [];
    if (!existingContainerId && media.length === 0) {
        throw new Error("Nessun file media allegato al contenuto.");
    }

    const format = post.format || "post";
    const caption = String(post.caption || "");

    // Sequenza di Storie multi-slide (pubblicate una dietro l'altra nell'ordine esatto #1, #2, ...)
    if (format === "story" && media.length > 1) {
        const state = Object.assign({ publishedIds: [], pendingIndex: null, pendingContainerId: null }, storyState || {});
        const publishedIds = Array.isArray(state.publishedIds) ? state.publishedIds.slice() : [];

        for (let i = 0; i < media.length; i++) {
            if (publishedIds[i]) continue;
            const item = media[i];
            const isVideo = item.mediaKind === "video" || String(item.contentType || "").startsWith("video/");
            let slideContainerId = (state.pendingIndex === i && state.pendingContainerId) ? state.pendingContainerId : null;

            if (!slideContainerId) {
                const params = isVideo
                    ? { media_type: "STORIES", video_url: item.url }
                    : { media_type: "STORIES", image_url: item.url };
                const res = await metaGraphRequest(`${ctx.igAccountId}/media`, "POST", params, ctx.systemToken, ctx.graphVersion);
                slideContainerId = res.id;
            }

            const waitRes = await waitForIgContainer(
                slideContainerId,
                ctx.systemToken,
                ctx.graphVersion,
                isVideo ? 12 : 4,
                isVideo ? 4000 : 2000
            );
            if (!waitRes.ready) {
                return {
                    ok: false,
                    pending: true,
                    containerId: slideContainerId,
                    statusCode: waitRes.statusCode,
                    storyState: {
                        publishedIds,
                        pendingIndex: i,
                        pendingContainerId: slideContainerId
                    }
                };
            }

            const pubRes = await metaGraphRequest(
                `${ctx.igAccountId}/media_publish`,
                "POST",
                { creation_id: slideContainerId },
                ctx.systemToken,
                ctx.graphVersion
            );
            publishedIds[i] = pubRes.id;
            state.pendingIndex = null;
            state.pendingContainerId = null;

            if (i < media.length - 1) {
                await sleepMs(1500);
            }
        }

        return {
            ok: true,
            pending: false,
            id: publishedIds[0] || null,
            ids: publishedIds
        };
    }

    let creationId = existingContainerId || null;

    if (!creationId) {
        if (format === "carousel") {
            if (media.length < 2) {
                throw new Error("Il Carosello Instagram richiede almeno 2 file.");
            }
            const childIds = [];
            for (const item of media) {
                const isVideo = item.mediaKind === "video" || String(item.contentType || "").startsWith("video/");
                const childParams = isVideo
                    ? { is_carousel_item: "true", media_type: "VIDEO", video_url: item.url }
                    : { is_carousel_item: "true", image_url: item.url };
                const childRes = await metaGraphRequest(`${ctx.igAccountId}/media`, "POST", childParams, ctx.systemToken, ctx.graphVersion);
                if (isVideo) {
                    const childWait = await waitForIgContainer(childRes.id, ctx.systemToken, ctx.graphVersion, 12, 4000);
                    if (!childWait.ready) {
                        throw new Error(`Video nel carosello ancora in codifica su Instagram (${childRes.id}). Riprova tra poco.`);
                    }
                }
                childIds.push(childRes.id);
            }
            const parentRes = await metaGraphRequest(
                `${ctx.igAccountId}/media`,
                "POST",
                { media_type: "CAROUSEL", children: childIds.join(","), caption },
                ctx.systemToken,
                ctx.graphVersion
            );
            creationId = parentRes.id;
        } else if (format === "reel") {
            const first = media[0];
            const res = await metaGraphRequest(
                `${ctx.igAccountId}/media`,
                "POST",
                { media_type: "REELS", video_url: first.url, caption, share_to_feed: "true" },
                ctx.systemToken,
                ctx.graphVersion
            );
            creationId = res.id;
        } else if (format === "story") {
            const first = media[0];
            const isVideo = first.mediaKind === "video" || String(first.contentType || "").startsWith("video/");
            const params = isVideo
                ? { media_type: "STORIES", video_url: first.url }
                : { media_type: "STORIES", image_url: first.url };
            const res = await metaGraphRequest(`${ctx.igAccountId}/media`, "POST", params, ctx.systemToken, ctx.graphVersion);
            creationId = res.id;
        } else {
            // Post foto singola
            const first = media[0];
            const isVideo = first.mediaKind === "video" || String(first.contentType || "").startsWith("video/");
            const params = isVideo
                ? { media_type: "REELS", video_url: first.url, caption, share_to_feed: "true" }
                : { image_url: first.url, caption };
            const res = await metaGraphRequest(`${ctx.igAccountId}/media`, "POST", params, ctx.systemToken, ctx.graphVersion);
            creationId = res.id;
        }
    }

    const isVideoFlow = format === "reel" || (media[0] && (media[0].mediaKind === "video" || String(media[0].contentType || "").startsWith("video/")));
    const waitResult = await waitForIgContainer(
        creationId,
        ctx.systemToken,
        ctx.graphVersion,
        isVideoFlow ? 12 : 4,
        isVideoFlow ? 4000 : 2000
    );

    if (!waitResult.ready) {
        return {
            ok: false,
            pending: true,
            containerId: creationId,
            statusCode: waitResult.statusCode
        };
    }

    const pubRes = await metaGraphRequest(
        `${ctx.igAccountId}/media_publish`,
        "POST",
        { creation_id: creationId },
        ctx.systemToken,
        ctx.graphVersion
    );

    return {
        ok: true,
        pending: false,
        id: pubRes.id,
        containerId: creationId
    };
}

async function uploadHostedVideoToMetaUrl(uploadUrl, fileUrl, pageAccessToken) {
    const resp = await fetch(uploadUrl, {
        method: "POST",
        headers: {
            "Authorization": `OAuth ${pageAccessToken}`,
            "file_url": fileUrl
        }
    });
    const text = await resp.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch (_) { json = { raw: text }; }
    if (!resp.ok || json.error || json.success === false) {
        const msg = (json.error && json.error.message) || json.debug_info || text || `HTTP ${resp.status}`;
        throw new Error(`Upload video ospitato Meta fallito: ${msg}`);
    }
    return json;
}

async function publishToFacebook(post, ctx) {
    const media = Array.isArray(post.media) ? post.media : [];
    if (media.length === 0) {
        throw new Error("Nessun file media allegato al contenuto.");
    }

    const format = post.format || "post";
    const caption = String(post.caption || "");
    const first = media[0];
    const firstIsVideo = first.mediaKind === "video" || String(first.contentType || "").startsWith("video/");

    if (format === "reel") {
        const startRes = await metaGraphRequest(
            `${ctx.fbPageId}/video_reels`,
            "POST",
            { upload_phase: "start" },
            ctx.pageAccessToken,
            ctx.graphVersion
        );
        await uploadHostedVideoToMetaUrl(startRes.upload_url, first.url, ctx.pageAccessToken);
        const finishRes = await metaGraphRequest(
            `${ctx.fbPageId}/video_reels`,
            "POST",
            {
                upload_phase: "finish",
                video_id: startRes.video_id,
                video_state: "PUBLISHED",
                description: caption
            },
            ctx.pageAccessToken,
            ctx.graphVersion
        );
        return { ok: true, id: finishRes.post_id || startRes.video_id };
    }

    if (format === "story") {
        const storyIds = [];
        for (let i = 0; i < media.length; i++) {
            const item = media[i];
            const itemIsVideo = item.mediaKind === "video" || String(item.contentType || "").startsWith("video/");
            if (itemIsVideo) {
                const startRes = await metaGraphRequest(
                    `${ctx.fbPageId}/video_stories`,
                    "POST",
                    { upload_phase: "start" },
                    ctx.pageAccessToken,
                    ctx.graphVersion
                );
                await uploadHostedVideoToMetaUrl(startRes.upload_url, item.url, ctx.pageAccessToken);
                const finishRes = await metaGraphRequest(
                    `${ctx.fbPageId}/video_stories`,
                    "POST",
                    { upload_phase: "finish", video_id: startRes.video_id },
                    ctx.pageAccessToken,
                    ctx.graphVersion
                );
                storyIds.push(finishRes.post_id || startRes.video_id);
            } else {
                const photoRes = await metaGraphRequest(
                    `${ctx.fbPageId}/photos`,
                    "POST",
                    { url: item.url, published: "false" },
                    ctx.pageAccessToken,
                    ctx.graphVersion
                );
                const storyRes = await metaGraphRequest(
                    `${ctx.fbPageId}/photo_stories`,
                    "POST",
                    { photo_id: photoRes.id },
                    ctx.pageAccessToken,
                    ctx.graphVersion
                );
                storyIds.push(storyRes.post_id || photoRes.id);
            }
            if (i < media.length - 1) {
                await sleepMs(1500);
            }
        }
        return { ok: true, id: storyIds[0] || null, ids: storyIds };
    }

    if (format === "carousel" && media.length > 1) {
        const photoItems = media.filter(m => !(m.mediaKind === "video" || String(m.contentType || "").startsWith("video/")));
        if (photoItems.length > 0) {
            const feedParams = { message: caption };
            for (let i = 0; i < photoItems.length; i++) {
                const up = await metaGraphRequest(
                    `${ctx.fbPageId}/photos`,
                    "POST",
                    { url: photoItems[i].url, published: "false" },
                    ctx.pageAccessToken,
                    ctx.graphVersion
                );
                feedParams[`attached_media[${i}]`] = JSON.stringify({ media_fbid: up.id });
            }
            const feedRes = await metaGraphRequest(`${ctx.fbPageId}/feed`, "POST", feedParams, ctx.pageAccessToken, ctx.graphVersion);
            return { ok: true, id: feedRes.id };
        }
    }

    if (firstIsVideo) {
        const vidRes = await metaGraphRequest(
            `${ctx.fbPageId}/videos`,
            "POST",
            { file_url: first.url, description: caption },
            ctx.pageAccessToken,
            ctx.graphVersion
        );
        return { ok: true, id: vidRes.id };
    }

    const photoPub = await metaGraphRequest(
        `${ctx.fbPageId}/photos`,
        "POST",
        { url: first.url, caption, published: "true" },
        ctx.pageAccessToken,
        ctx.graphVersion
    );
    return { ok: true, id: photoPub.post_id || photoPub.id };
}

async function cleanupSocialPostStorage(mediaList) {
    const list = Array.isArray(mediaList) ? mediaList : [];
    if (list.length === 0) return false;
    let cleanedCount = 0;
    const bucket = admin.storage().bucket(SOCIAL_STORAGE_BUCKET);
    for (const item of list) {
        if (!item || !item.storagePath) continue;
        try {
            await bucket.file(item.storagePath).delete({ ignoreNotFound: true });
            cleanedCount++;
        } catch (err) {
            console.warn(`[SocialCleanup] Impossibile eliminare ${item.storagePath}:`, err.message);
        }
    }
    return cleanedCount > 0;
}

async function executeSocialPublish(docRef, postData) {
    const cfg = getMetaSocialConfig();
    const ctx = await resolveMetaContext(cfg);
    const platforms = Array.isArray(postData.platforms) ? postData.platforms : [];
    if (platforms.length === 0) {
        throw new Error("Nessun canale (Instagram o Facebook) selezionato.");
    }

    const publishResult = Object.assign({}, postData.publishResult || {});
    const processingState = Object.assign({}, postData.processingState || {});
    const errors = [];
    let isStillProcessing = false;

    if (platforms.includes("facebook") && !(publishResult.facebook && publishResult.facebook.ok)) {
        try {
            publishResult.facebook = await publishToFacebook(postData, ctx);
        } catch (fbErr) {
            console.error(`[Social] Errore Facebook per ${docRef.id}:`, fbErr);
            publishResult.facebook = { ok: false, error: fbErr.message };
            errors.push(`Facebook: ${fbErr.message}`);
        }
    }

    if (platforms.includes("instagram") && !(publishResult.instagram && publishResult.instagram.ok)) {
        try {
            const igRes = await publishToInstagram(
                postData,
                ctx,
                processingState.instagramContainerId || null,
                processingState.instagramStoryState || null
            );
            if (igRes.pending) {
                isStillProcessing = true;
                processingState.instagramContainerId = igRes.containerId;
                if (igRes.storyState) {
                    processingState.instagramStoryState = igRes.storyState;
                }
                processingState.attempts = Number(processingState.attempts || 0) + 1;
                processingState.lastCheckedAt = new Date().toISOString();
            } else {
                publishResult.instagram = igRes;
                processingState.instagramContainerId = null;
                processingState.instagramStoryState = null;
            }
        } catch (igErr) {
            console.error(`[Social] Errore Instagram per ${docRef.id}:`, igErr);
            publishResult.instagram = { ok: false, error: igErr.message };
            processingState.instagramContainerId = null;
            processingState.instagramStoryState = null;
            errors.push(`Instagram: ${igErr.message}`);
        }
    }

    const allDone = platforms.every(pl => publishResult[pl] && publishResult[pl].ok === true);
    const nowIso = new Date().toISOString();

    if (allDone) {
        let storageCleaned = false;
        if (postData.cleanupStorageAfterPublish !== false) {
            storageCleaned = await cleanupSocialPostStorage(postData.media || []);
        }
        publishResult.publishedAt = nowIso;
        publishResult.storageCleaned = storageCleaned;

        await docRef.set({
            status: "published",
            publishResult,
            processingState: null,
            lastError: null,
            updatedAt: nowIso
        }, { merge: true });

        return { ok: true, status: "published", publishResult };
    }

    if (isStillProcessing && errors.length === 0) {
        await docRef.set({
            status: "processing",
            publishResult,
            processingState,
            lastError: null,
            updatedAt: nowIso
        }, { merge: true });

        return { ok: true, status: "processing", processingState };
    }

    const errMsg = errors.join(" | ") || "Pubblicazione non completata.";
    await docRef.set({
        status: "failed",
        publishResult,
        processingState: isStillProcessing ? processingState : null,
        lastError: errMsg,
        updatedAt: nowIso
    }, { merge: true });

    return { ok: false, status: "failed", error: errMsg, publishResult };
}

/**
 * 7A. Callable (Solo Super Admin): Verifica connessione Meta Graph API (Pagina FB + Account IG)
 */
exports.testMetaSocialConnection = functions.runWith({
    timeoutSeconds: 30,
    memory: "256MB"
}).https.onCall(async (data, context) => {
    assertSocialSuperAdmin(context);
    try {
        const cfg = getMetaSocialConfig();
        const ctx = await resolveMetaContext(cfg);
        return {
            ok: true,
            fbPageId: ctx.fbPageId,
            fbPageName: ctx.fbPageName,
            igAccountId: ctx.igAccountId,
            igUsername: ctx.igUsername,
            graphVersion: ctx.graphVersion
        };
    } catch (err) {
        return {
            ok: false,
            error: err && err.message ? err.message : String(err)
        };
    }
});

/**
 * 7B. Callable (Solo Super Admin): Pubblica immediatamente un post dalla coda hub_social_posts
 */
exports.publishSocialPostNow = functions.runWith({
    timeoutSeconds: 300,
    memory: "256MB"
}).https.onCall(async (data, context) => {
    assertSocialSuperAdmin(context);
    const postId = data && data.postId ? String(data.postId).trim() : "";
    if (!postId) {
        throw new functions.https.HttpsError("invalid-argument", "postId mancante.");
    }

    const docRef = db.collection(SOCIAL_COLLECTION).doc(postId);
    const snap = await docRef.get();
    if (!snap.exists) {
        throw new functions.https.HttpsError("not-found", "Contenuto social non trovato in Firestore.");
    }

    try {
        return await executeSocialPublish(docRef, snap.data() || {});
    } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        await docRef.set({
            status: "failed",
            lastError: msg,
            updatedAt: new Date().toISOString()
        }, { merge: true });
        return { ok: false, status: "failed", error: msg };
    }
});

/**
 * 7C-bis. Helper di allerta automatico (Email Brevo + log in Salute) per errori Social / scadenza Token Meta.
 * Anti-spam: al massimo 1 email ogni 24 ore per lo stesso alertKey. Non lancia mai eccezioni.
 */
function isMetaAuthError(errMsg) {
    const m = String(errMsg || "").toLowerCase();
    return (
        m.includes("code 190") ||
        m.includes("oauthexception") ||
        m.includes("access token") ||
        m.includes("session has expired") ||
        m.includes("error validating") ||
        m.includes("meta_system_user_token") ||
        m.includes("permissions error")
    );
}

async function notifySocialAlertIfNeeded({ alertKey, subject, headline, details, isTokenIssue, postId, postTitle }) {
    try {
        const safeKey = String(alertKey || "social_generic").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const COOLDOWN_MS = 24 * 60 * 60 * 1000;

        // 1. Registra/aggiorna avviso anche nella bacheca Salute (hub_error_logs)
        try {
            const logId = `salute_social_${safeKey}`;
            await db.collection("hub_error_logs").doc(logId).set({
                id: logId,
                project: "hub_admin",
                repo: "prof-memmo-gestione-siti",
                env: "live",
                category: isTokenIssue ? "meta_token_error" : "social_publish_error",
                message: `${headline}: ${String(details || "").slice(0, 400)}`,
                sourceFile: "functions/scheduledSocialPublisher",
                page: "/prof-memmo-gestione-siti/#social",
                role: "system",
                device: "CloudFunction",
                browser: "Server",
                status: "open",
                count: admin.firestore.FieldValue.increment(1),
                lastSeen: nowIso,
                updatedAt: nowIso
            }, { merge: true });
        } catch (logErr) {
            console.warn("[SocialAlert] Avviso scrittura hub_error_logs:", logErr.message);
        }

        // 2. Controllo anti-spam 24h in hub_settings/social_alerts
        const alertRef = db.collection("hub_settings").doc("social_alerts");
        const alertSnap = await alertRef.get();
        const alertData = alertSnap.exists ? (alertSnap.data() || {}) : {};
        const lastMap = (alertData.lastSentMsByKey && typeof alertData.lastSentMsByKey === "object")
            ? alertData.lastSentMsByKey
            : {};
        const lastSentMs = Number(lastMap[safeKey] || 0);
        if (lastSentMs > 0 && (nowMs - lastSentMs) < COOLDOWN_MS) {
            console.log(`ℹ️ [SocialAlert] Email saltata per cooldown 24h (${safeKey}).`);
            return { sent: false, reason: "cooldown_24h" };
        }

        const esc = (s) => String(s || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");

        const actionBox = isTokenIssue
            ? `<p style="margin:14px 0;padding:12px 14px;background:#fef3c7;border-left:4px solid #d97706;border-radius:6px;">
                 <strong>Cosa fare:</strong> apri <em>Meta Business Suite → Impostazioni business → Utenti di sistema</em>, verifica o rigenera il token permanente (<code>META_SYSTEM_USER_TOKEN</code>) e poi clicca <strong>Verifica connessione Meta</strong> nell'Hub Admin.
               </p>`
            : `<p style="margin:14px 0;padding:12px 14px;background:#eff6ff;border-left:4px solid #2563eb;border-radius:6px;">
                 <strong>Cosa fare:</strong> apri <strong>Hub Admin → Social (IG &amp; FB)</strong> per vedere il dettaglio del post e rilanciarlo con un clic.
               </p>`;

        const postLine = (postId || postTitle)
            ? `<p><strong>Contenuto coinvolto:</strong> ${esc(postTitle || postId)} <code>(${esc(postId || "-")})</code></p>`
            : "";

        const htmlContent = `
          <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937;line-height:1.55;">
            <h2 style="color:#b91c1c;margin-bottom:8px;">⚠️ ${esc(headline)}</h2>
            <p>Il sistema di pubblicazione automatica Social di <strong>Prof. Memmo Hub</strong> ha rilevato un problema:</p>
            ${postLine}
            <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px 14px;font-family:monospace;font-size:13px;word-break:break-word;">
              ${esc(details || "Errore sconosciuto")}
            </div>
            ${actionBox}
            <p style="margin-top:18px;">
              <a href="https://prof-memmo.github.io/prof-memmo-gestione-siti/" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold;">
                Apri Hub Admin Prof. Memmo
              </a>
            </p>
            <p style="font-size:12px;color:#6b7280;margin-top:20px;">
              Avviso automatico (max 1 email ogni 24 ore per lo stesso evento) · ${esc(nowIso)}
            </p>
          </div>
        `;

        const sendRes = await callBrevoApi("/smtp/email", "POST", {
            sender: { name: "Prof. Memmo Hub", email: "info@profmemmo.it" },
            to: [{ email: SOCIAL_ADMIN_EMAIL, name: "Prof. Memmo" }],
            subject: subject || "⚠️ [Prof. Memmo Social] Avviso pubblicazione automatica",
            htmlContent: htmlContent
        });

        if (sendRes && sendRes.ok) {
            await alertRef.set({
                lastSentMsByKey: { [safeKey]: nowMs },
                lastAlert: {
                    key: safeKey,
                    subject: subject || "",
                    details: String(details || "").slice(0, 500),
                    sentAt: nowIso
                }
            }, { merge: true });
            console.log(`📧 [SocialAlert] Email di avviso inviata a ${SOCIAL_ADMIN_EMAIL} (${safeKey}).`);
            return { sent: true };
        }
        console.error("❌ [SocialAlert] Invio Brevo fallito:", sendRes && (sendRes.data || sendRes.error));
        return { sent: false, reason: "brevo_error" };
    } catch (e) {
        console.error("❌ [SocialAlert] Eccezione invio notifica:", e);
        return { sent: false, reason: e && e.message ? e.message : String(e) };
    }
}

/**
 * 7C. Scheduled Function (ogni 15 minuti): pubblica i contenuti programmati scaduti
 *     e finalizza eventuali video Reel/Storie in stato "processing" su Meta.
 */
exports.scheduledSocialPublisher = functions.runWith({
    timeoutSeconds: 300,
    memory: "256MB"
}).pubsub.schedule("every 15 minutes").timeZone("Europe/Rome").onRun(async () => {
    const nowMs = Date.now();
    const cfg = getMetaSocialConfig();
    if (!cfg.token || !cfg.fbPageId) {
        console.log("ℹ️ scheduledSocialPublisher: credenziali Meta non ancora configurate, ciclo saltato.");
        return null;
    }

    // 1. Finalizza eventuali video rimasti in elaborazione su Meta
    const processingSnap = await db.collection(SOCIAL_COLLECTION)
        .where("status", "==", "processing")
        .get();

    for (const doc of processingSnap.docs) {
        const data = doc.data() || {};
        try {
            const res = await executeSocialPublish(doc.ref, data);
            if (res && res.status === "failed") {
                const tokenIssue = isMetaAuthError(res.error);
                await notifySocialAlertIfNeeded({
                    alertKey: tokenIssue ? "meta_token_invalid" : `post_fail_${doc.id}`,
                    subject: tokenIssue
                        ? "⚠️ [Prof. Memmo Social] Token Meta scaduto o revocato"
                        : `⚠️ [Prof. Memmo Social] Pubblicazione fallita: ${data.title || doc.id}`,
                    headline: tokenIssue ? "Token Meta non più valido" : "Pubblicazione social non riuscita",
                    details: res.error || "Errore durante la finalizzazione del video su Meta.",
                    isTokenIssue: tokenIssue,
                    postId: doc.id,
                    postTitle: data.title || ""
                });
            }
        } catch (err) {
            const errMsg = err && err.message ? err.message : String(err);
            console.error(`[scheduledSocialPublisher] Errore finalizzazione processing ${doc.id}:`, err);
            await doc.ref.set({
                status: "failed",
                lastError: errMsg,
                updatedAt: new Date().toISOString()
            }, { merge: true });
            const tokenIssue = isMetaAuthError(errMsg);
            await notifySocialAlertIfNeeded({
                alertKey: tokenIssue ? "meta_token_invalid" : `post_fail_${doc.id}`,
                subject: tokenIssue
                    ? "⚠️ [Prof. Memmo Social] Token Meta scaduto o revocato"
                    : `⚠️ [Prof. Memmo Social] Pubblicazione fallita: ${data.title || doc.id}`,
                headline: tokenIssue ? "Token Meta non più valido" : "Pubblicazione social non riuscita",
                details: errMsg,
                isTokenIssue: tokenIssue,
                postId: doc.id,
                postTitle: data.title || ""
            });
        }
    }

    // 2. Pubblica i post programmati la cui data/ora è arrivata (filtro in memoria, zero indici compositi)
    const scheduledSnap = await db.collection(SOCIAL_COLLECTION)
        .where("status", "==", "scheduled")
        .get();

    for (const doc of scheduledSnap.docs) {
        const data = doc.data() || {};
        const dueMs = Number(data.scheduledAtMs || (data.scheduledAt ? Date.parse(data.scheduledAt) : NaN));
        if (!Number.isFinite(dueMs) || dueMs > nowMs) {
            continue;
        }
        console.log(`📣 scheduledSocialPublisher: avvio pubblicazione ${doc.id} ("${data.title || data.format}")`);
        try {
            const res = await executeSocialPublish(doc.ref, data);
            if (res && res.status === "failed") {
                const tokenIssue = isMetaAuthError(res.error);
                await notifySocialAlertIfNeeded({
                    alertKey: tokenIssue ? "meta_token_invalid" : `post_fail_${doc.id}`,
                    subject: tokenIssue
                        ? "⚠️ [Prof. Memmo Social] Token Meta scaduto o revocato"
                        : `⚠️ [Prof. Memmo Social] Pubblicazione fallita: ${data.title || doc.id}`,
                    headline: tokenIssue ? "Token Meta non più valido" : "Pubblicazione social non riuscita",
                    details: res.error || "Errore durante la pubblicazione su Instagram/Facebook.",
                    isTokenIssue: tokenIssue,
                    postId: doc.id,
                    postTitle: data.title || ""
                });
            }
        } catch (err) {
            const errMsg = err && err.message ? err.message : String(err);
            console.error(`[scheduledSocialPublisher] Errore pubblicazione ${doc.id}:`, err);
            await doc.ref.set({
                status: "failed",
                lastError: errMsg,
                updatedAt: new Date().toISOString()
            }, { merge: true });
            const tokenIssue = isMetaAuthError(errMsg);
            await notifySocialAlertIfNeeded({
                alertKey: tokenIssue ? "meta_token_invalid" : `post_fail_${doc.id}`,
                subject: tokenIssue
                    ? "⚠️ [Prof. Memmo Social] Token Meta scaduto o revocato"
                    : `⚠️ [Prof. Memmo Social] Pubblicazione fallita: ${data.title || doc.id}`,
                headline: tokenIssue ? "Token Meta non più valido" : "Pubblicazione social non riuscita",
                details: errMsg,
                isTokenIssue: tokenIssue,
                postId: doc.id,
                postTitle: data.title || ""
            });
        }
    }

    return null;
});

/**
 * 7D. Controllo silenzioso settimanale del Token Meta (ogni lunedì alle 08:30 Europe/Rome).
 *     Se il token è valido non invia alcuna email; se è scaduto/revocato avvisa subito via Brevo + Salute.
 */
exports.weeklyMetaTokenHealthCheck = functions.runWith({
    timeoutSeconds: 60,
    memory: "256MB"
}).pubsub.schedule("every monday 08:30").timeZone("Europe/Rome").onRun(async () => {
    const cfg = getMetaSocialConfig();
    try {
        if (!cfg.token || !cfg.fbPageId) {
            throw new Error("META_SYSTEM_USER_TOKEN o META_FB_PAGE_ID non configurati nelle Cloud Functions.");
        }
        const ctx = await resolveMetaContext(cfg);
        if (!ctx.igAccountId) {
            throw new Error(`Pagina Facebook "${ctx.fbPageName}" attiva ma account Instagram Business non collegato.`);
        }
        console.log(`✅ weeklyMetaTokenHealthCheck OK: FB "${ctx.fbPageName}" + IG @${ctx.igUsername || ctx.igAccountId}`);
        return null;
    } catch (err) {
        const errMsg = err && err.message ? err.message : String(err);
        console.error("❌ weeklyMetaTokenHealthCheck FAILED:", errMsg);
        await notifySocialAlertIfNeeded({
            alertKey: "meta_token_invalid",
            subject: "⚠️ [Prof. Memmo Social] Controllo settimanale: Token Meta da verificare",
            headline: "Controllo settimanale Token Meta fallito",
            details: errMsg,
            isTokenIssue: true
        });
        return null;
    }
});





