// js/services/social/social-canvas-renderer.js
// Motore grafico deterministico su HTML5 Canvas per i contenuti Social Prof. Memmo.
// Esporta immagini JPEG reali 1080x1350 (4:5 Caroselli/Post) e 1080x1920 (9:16 Storie).
// Parametrico su palette e logo per poter essere riutilizzato anche per future rubriche.

(function () {
    'use strict';

    const FONT_SANS = '"Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    const FONT_TITLE = '"Fredoka", "Nunito", Arial, sans-serif';

    let fontsLoadedPromise = null;
    function ensureFontsLoaded() {
        if (fontsLoadedPromise) return fontsLoadedPromise;
        if (typeof document === 'undefined' || !document.fonts || typeof document.fonts.load !== 'function') {
            fontsLoadedPromise = Promise.resolve();
            return fontsLoadedPromise;
        }
        fontsLoadedPromise = Promise.all([
            document.fonts.load('700 68px "Fredoka"'),
            document.fonts.load('600 44px "Fredoka"'),
            document.fonts.load('600 36px "Nunito"'),
            document.fonts.load('700 36px "Nunito"'),
            document.fonts.load('800 36px "Nunito"'),
            document.fonts.load('italic 600 36px "Nunito"')
        ]).then(() => document.fonts.ready).catch(() => {});
        return fontsLoadedPromise;
    }

    const PALETTES = {
        pearl: {
            id: 'pearl',
            name: 'Grigio Perla',
            bg: '#e6e8ee',
            text: '#111827',
            sub: '#475569',
            accent: '#3730a3',
            darkLogo: true
        },
        sand: {
            id: 'sand',
            name: 'Sabbia / Avorio',
            bg: '#efe7d6',
            text: '#1c1914',
            sub: '#52493b',
            accent: '#7c4d12',
            darkLogo: true
        },
        lavender: {
            id: 'lavender',
            name: 'Lavanda',
            bg: '#cbb8f6',
            text: '#141024',
            sub: '#31264d',
            accent: '#361873',
            darkLogo: true
        },
        white: {
            id: 'white',
            name: 'Bianco',
            bg: '#ffffff',
            text: '#14141c',
            sub: '#475569',
            accent: '#4c1d95',
            darkLogo: true
        },
        green: {
            id: 'green',
            name: 'Verde Prof. Memmo',
            bg: '#7fe068',
            text: '#111827',
            sub: '#1e3a1e',
            accent: '#14532d',
            darkLogo: true
        },
        yellow: {
            id: 'yellow',
            name: 'Giallo Prof. Memmo',
            bg: '#fde047',
            text: '#111827',
            sub: '#422006',
            accent: '#854d0e',
            darkLogo: true
        },
        sky: {
            id: 'sky',
            name: 'Celeste Prof. Memmo',
            bg: '#bae6fd',
            text: '#0f172a',
            sub: '#1e3a5f',
            accent: '#0369a1',
            darkLogo: true
        },
        red: {
            id: 'red',
            name: 'Rosso Prof. Memmo',
            bg: '#ef4444',
            text: '#ffffff',
            sub: '#fee2e2',
            accent: '#fef08a',
            darkLogo: false
        }
    };

    const ZODIAC_ORDER = [
        { id: 'ariete', name: 'Ariete', dates: '21 marzo – 19 aprile', part: 1 },
        { id: 'toro', name: 'Toro', dates: '20 aprile – 20 maggio', part: 1 },
        { id: 'gemelli', name: 'Gemelli', dates: '21 maggio – 20 giugno', part: 1 },
        { id: 'cancro', name: 'Cancro', dates: '21 giugno – 22 luglio', part: 1 },
        { id: 'leone', name: 'Leone', dates: '23 luglio – 22 agosto', part: 1 },
        { id: 'vergine', name: 'Vergine', dates: '23 agosto – 22 settembre', part: 1 },
        { id: 'bilancia', name: 'Bilancia', dates: '23 settembre – 22 ottobre', part: 2 },
        { id: 'scorpione', name: 'Scorpione', dates: '23 ottobre – 21 novembre', part: 2 },
        { id: 'sagittario', name: 'Sagittario', dates: '22 novembre – 21 dicembre', part: 2 },
        { id: 'capricorno', name: 'Capricorno', dates: '22 dicembre – 19 gennaio', part: 2 },
        { id: 'acquario', name: 'Acquario', dates: '20 gennaio – 18 febbraio', part: 2 },
        { id: 'pesci', name: 'Pesci', dates: '19 febbraio – 20 marzo', part: 2 }
    ];

    const ZODIAC_SVG_INNER = {
        ariete: '<path d="M22 32V14"/><path d="M22 17C22 10.5 17.5 5 12 5C8 5 5.5 8 6.8 11.5"/><path d="M22 17C22 10.5 26.5 5 32 5C36 5 38.5 8 37.2 11.5"/>',
        toro: '<circle cx="22" cy="22" r="9"/><path d="M11 6c1.5 5 5.5 7 11 7s9.5-2 11-7"/>',
        gemelli: '<path d="M10 6c7 3 17 3 24 0"/><path d="M10 30c7-3 17-3 24 0"/><path d="M17 8v20"/><path d="M27 8v20"/>',
        cancro: '<circle cx="14" cy="14" r="5"/><path d="M14 9c10-2 18 1 22 7"/><circle cx="30" cy="22" r="5"/><path d="M30 27c-10 2-18-1-22-7"/>',
        leone: '<circle cx="14" cy="22" r="5"/><path d="M18 19c1-7 5-12 10-12 5 0 7 4 5 10-2 6-3 12 2 13 2.5 0.5 4.5-1 5-3"/>',
        vergine: '<path d="M8 9v18"/><path d="M8 15c2-5 7-5 8 0v12"/><path d="M16 15c2-5 7-5 8 0v12"/><path d="M24 15c2-5 7-5 8 0 0 9-3 14-9 17"/><path d="M27 25c3 2 6 4 9 5"/>',
        bilancia: '<path d="M5 30h34"/><path d="M5 23h10.5a7.5 7.5 0 1 1 13 0H39"/>',
        scorpione: '<path d="M7 9v18"/><path d="M7 15c2-5 7-5 8 0v12"/><path d="M15 15c2-5 7-5 8 0v12c0 4 3 5 6 3l6-4"/><path d="M31 24l4 2-1 4"/>',
        sagittario: '<path d="M11 29L33 7"/><path d="M22 7h11v11"/><path d="M13 17l10 10"/>',
        capricorno: '<path d="M9 9l6 17 6-13c2-3 5-2 5 2v8a5 5 0 1 0 5-5c-3 0-5 2-5 6 0 4-3 7-7 7"/>',
        acquario: '<path d="M6 15l5-5 5 5 6-5 5 5 5-5 6 5"/><path d="M6 25l5-5 5 5 6-5 5 5 5-5 6 5"/>',
        pesci: '<path d="M11 6c6 6 6 18 0 24"/><path d="M33 6c-6 6-6 18 0 24"/><path d="M9 18h26"/>'
    };

    const imageCache = {};

    function getPalette(paletteOrId) {
        if (!paletteOrId) return PALETTES.pearl;
        if (typeof paletteOrId === 'string') return PALETTES[paletteOrId] || PALETTES.pearl;
        return Object.assign({}, PALETTES.pearl, paletteOrId);
    }

    function loadImage(src) {
        if (!src) return Promise.resolve(null);
        if (imageCache[src]) return imageCache[src];
        imageCache[src] = new Promise(resolve => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
        });
        return imageCache[src];
    }

    function loadZodiacSvgImage(signId, colorHex, strokeWidth) {
        const inner = ZODIAC_SVG_INNER[String(signId || '').toLowerCase()] || ZODIAC_SVG_INNER.ariete;
        const sw = strokeWidth || 2.8;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="144" viewBox="0 0 44 36" fill="none" stroke="${colorHex}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
        const dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        return loadImage(dataUrl);
    }

    function resolveLogoSrc(palette, opts) {
        if (opts && opts.logoUrl) return opts.logoUrl;
        const prefix = (opts && typeof opts.assetPrefix === 'string') ? opts.assetPrefix : '';
        const file = palette.darkLogo ? 'assets/prof_memmo_dark.png' : 'assets/prof_memmo.png';
        return prefix + file;
    }

    function drawLogoCentered(ctx, logoImg, canvasWidth, bottomY, targetHeight, palette) {
        if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
            const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
            const drawH = targetHeight;
            const drawW = drawH * ratio;
            const x = (canvasWidth - drawW) / 2;
            const y = bottomY - drawH;
            ctx.drawImage(logoImg, x, y, drawW, drawH);
        } else {
            ctx.save();
            ctx.fillStyle = palette.text;
            ctx.font = `italic 600 32px Georgia, serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText('Prof. Memmo', canvasWidth / 2, bottomY - 12);
            ctx.restore();
        }
    }

    /**
     * Parsa un paragrafo con markup leggero (**grassetto accento**, *corsivo*)
     * in una lista di parole stilizzate per impaginazione giustificata o centrata.
     */
    function tokenizeStyledText(rawText) {
        const text = String(rawText || '').replace(/\s+/g, ' ').trim();
        if (!text) return [];

        const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
        const segments = [];
        let lastIndex = 0;
        let match;

        while ((match = regex.exec(text)) !== null) {
            if (match.index > lastIndex) {
                segments.push({ text: text.slice(lastIndex, match.index), style: 'normal' });
            }
            const token = match[0];
            if (token.startsWith('**') && token.endsWith('**')) {
                segments.push({ text: token.slice(2, -2), style: 'accent' });
            } else if (token.startsWith('*') && token.endsWith('*')) {
                segments.push({ text: token.slice(1, -1), style: 'italic' });
            }
            lastIndex = regex.lastIndex;
        }
        if (lastIndex < text.length) {
            segments.push({ text: text.slice(lastIndex), style: 'normal' });
        }

        const words = [];
        let currentWord = [];

        segments.forEach(seg => {
            const parts = seg.text.split(/(\s+)/);
            parts.forEach(part => {
                if (!part) return;
                if (/^\s+$/.test(part)) {
                    if (currentWord.length > 0) {
                        words.push(currentWord);
                        currentWord = [];
                    }
                } else {
                    currentWord.push({ text: part, style: seg.style });
                }
            });
        });
        if (currentWord.length > 0) {
            words.push(currentWord);
        }
        return words;
    }

    function setRunFont(ctx, style, fontSize, baseWeight) {
        const w = baseWeight || 600;
        if (style === 'accent') {
            ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
        } else if (style === 'italic') {
            ctx.font = `italic ${w} ${fontSize}px ${FONT_SANS}`;
        } else {
            ctx.font = `${w} ${fontSize}px ${FONT_SANS}`;
        }
    }

    function measureWord(ctx, wordRuns, fontSize, baseWeight) {
        let total = 0;
        for (let i = 0; i < wordRuns.length; i++) {
            setRunFont(ctx, wordRuns[i].style, fontSize, baseWeight);
            total += ctx.measureText(wordRuns[i].text).width;
        }
        return total;
    }

    function layoutParagraphs(ctx, paragraphs, maxWidth, fontSize, lineHeightFactor, paragraphGap, baseWeight) {
        setRunFont(ctx, 'normal', fontSize, baseWeight);
        const spaceWidth = ctx.measureText(' ').width;
        const lineHeight = Math.round(fontSize * lineHeightFactor);
        const laidOut = [];

        paragraphs.forEach((rawP, pIdx) => {
            const words = tokenizeStyledText(rawP);
            if (words.length === 0) return;

            const lines = [];
            let currentWords = [];
            let currentWidth = 0;

            for (let i = 0; i < words.length; i++) {
                const wRuns = words[i];
                const wWidth = measureWord(ctx, wRuns, fontSize, baseWeight);
                const nextWidth = currentWords.length === 0 ? wWidth : (currentWidth + spaceWidth + wWidth);

                if (currentWords.length > 0 && nextWidth > maxWidth) {
                    lines.push({ words: currentWords, wordsWidth: currentWidth - spaceWidth * (currentWords.length - 1), isLast: false });
                    currentWords = [{ runs: wRuns, width: wWidth }];
                    currentWidth = wWidth;
                } else {
                    currentWords.push({ runs: wRuns, width: wWidth });
                    currentWidth = nextWidth;
                }
            }
            if (currentWords.length > 0) {
                lines.push({
                    words: currentWords,
                    wordsWidth: currentWords.reduce((acc, w) => acc + w.width, 0),
                    isLast: true
                });
            }

            laidOut.push({ lines, isLastParagraph: pIdx === paragraphs.length - 1 });
        });

        let totalHeight = 0;
        laidOut.forEach((p, idx) => {
            totalHeight += p.lines.length * lineHeight;
            if (idx < laidOut.length - 1) totalHeight += paragraphGap;
        });

        return { paragraphs: laidOut, totalHeight, lineHeight, spaceWidth };
    }

    function drawLaidOutParagraphs(ctx, layout, startX, startY, maxWidth, fontSize, paragraphGap, palette, alignMode, baseWeight) {
        let y = startY;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        layout.paragraphs.forEach((p, pIdx) => {
            p.lines.forEach(line => {
                const wordCount = line.words.length;
                let gap = layout.spaceWidth;
                let x = startX;

                if (alignMode === 'justify' && !line.isLast && wordCount > 1) {
                    const idealGap = (maxWidth - line.wordsWidth) / (wordCount - 1);
                    if (idealGap > layout.spaceWidth * 0.65 && idealGap <= layout.spaceWidth * 3.8) {
                        gap = idealGap;
                    }
                } else if (alignMode === 'center') {
                    const lineTotalWidth = line.wordsWidth + layout.spaceWidth * Math.max(0, wordCount - 1);
                    x = startX + (maxWidth - lineTotalWidth) / 2;
                }

                for (let wIdx = 0; wIdx < wordCount; wIdx++) {
                    const wordObj = line.words[wIdx];
                    for (let rIdx = 0; rIdx < wordObj.runs.length; rIdx++) {
                        const run = wordObj.runs[rIdx];
                        setRunFont(ctx, run.style, fontSize, baseWeight);
                        ctx.fillStyle = run.style === 'accent' ? palette.accent : palette.text;
                        ctx.fillText(run.text, x, y);
                        x += ctx.measureText(run.text).width;
                    }
                    if (wIdx < wordCount - 1) {
                        x += gap;
                    }
                }
                y += layout.lineHeight;
            });

            if (pIdx < layout.paragraphs.length - 1) {
                y += paragraphGap;
            }
        });
    }

    function normalizeParagraphs(signData) {
        if (Array.isArray(signData.paragraphs) && signData.paragraphs.length > 0) {
            return signData.paragraphs.map(p => String(p || '').trim()).filter(Boolean);
        }
        const raw = String(signData.text || '').trim();
        if (!raw) return [];
        return raw.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    }

    function getSignMeta(signId) {
        const key = String(signId || '').toLowerCase();
        return ZODIAC_ORDER.find(z => z.id === key) || { id: key, name: signId || 'Segno', dates: '', part: 1 };
    }

    function createCanvas(w, h) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        return canvas;
    }

    /**
     * 1. Copertina Carosello Parte 1 o Parte 2 (1080x1350, 4:5)
     */
    async function renderHoroscopeCover(edition, partNumber, opts) {
        await ensureFontsLoaded();
        const part = Number(partNumber) === 2 ? 2 : 1;
        const palette = getPalette((opts && opts.palette) || (edition && edition.palette) || 'pearl');
        const canvas = createCanvas(1080, 1350);
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, 1080, 1350);

        const signsForPart = ZODIAC_ORDER.filter(z => z.part === part);
        const [logoImg, ...iconImgs] = await Promise.all([
            loadImage(resolveLogoSrc(palette, opts)),
            ...signsForPart.map(z => loadZodiacSvgImage(z.id, palette.accent, 2.8))
        ]);

        // Main Title (senza dicitura "Parte 1 di 2")
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = palette.text;
        ctx.font = `900 80px ${FONT_TITLE}`;
        ctx.fillText("L'OROSCOPO DI", 540, 118);
        ctx.fillText('PROF. MEMMO', 540, 206);

        // Period
        const periodLabel = (edition && edition.periodLabel) ? String(edition.periodLabel) : '1–15 Gennaio';
        ctx.fillStyle = palette.accent;
        ctx.font = `800 40px ${FONT_SANS}`;
        ctx.fillText(periodLabel, 540, 322);

        // 3x2 grid of the 6 zodiac signs
        const cols = [245, 540, 835];
        const rows = [492, 738];
        const iconW = 108;
        const iconH = 88;

        signsForPart.forEach((z, idx) => {
            const cx = cols[idx % 3];
            const cy = rows[Math.floor(idx / 3)];
            const img = iconImgs[idx];
            if (img) {
                ctx.drawImage(img, cx - iconW / 2, cy, iconW, iconH);
            }
            ctx.fillStyle = palette.text;
            ctx.font = `800 30px ${FONT_SANS}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(z.name.toUpperCase(), cx, cy + iconH + 18);
        });

        // Swipe prompt
        ctx.fillStyle = palette.sub;
        ctx.font = `700 30px ${FONT_SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Scorri per leggere il tuo segno →', 540, 1055);

        // Official Prof. Memmo logo at bottom
        drawLogoCentered(ctx, logoImg, 1080, 1285, 160, palette);

        return canvas;
    }

    /**
     * 2. Slide Segno del Carosello (1080x1350, 4:5) — zero linea, logo SVG, testo giustificato ricco, logo Prof. Memmo
     */
    async function renderHoroscopeSignSlide(edition, signData, opts) {
        await ensureFontsLoaded();
        const palette = getPalette((opts && opts.palette) || (edition && edition.palette) || 'pearl');
        const meta = getSignMeta(signData && signData.id);
        const signName = (signData && signData.name) || meta.name;
        const signDates = (signData && signData.dates) || meta.dates;
        const periodShort = (edition && edition.periodShort) || (edition && edition.periodLabel) || '1–15 Gennaio';

        const canvas = createCanvas(1080, 1350);
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, 1080, 1350);

        const [logoImg, glyphImg] = await Promise.all([
            loadImage(resolveLogoSrc(palette, opts)),
            loadZodiacSvgImage(meta.id, palette.accent, 2.8)
        ]);

        // Clean Header (zero horizontal line, zero decorations)
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = palette.text;
        ctx.font = `900 54px ${FONT_TITLE}`;
        ctx.fillText(`${signName.toUpperCase()} · ${periodShort.toUpperCase()}`, 540, 86);

        ctx.fillStyle = palette.sub;
        ctx.font = `600 30px ${FONT_SANS}`;
        ctx.fillText(signDates, 540, 154);

        // Centered clean SVG sign logo
        const glyphW = 108;
        const glyphH = 88;
        if (glyphImg) {
            ctx.drawImage(glyphImg, 540 - glyphW / 2, 206, glyphW, glyphH);
        }

        // Justified rich editorial body — auto-fitted safely between y=322 and y=1112
        const paragraphs = normalizeParagraphs(signData || {});
        const padX = 82;
        const maxWidth = 1080 - padX * 2;
        const bodyTop = 320;
        const bodyBottom = 1112;
        const maxBodyHeight = bodyBottom - bodyTop;

        let fontSize = 33.5;
        let paragraphGap = 28;
        let layout = layoutParagraphs(ctx, paragraphs, maxWidth, fontSize, 1.48, paragraphGap, 600);

        while (layout.totalHeight > maxBodyHeight && fontSize > 25) {
            fontSize -= 0.75;
            paragraphGap = Math.max(18, Math.round(fontSize * 0.8));
            layout = layoutParagraphs(ctx, paragraphs, maxWidth, fontSize, 1.45, paragraphGap, 600);
        }

        const startY = bodyTop + Math.max(0, Math.round((maxBodyHeight - layout.totalHeight) / 2));
        drawLaidOutParagraphs(ctx, layout, padX, startY, maxWidth, fontSize, paragraphGap, palette, 'justify', 600);

        // Official Prof. Memmo logo discreetly proportioned at bottom
        drawLogoCentered(ctx, logoImg, 1080, 1295, 152, palette);

        return canvas;
    }

    /**
     * 3. Storia Segno "Assaggio rapido" (1080x1920, 9:16) — leggibile in 3 secondi, safe zone IG/FB
     */
    async function renderHoroscopeStorySign(edition, signData, opts) {
        await ensureFontsLoaded();
        const palette = getPalette((opts && opts.palette) || (edition && edition.palette) || 'pearl');
        const meta = getSignMeta(signData && signData.id);
        const signName = (signData && signData.name) || meta.name;
        const signDates = (signData && signData.dates) || meta.dates;
        const periodShort = (edition && edition.periodShort) || (edition && edition.periodLabel) || '1–15 Gennaio';

        const canvas = createCanvas(1080, 1920);
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, 1080, 1920);

        const [logoImg, glyphImg] = await Promise.all([
            loadImage(resolveLogoSrc(palette, opts)),
            loadZodiacSvgImage(meta.id, palette.accent, 2.6)
        ]);

        // Safe top zone below IG profile bar (~240px)
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = palette.accent;
        ctx.font = `800 32px ${FONT_SANS}`;
        ctx.fillText(`L'OROSCOPO · ${periodShort.toUpperCase()}`, 540, 265);

        ctx.fillStyle = palette.text;
        ctx.font = `900 88px ${FONT_TITLE}`;
        ctx.fillText(signName.toUpperCase(), 540, 330);

        ctx.fillStyle = palette.sub;
        ctx.font = `600 34px ${FONT_SANS}`;
        ctx.fillText(signDates, 540, 434);

        const glyphW = 176;
        const glyphH = 144;
        if (glyphImg) {
            ctx.drawImage(glyphImg, 540 - glyphW / 2, 526, glyphW, glyphH);
        }

        // Hook + short punchy teaser
        const hook = String((signData && signData.storyHook) || '').trim();
        const teaser = String((signData && signData.storyBody) || '').trim();
        const storyParas = [];
        if (hook) storyParas.push(`**${hook}**`);
        if (teaser) storyParas.push(teaser);
        if (storyParas.length === 0) {
            const fallback = normalizeParagraphs(signData || {})[0] || '';
            storyParas.push(fallback.slice(0, 180));
        }

        const padX = 96;
        const maxWidth = 1080 - padX * 2;
        const bodyTop = 740;
        const bodyBottom = 1360;
        const maxH = bodyBottom - bodyTop;

        let fontSize = 46;
        let pGap = 42;
        let layout = layoutParagraphs(ctx, storyParas, maxWidth, fontSize, 1.46, pGap, 600);
        while (layout.totalHeight > maxH && fontSize > 34) {
            fontSize -= 1.5;
            pGap = Math.max(26, Math.round(fontSize * 0.85));
            layout = layoutParagraphs(ctx, storyParas, maxWidth, fontSize, 1.44, pGap, 600);
        }
        const startY = bodyTop + Math.max(0, Math.round((maxH - layout.totalHeight) / 2));
        // Use dark ink for the hook line (first para) if desired, or accent — keep crisp contrast
        drawLaidOutParagraphs(ctx, layout, padX, startY, maxWidth, fontSize, pGap, palette, 'center', 600);

        // Subtle invitation line
        ctx.fillStyle = palette.accent;
        ctx.font = `800 34px ${FONT_SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('La storia completa ti aspetta nel post sul profilo', 540, 1460);

        // Logo safely above IG/FB reply bar (~170px from bottom)
        drawLogoCentered(ctx, logoImg, 1080, 1745, 190, palette);

        return canvas;
    }

    /**
     * 4. Storia 4 Invito ultra-semplice (1080x1920, 9:16) — senza lista dei 12 segni, pulitissima
     */
    async function renderHoroscopeStoryInvite(edition, opts) {
        await ensureFontsLoaded();
        const palette = getPalette((opts && opts.palette) || (edition && edition.palette) || 'pearl');
        const periodShort = (edition && edition.periodShort) || (edition && edition.periodLabel) || '1–15 Gennaio';

        const canvas = createCanvas(1080, 1920);
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, 1080, 1920);

        const logoImg = await loadImage(resolveLogoSrc(palette, opts));

        // Subtle pointer to real clickable IG profile bar top-left
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = palette.accent;
        ctx.font = `800 32px ${FONT_SANS}`;
        ctx.fillText('↑ Tocca il profilo qui in alto', 88, 225);

        // Center ultra-simple message
        ctx.textAlign = 'center';
        ctx.fillStyle = palette.sub;
        ctx.font = `800 34px ${FONT_SANS}`;
        ctx.fillText(`L'OROSCOPO DI PROF. MEMMO · ${periodShort.toUpperCase()}`, 540, 680);

        const mainHeadline = (edition && edition.storyInviteHeadline)
            ? String(edition.storyInviteHeadline)
            : 'Leggi tutti i 12 segni nei due post appena usciti!';
        const subHeadline = (edition && edition.storyInviteSubline)
            ? String(edition.storyInviteSubline)
            : 'Parte 1 (Ariete–Vergine) · Parte 2 (Bilancia–Pesci)';

        const headlineLayout = layoutParagraphs(ctx, [mainHeadline], 880, 74, 1.18, 20, 900);
        drawLaidOutParagraphs(ctx, headlineLayout, 100, 790, 880, 74, 20, palette, 'center', 900);

        const subLayout = layoutParagraphs(ctx, [subHeadline], 860, 38, 1.4, 18, 700);
        drawLaidOutParagraphs(
            ctx,
            subLayout,
            110,
            790 + headlineLayout.totalHeight + 68,
            860,
            38,
            18,
            Object.assign({}, palette, { text: palette.accent }),
            'center',
            700
        );

        drawLogoCentered(ctx, logoImg, 1080, 1745, 190, palette);

        return canvas;
    }

    function canvasToJpegBlob(canvas, quality) {
        const q = typeof quality === 'number' ? quality : 0.92;
        return new Promise((resolve, reject) => {
            canvas.toBlob(
                blob => {
                    if (blob) resolve(blob);
                    else reject(new Error('Impossibile esportare il Canvas in JPEG.'));
                },
                'image/jpeg',
                q
            );
        });
    }

    async function canvasToJpegFile(canvas, fileName, quality) {
        const blob = await canvasToJpegBlob(canvas, quality);
        const safeName = String(fileName || 'slide.jpg').endsWith('.jpg') ? fileName : `${fileName}.jpg`;
        try {
            return new File([blob], safeName, { type: 'image/jpeg' });
        } catch (_) {
            blob.name = safeName;
            return blob;
        }
    }

    /**
     * Genera tutti i 18 file JPEG reali di un'edizione completa:
     * - part1Files: Copertina Parte 1 + Ariete..Vergine (7 file 4:5)
     * - part2Files: Copertina Parte 2 + Bilancia..Pesci (7 file 4:5)
     * - storyFiles: 3 segni assaggio + Storia 4 invito semplice (4 file 9:16)
     */
    async function buildEditionAssets(edition, opts) {
        const edId = (edition && edition.id) || 'oroscopo';
        const signsMap = {};
        ((edition && edition.signs) || []).forEach(s => {
            if (s && s.id) signsMap[String(s.id).toLowerCase()] = s;
        });

        const part1Files = [];
        const c1 = await renderHoroscopeCover(edition, 1, opts);
        part1Files.push(await canvasToJpegFile(c1, `${edId}_p1_00_copertina.jpg`));
        const part1Signs = ZODIAC_ORDER.filter(z => z.part === 1);
        for (let i = 0; i < part1Signs.length; i++) {
            const z = part1Signs[i];
            const sData = Object.assign({}, z, signsMap[z.id] || {});
            const c = await renderHoroscopeSignSlide(edition, sData, opts);
            part1Files.push(await canvasToJpegFile(c, `${edId}_p1_0${i + 1}_${z.id}.jpg`));
        }

        const part2Files = [];
        const c2 = await renderHoroscopeCover(edition, 2, opts);
        part2Files.push(await canvasToJpegFile(c2, `${edId}_p2_00_copertina.jpg`));
        const part2Signs = ZODIAC_ORDER.filter(z => z.part === 2);
        for (let i = 0; i < part2Signs.length; i++) {
            const z = part2Signs[i];
            const sData = Object.assign({}, z, signsMap[z.id] || {});
            const c = await renderHoroscopeSignSlide(edition, sData, opts);
            part2Files.push(await canvasToJpegFile(c, `${edId}_p2_0${i + 1}_${z.id}.jpg`));
        }

        const storyFiles = [];
        const storySignIds = (Array.isArray(edition && edition.storySigns) && edition.storySigns.length >= 3)
            ? edition.storySigns.slice(0, 3)
            : ['ariete', 'bilancia', 'capricorno'];

        for (let i = 0; i < storySignIds.length; i++) {
            const sid = String(storySignIds[i]).toLowerCase();
            const meta = getSignMeta(sid);
            const sData = Object.assign({}, meta, signsMap[sid] || {});
            const sc = await renderHoroscopeStorySign(edition, sData, opts);
            storyFiles.push(await canvasToJpegFile(sc, `${edId}_story_0${i + 1}_${sid}.jpg`));
        }
        const sInvite = await renderHoroscopeStoryInvite(edition, opts);
        storyFiles.push(await canvasToJpegFile(sInvite, `${edId}_story_04_invito.jpg`));

        return { part1Files, part2Files, storyFiles };
    }

    window.SocialCanvasRenderer = {
        PALETTES: PALETTES,
        ZODIAC_ORDER: ZODIAC_ORDER,
        ZODIAC_SVG_INNER: ZODIAC_SVG_INNER,
        getPalette: getPalette,
        getSignMeta: getSignMeta,
        renderHoroscopeCover: renderHoroscopeCover,
        renderHoroscopeSignSlide: renderHoroscopeSignSlide,
        renderHoroscopeStorySign: renderHoroscopeStorySign,
        renderHoroscopeStoryInvite: renderHoroscopeStoryInvite,
        canvasToJpegBlob: canvasToJpegBlob,
        canvasToJpegFile: canvasToJpegFile,
        buildEditionAssets: buildEditionAssets
    };
})();
