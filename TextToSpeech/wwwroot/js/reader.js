document.addEventListener('DOMContentLoaded', () => {

    const synth = window.speechSynthesis;

    const textInput = document.getElementById('text-input');
    const textContainer = document.getElementById('text-container');
    const voiceSelect = document.getElementById('voice-select');
    const rateSelect = document.getElementById('rate-select');

    const btnPlay = document.getElementById('btn-play');
    const btnPause = document.getElementById('btn-pause');
    const btnStop = document.getElementById('btn-stop');
    const btnPrev = document.getElementById('btn-prev');
    const btnNext = document.getElementById('btn-next');
    const statusText = document.getElementById('status');

    let rawSegments = [];
    let currentSentenceIndex = 0;
    let isPaused = false;
    let isPlaying = false;
    let availableVoices = [];
    let voicesLoadPromise = null;

    // ----------------------------
    // Загрузка голосов
    // ----------------------------

    function getRussianVoicesFirst(voices) {

        const ruVoices = voices.filter(v => v.lang.toLowerCase().startsWith('ru'));
        const otherVoices = voices.filter(v => !v.lang.toLowerCase().startsWith('ru'));

        return [...ruVoices, ...otherVoices];
    }

    function renderVoices(voices) {

        const selectedVoiceName = voiceSelect.value;

        voiceSelect.innerHTML = '';

        if (voices.length === 0) {

            const option = document.createElement('option');
            option.textContent = 'Голоса не найдены. Проверьте голоса Windows.';
            option.value = '';
            voiceSelect.appendChild(option);
            voiceSelect.disabled = true;

            return;
        }

        voiceSelect.disabled = false;

        getRussianVoicesFirst(voices).forEach(voice => {

            const option = document.createElement('option');

            option.textContent = `${voice.name} (${voice.lang})`;
            option.value = voice.name;

            voiceSelect.appendChild(option);
        });

        const preferredVoice = voices.find(v => v.name === selectedVoiceName)
            ?? voices.find(v => v.lang.toLowerCase().startsWith('ru'));

        if (preferredVoice) {
            voiceSelect.value = preferredVoice.name;
        }
    }

    function loadVoices() {

        availableVoices = synth.getVoices();
        renderVoices(availableVoices);

        return availableVoices;
    }

    function waitForVoices() {

        if (voicesLoadPromise) {
            return voicesLoadPromise;
        }

        voicesLoadPromise = new Promise(resolve => {

            const maxAttempts = 20;
            let attempts = 0;

            const tryLoad = () => {

                const voices = loadVoices();

                if (voices.length > 0 || attempts >= maxAttempts) {
                    resolve(voices);
                    return;
                }

                attempts++;
                window.setTimeout(tryLoad, 250);
            };

            tryLoad();
        });

        return voicesLoadPromise;
    }

    if (!synth) {
        voiceSelect.innerHTML = '<option value="">Синтез речи не поддерживается</option>';
        voiceSelect.disabled = true;
        statusText.textContent = 'Ваш браузер не поддерживает Web Speech API';
        btnPlay.disabled = true;
        btnPause.disabled = true;
        btnStop.disabled = true;

        return;
    }

    if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', loadVoices);
    }
    else {
        synth.onvoiceschanged = loadVoices;
    }

    waitForVoices();

    // ----------------------------
    // Подготовка текста
    // ----------------------------

    function prepareTextDisplay(text) {

        if (!text.trim()) {
            return [];
        }

        const parts = text.split(/([.!?\n]+)/);

        rawSegments = [];

        for (let i = 0; i < parts.length; i++) {

            if (!parts[i]) {
                continue;
            }

            if (/[.!?\n]/.test(parts[i])) {

                if (rawSegments.length > 0) {
                    rawSegments[rawSegments.length - 1] += parts[i];
                }
                else {
                    rawSegments.push(parts[i]);
                }
            }
            else {
                rawSegments.push(parts[i]);
            }
        }

        textContainer.innerHTML = '';

        rawSegments.forEach((segment, index) => {

            const span = document.createElement('span');

            span.id = `seg-${index}`;

            span.textContent = segment;

            textContainer.appendChild(span);
        });
    }

    // ----------------------------
    // Подсветка
    // ----------------------------

    function updateHighlight(index) {

        const oldHighlight = textContainer.querySelector('.highlight');

        if (oldHighlight) {
            oldHighlight.classList.remove('highlight');
        }

        const currentSpan = document.getElementById(`seg-${index}`);

        if (currentSpan) {

            currentSpan.classList.add('highlight');

            currentSpan.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest'
            });
        }

        btnPrev.disabled = index <= 0 || !isPlaying;

        btnNext.disabled = index >= rawSegments.length - 1 || !isPlaying;
    }

    // ----------------------------
    // Сохранение лога
    // ----------------------------

    async function saveSpeechLog() {

        const data = {
            text: textInput.value,
            voiceName: voiceSelect.value,
            rate: parseFloat(rateSelect.value)
        };

        await fetch('/api/speechlogs', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
    }

    // ----------------------------
    // Озвучивание
    // ----------------------------

    function speakCurrentSentence() {

        if (currentSentenceIndex >= rawSegments.length) {

            statusText.textContent = "Чтение завершено";

            isPlaying = false;

            btnPrev.disabled = true;
            btnNext.disabled = true;

            return;
        }

        const textSegment = rawSegments[currentSentenceIndex].trim();

        if (!textSegment) {

            currentSentenceIndex++;

            speakCurrentSentence();

            return;
        }

        updateHighlight(currentSentenceIndex);

        const utterance = new SpeechSynthesisUtterance(textSegment);

        utterance.voice = availableVoices.find(v => v.name === voiceSelect.value)
            ?? synth.getVoices().find(v => v.name === voiceSelect.value)
            ?? null;

        utterance.rate = parseFloat(rateSelect.value);

        utterance.onend = function () {

            if (isPlaying && !isPaused) {

                currentSentenceIndex++;

                speakCurrentSentence();
            }
        };

        statusText.textContent =
            `Читаю часть ${currentSentenceIndex + 1} из ${rawSegments.length}`;

        synth.speak(utterance);
    }

    // ----------------------------
    // Кнопка Читать
    // ----------------------------

    btnPlay.addEventListener('click', async () => {

        await waitForVoices();

        if (isPaused) {

            synth.resume();

            isPaused = false;

            statusText.textContent = "Продолжение чтения";

            return;
        }

        synth.cancel();

        prepareTextDisplay(textInput.value);

        currentSentenceIndex = 0;

        isPaused = false;

        if (rawSegments.length > 0) {

            isPlaying = true;

            await saveSpeechLog();

            speakCurrentSentence();
        }
        else {
            statusText.textContent = "Введите текст";
        }
    });

    // ----------------------------
    // Пауза
    // ----------------------------

    btnPause.addEventListener('click', () => {

        if (synth.speaking && !isPaused) {

            synth.pause();

            isPaused = true;

            statusText.textContent = "Пауза";
        }
    });

    // ----------------------------
    // Стоп
    // ----------------------------

    btnStop.addEventListener('click', () => {

        isPlaying = false;

        isPaused = false;

        synth.cancel();

        currentSentenceIndex = 0;

        const oldHighlight =
            textContainer.querySelector('.highlight');

        if (oldHighlight) {
            oldHighlight.classList.remove('highlight');
        }

        statusText.textContent = "Остановлено";

        btnPrev.disabled = true;
        btnNext.disabled = true;
    });

    // ----------------------------
    // Назад
    // ----------------------------

    btnPrev.addEventListener('click', () => {

        if (currentSentenceIndex > 0) {

            synth.cancel();

            isPaused = false;

            currentSentenceIndex--;

            speakCurrentSentence();
        }
    });

    // ----------------------------
    // Вперёд
    // ----------------------------

    btnNext.addEventListener('click', () => {

        if (currentSentenceIndex < rawSegments.length - 1) {

            synth.cancel();

            isPaused = false;

            currentSentenceIndex++;

            speakCurrentSentence();
        }
    });

});
