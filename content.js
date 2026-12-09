(function () {
    'use strict';

    if (window.__textifyLoaded) return;
    window.__textifyLoaded = true;

    let selectedText = '';

    // -----------------------------
    // TEXT PROCESSING ENGINE
    // -----------------------------

    const dictionaries = {
        fr: 'le la les un une des du de et ou mais donc car ni que qui quoi dans sur sous avec pour par en au aux ce cet cette ces il elle ils elles nous vous je tu mon ma mes ton ta tes son sa ses est sont était être avoir fait faire peut peuvent doit doivent plus moins très aussi comme tout tous toute pas ne se leur y à',
        en: 'the a an and or but if then is are was were be been being to of in on at for from with by as it its this that these those he she they we you i me my your our their his her them do does did have has had can could would should will may might',
        nl: 'de het een en of maar als dan is zijn was waren te van in op aan voor met door als dit dat deze die hij zij wij jullie ik mijn jouw zijn haar hun niet wel ook meer minder hebben heeft wordt worden',
        de: 'der die das ein eine und oder aber wenn dann ist sind war waren zu von mit für auf im am an als auch nicht sich ich du er sie es wir ihr mein dein sein ihr haben hat wird werden'
    };

    function detectLanguage(text) {
        const words = text.toLowerCase().match(/[a-zÀ-ÿ]+/g) || [];
        const scores = { fr: 0, en: 0, nl: 0, de: 0 };

        for (const [language, dictionary] of Object.entries(dictionaries)) {
            const common = new Set(dictionary.split(' '));

            words.forEach(word => {
                if (common.has(word)) scores[language]++;
            });
        }

        return Object.entries(scores)
            .sort((a, b) => b[1] - a[1])[0][0];
    }

    function getStopWords(text) {
        return new Set(dictionaries[detectLanguage(text)].split(' '));
    }


    function getSentences(text) {
        return text
            .replace(/\s+/g, ' ')
            .match(/[^.!?]+[.!?]+|[^.!?]+$/g)
            ?.map(s => s.trim())
            .filter(s => s.length > 10) || [text.trim()];
    }

    function getWords(text) {
        return text.toLowerCase()
            .match(/[a-zÀ-ÿ0-9'-]{3,}/gi) || [];
    }

    function getKeywords(text, limit = 12) {
        const counts = {};
        const stopWords = getStopWords(text);

        getWords(text).forEach(word => {
            const clean = word.toLowerCase();

            if (stopWords.has(clean) || /^\d+$/.test(clean)) return;

            counts[clean] = (counts[clean] || 0) + 1;
        });

        return Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, limit)
            .map(entry => entry[0]);
    }

    function scoreSentence(sentence, keywords) {
        const words = getWords(sentence).map(w => w.toLowerCase());
        if (!words.length) return 0;

        let score = 0;

        words.forEach(word => {
            if (keywords.includes(word)) score += 2;
        });

        if (sentence.length > 35 && sentence.length < 220) {
            score += 2;
        }

        if (/\d|%|important|because|therefore|however|important|car|donc|cependant|ainsi/i.test(sentence)) {
            score += 1;
        }

        return score;
    }

    // 1. SUMMARIZE
    function summarize(text) {
        const sentences = getSentences(text);

        if (sentences.length <= 2) {
            return sentences.join('\n\n');
        }

        const keywords = getKeywords(text, 30);

        const ranked = sentences.map((sentence, index) => {
            let score = scoreSentence(sentence, keywords);

            // Give a small bonus to sentences near the beginning.
            if (index === 0) score += 2;
            if (index === 1) score += 1;

            // Avoid sentences that are too short or too long.
            if (sentence.length < 35) score -= 2;
            if (sentence.length > 300) score -= 2;

            return { sentence, index, score };
        });

        const count = Math.max(2, Math.ceil(sentences.length * 0.3));

        return ranked
            .sort((a, b) => b.score - a.score)
            .slice(0, Math.min(5, count))
            .sort((a, b) => a.index - b.index)
            .map(item => item.sentence)
            .join('\n\n');
    }

    // 2. BULLET POINTS
    function bulletPoints(text) {
        const sentences = getSentences(text);

        const keywords = getKeywords(text, 20);

        const ranked = sentences
            .map((sentence, index) => ({
                sentence,
                index,
                score: scoreSentence(sentence, keywords)
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, Math.min(10, sentences.length))
            .sort((a, b) => a.index - b.index);

        return ranked
            .map(item => '• ' + item.sentence)
            .join('\n\n');
    }

    // 3. SIMPLIFY
    function simplify(text) {
        const replacements = {
            'utilize': 'use',
            'approximately': 'about',
            'demonstrate': 'show',
            'numerous': 'many',
            'additional': 'extra',
            'purchase': 'buy',
            'commence': 'start',
            'terminate': 'end',
            'require': 'need',
            'obtain': 'get',
            'assistance': 'help',
            'individuals': 'people',
            'therefore': 'so',
            'however': 'but',
            'consequently': 'as a result',
            'significant': 'important',
            'methodology': 'method',
            'facilitate': 'help',
            'complex': 'complicated',
            'utilisation': 'usage',
            'néanmoins': 'mais',
            'cependant': 'mais',
            'nécessiter': 'demander',
            'effectuer': 'faire',
            'acquérir': 'obtenir',
            'considérable': 'important',
            'considérablement': 'beaucoup',
            'nombreux': 'beaucoup de',
            'nombreuses': 'beaucoup de',
            'notamment': 'en particulier',
            'par conséquent': 'donc',
            'nécessaire': 'obligatoire',
            'procéder': 'faire',
            'demeurer': 'rester',
            'résider': 'habiter',
            'conformément': 'selon',
            'subséquent': 'suivant',
            'initialement': 'au début'
        };

        let result = text;

        Object.entries(replacements).forEach(([word, replacement]) => {
            const regex = new RegExp(
                '\\b' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b',
                'gi'
            );

            result = result.replace(regex, match => {
                if (match[0] === match[0].toUpperCase()) {
                    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
                }
                return replacement;
            });
        });

        return result;
    }

    // 4. MIND MAP
    function mindMap(text) {
        const keywords = getKeywords(text, 10);

        if (!keywords.length) {
            return 'Not enough information to create a mind map.';
        }

        const lines = ['🧠 CENTRAL IDEA'];

        keywords.slice(0, 8).forEach((word, index) => {
            lines.push('');
            lines.push('├── ' + word);

            const related = getSentences(text)
                .filter(sentence =>
                    sentence.toLowerCase().includes(word)
                )
                .slice(0, 2);

            related.forEach(sentence => {
                lines.push('│   └── ' + sentence);
            });
        });

        return lines.join('\n');
    }

    // 5. GENERATE QUIZ
    function generateQuiz(text) {
        const sentences = getSentences(text);
        const keywords = getKeywords(text, 15);

        const questions = [];

        for (const sentence of sentences) {
            if (questions.length >= 5) break;

            const words = getWords(sentence);

            const answer = keywords.find(keyword =>
                words.some(word => word.toLowerCase() === keyword)
            );

            if (!answer || answer.length < 4) continue;

            const regex = new RegExp(
                '\\b' + answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b',
                'i'
            );

            const question = sentence.replace(regex, '________');

            if (question === sentence) continue;

            questions.push({
                question,
                answer
            });
        }

        if (!questions.length) {
            return 'Not enough information to generate a quiz.';
        }

        return questions.map((item, index) =>
            `${index + 1}. ${item.question}\n   Answer: ${item.answer}`
        ).join('\n\n');
    }

    function studyNotes(text) {
        const language = detectLanguage(text);
        const keywords = getKeywords(text, 10);
        const sentences = getSentences(text);

        const titles = {
            fr: ['📚 FICHE DE RÉVISION', '🌍 Langue', '🧠 NOTIONS CLÉS', '📌 À RETENIR', '❓ QUESTIONS POUR RÉVISER'],
            en: ['📚 STUDY NOTES', '🌍 Language', '🧠 KEY CONCEPTS', '📌 KEY POINTS', '❓ REVISION QUESTIONS'],
            nl: ['📚 STUDIENOTITIES', '🌍 Taal', '🧠 BELANGRIJKE BEGRIPPEN', '📌 ONTHOUD DIT', '❓ OEFENVRAGEN'],
            de: ['📚 LERNZETTEL', '🌍 Sprache', '🧠 WICHTIGE BEGRIFFE', '📌 MERKE DIR', '❓ ÜBUNGSFRAGEN']
        };

        const labels = titles[language];

        const notes = [
            labels[0],
            '',
            labels[1] + ': ' + language.toUpperCase(),
            '',
            labels[2],
            ...keywords.map(word => '• ' + word),
            '',
            labels[3],
            ...sentences.slice(0, 5).map(sentence => '• ' + sentence),
            '',
            labels[4],
            ...sentences.slice(0, 3).map((sentence, index) =>
                `${index + 1}. ${sentence}`
            )
        ];

        return notes.join('\n');
    }

    const processors = {
        summarize,
        bullets: bulletPoints,
        simplify,
        mindmap: mindMap,
        quiz: generateQuiz,
        study: studyNotes
    };

    // -----------------------------
    // INTERFACE
    // -----------------------------

    const host = document.createElement('div');
    host.id = 'textify-host';

    Object.assign(host.style, {
        position: 'fixed',
        zIndex: '2147483647',
        top: '0',
        left: '0'
    });

    document.documentElement.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    shadow.innerHTML = `
        <style>
            * {
                box-sizing: border-box;
                font-family: Inter, Arial, sans-serif;
            }

            #trigger {
                position: fixed;
                display: none;
                padding: 9px 15px;
                border: none;
                border-radius: 12px;
                background: #7657f6;
                color: white;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                box-shadow: 0 5px 20px #0003;
                transition: transform .15s, background .15s;
            }

            #trigger:hover {
                background: #6343e8;
                transform: translateY(-2px);
            }

            #panel {
                position: fixed;
                top: 0;
                right: -410px;
                width: 380px;
                height: 100vh;
                padding: 24px;
                background: #11121a;
                color: white;
                box-shadow: -8px 0 35px #0004;
                transition: right .3s ease;
                overflow-y: auto;
            }

            #panel.open {
                right: 0;
            }

            .header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 25px;
            }

            .logo {
                font-size: 23px;
                font-weight: 800;
                letter-spacing: -1px;
            }

            .logo span {
                color: #947aff;
            }

            #close {
                border: none;
                background: #252633;
                color: white;
                border-radius: 9px;
                padding: 8px 12px;
                cursor: pointer;
                font-size: 16px;
            }

            .subtitle {
                color: #aaaabd;
                font-size: 13px;
                margin-bottom: 12px;
            }

            #selected, #result {
                background: #20212d;
                border: 1px solid #343546;
                border-radius: 12px;
                padding: 14px;
                font-size: 13px;
                line-height: 1.6;
                color: #e0e0ec;
                max-height: 180px;
                overflow-y: auto;
                white-space: pre-wrap;
                overflow-wrap: anywhere;
            }

            .section-title {
                margin: 25px 0 12px;
                font-size: 14px;
                font-weight: 700;
            }

            .actions {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
            }

            .action {
                background: #20212d;
                border: 1px solid #343546;
                color: white;
                padding: 14px 10px;
                border-radius: 12px;
                cursor: pointer;
                font-size: 13px;
                text-align: left;
            }

            .action:hover {
                border-color: #947aff;
                background: #29263d;
            }

            .action small {
                display: block;
                color: #aaaabd;
                margin-top: 5px;
                font-size: 11px;
            }

            #result-section {
                display: none;
            }

            #copy {
                width: 100%;
                margin-top: 10px;
                padding: 11px;
                border: none;
                border-radius: 10px;
                background: #7657f6;
                color: white;
                font-weight: 700;
                cursor: pointer;
            }

            #copy:hover {
                background: #6343e8;
            }

            .footer {
                margin-top: 30px;
                color: #77788b;
                font-size: 11px;
                text-align: center;
            }

            @media (max-width: 450px) {
                #panel {
                    width: 100vw;
                }
            }
        </style>

        <button id="trigger">🧠 Textify</button>

        <aside id="panel">
            <div class="header">
                <div class="logo">Text<span>ify</span> 🧠</div>
                <button id="close">✕</button>
            </div>

            <div class="subtitle">Your selected text</div>
            <div id="selected"></div>

            <div class="section-title">What would you like to do?</div>

            <div class="actions">
                <button class="action" data-action="summarize">
                    📝 Summarize
                    <small>Shorten the text</small>
                </button>

                <button class="action" data-action="bullets">
                    📌 Bullet Points
                    <small>Extract key ideas</small>
                </button>

                <button class="action" data-action="simplify">
                    ✨ Simplify
                    <small>Make it easier to understand</small>
                </button>

                <button class="action" data-action="mindmap">
                    🧠 Mind Map
                    <small>Visualize the ideas</small>
                </button>

                <button class="action" data-action="quiz">
                    ❓ Generate Quiz
                    <small>Test your knowledge</small>
                </button>

                <button class="action" data-action="study">
                    📚 Study Notes
                    <small>Create revision notes</small>
                </button>
            </div>

            <div id="result-section">
                <div class="section-title">✨ Result</div>
                <div id="result"></div>
                <button id="copy">📋 Copy result</button>
            </div>

            <div class="footer">
                Textify v0.3.0 · Local processing · No API
            </div>
        </aside>
    `;

    const trigger = shadow.querySelector('#trigger');
    const panel = shadow.querySelector('#panel');
    const selected = shadow.querySelector('#selected');
    const result = shadow.querySelector('#result');
    const resultSection = shadow.querySelector('#result-section');
    const copyButton = shadow.querySelector('#copy');

    let currentResult = '';

    function hideTrigger() {
        trigger.style.display = 'none';
    }

    function showTrigger() {
        const selection = window.getSelection();

        if (!selection || selection.isCollapsed) {
            hideTrigger();
            return;
        }

        const text = selection.toString().trim();

        if (text.length < 3) {
            hideTrigger();
            return;
        }

        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();

        if (!rect.width && !rect.height) {
            hideTrigger();
            return;
        }

        selectedText = text;

        trigger.style.display = 'block';

        const buttonWidth = 105;
        const x = Math.min(
            Math.max(8, rect.left + rect.width / 2 - buttonWidth / 2),
            window.innerWidth - buttonWidth - 8
        );

        const y = Math.max(8, rect.top - 45);

        trigger.style.left = `${x}px`;
        trigger.style.top = `${y}px`;
    }

    document.addEventListener('mouseup', () => {
        setTimeout(showTrigger, 30);
    });

    document.addEventListener('keyup', showTrigger);

    trigger.addEventListener('mousedown', event => {
        event.preventDefault();
    });

    trigger.addEventListener('click', () => {
        if (!selectedText) return;

        selected.textContent = selectedText;
        result.textContent = '';
        resultSection.style.display = 'none';

        panel.classList.add('open');
        hideTrigger();
    });

    shadow.querySelectorAll('.action').forEach(button => {
        button.addEventListener('click', () => {
            const action = button.dataset.action;
            const processor = processors[action];

            if (!processor || !selectedText) return;

            try {
                currentResult = processor(selectedText);

                result.textContent = currentResult;
                resultSection.style.display = 'block';
                copyButton.textContent = '📋 Copy result';
            } catch (error) {
                result.textContent = 'Something went wrong: ' + error.message;
                resultSection.style.display = 'block';
            }
        });
    });

    copyButton.addEventListener('click', async () => {
        if (!currentResult) return;

        try {
            await navigator.clipboard.writeText(currentResult);
            copyButton.textContent = '✅ Copied!';
        } catch (error) {
            copyButton.textContent = '❌ Copy failed';
        }
    });

    shadow.querySelector('#close').addEventListener('click', () => {
        panel.classList.remove('open');
    });

    document.addEventListener('mousedown', event => {
        if (
            panel.classList.contains('open') &&
            !host.contains(event.target)
        ) {
            panel.classList.remove('open');
        }
    });

    
    chrome.runtime.onMessage.addListener((message) => {
        if (message.type !== "TEXTIFY_ACTION") return;

        const processor = processors[message.action];

        if (!processor || !message.text) return;

        selectedText = message.text;

        selected.textContent = selectedText;
        result.textContent = '';

        resultSection.style.display = 'none';
        copyButton.textContent = '📋 Copy result';

        panel.classList.add('open');

        try {
            currentResult = processor(selectedText);
            result.textContent = currentResult;
            resultSection.style.display = 'block';
        } catch (error) {
            result.textContent = 'Something went wrong: ' + error.message;
            resultSection.style.display = 'block';
        }
    });


    console.log('[Textify] v0.3.0 successfully initialized!');
})();
