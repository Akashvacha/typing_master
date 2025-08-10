// Constants
const TIME_LIMIT_DEFAULT = 60;
const RING_RADIUS = 45;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const CHARS_PER_WORD = 5;

// State
let timeLimit = TIME_LIMIT_DEFAULT;
let timerInterval = null;
let testActive = false;
let startTimestamp = null;
let totalTypedChars = 0;
let correctChars = 0;
let currentQuote = "";

// Element references
const elements = {
    timerRing: document.getElementById("timerRing"),
    ringForeground: document.getElementById("ringForeground"),
    timeLeftEl: document.getElementById("timeLeft"),
    wpmValueEl: document.getElementById("wpmValue"),
    accuracyValueEl: document.getElementById("accuracyValue"),
    cpmValueEl: document.getElementById("cpmValue"),
    typingInput: document.getElementById("typingInput"),
    quoteArea: document.getElementById("quoteArea"),
    startButton: document.getElementById("startButton"),
    restartButton: document.getElementById("restartButton"),
    resultBox: document.getElementById("resultBox"),
    resultWpm: document.getElementById("resultWpm"),
    resultAccuracy: document.getElementById("resultAccuracy"),
    resultTime: document.getElementById("resultTime"),
};

// Utility: Set SVG ring progress (0..1)
function setRingProgress(progressFraction) {
    const offset = RING_CIRCUMFERENCE * (1 - Math.min(Math.max(progressFraction, 0), 1));
    elements.ringForeground.style.strokeDashoffset = offset;
}

// Fetch a quote from API Ninjas and limit to 1-5 lines ~80 chars each
async function fetchParagraph() {
    const apiKey = "Lh+JGQ42UxjX7Uo+d23Usw==EGAl6wgKB0K5dq46"; // Replace with your actual API key
    try {
        const res = await fetch("https://api.api-ninjas.com/v1/quotes", {
            headers: { 'X-Api-Key': apiKey }
        });

        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();
        // data is an array; take first quote text
        let quote = data[0]?.quote || "No quote available.";

        // Break into ~80 char lines for display
        const lines = quote.match(/.{1,80}(\s|$)/g) || [quote];

        // Limit lines to max 5
        const limitedQuote = lines.slice(0, 5).join("\n");

        return limitedQuote;

    } catch (err) {
        console.error("Error fetching quote:", err);
        return "Error: could not load text, please retry.";
    }
}

// Render the quote with span per char
async function renderNewQuote() {
    const paragraph = await fetchParagraph();
    currentQuote = paragraph;

    elements.quoteArea.innerHTML = "";

    for (const ch of currentQuote) {
        const span = document.createElement("span");
        span.className = "char";
        span.textContent = ch;
        elements.quoteArea.appendChild(span);
    }

    requestAnimationFrame(() => elements.quoteArea.classList.add("visible"));
}

// Reset state before a new test
function resetState() {
    clearInterval(timerInterval);
    testActive = false;
    totalTypedChars = 0;
    correctChars = 0;
    startTimestamp = null;

    elements.typingInput.value = "";
    elements.typingInput.disabled = true;

    elements.timeLeftEl.textContent = timeLimit;
    elements.wpmValueEl.textContent = "0";
    elements.cpmValueEl.textContent = "0";
    elements.accuracyValueEl.textContent = "0%";

    elements.resultBox.hidden = true;
    elements.restartButton.disabled = true;

    setRingProgress(0);
    elements.quoteArea.classList.remove("visible");
}

// Start countdown timer and update ring
function startCountdown() {
    const startTime = Date.now();
    startTimestamp = startTime;

    timerInterval = setInterval(() => {
        const elapsedSec = Math.floor((Date.now() - startTime) / 1000);
        const timeLeft = Math.max(0, timeLimit - elapsedSec);

        elements.timeLeftEl.textContent = timeLeft;
        setRingProgress((timeLimit - timeLeft) / timeLimit);

        if (timeLeft <= 0) {
            finishTest(false);
        }
    }, 100);
}

// Finish test and show results
function finishTest(completedEarly) {
    clearInterval(timerInterval);
    testActive = false;
    elements.typingInput.disabled = true;
    elements.restartButton.disabled = false;

    const elapsedSec = completedEarly
        ? Math.max(1, Math.floor((Date.now() - startTimestamp) / 1000))
        : timeLimit;

    const wordsTyped = Math.round(correctChars / CHARS_PER_WORD);
    const wpm = Math.round(wordsTyped / (elapsedSec / 60));
    const cpm = Math.round(totalTypedChars / (elapsedSec / 60));
    const accuracy = totalTypedChars > 0 ? Math.round((correctChars / totalTypedChars) * 100) : 0;

    elements.wpmValueEl.textContent = wpm;
    elements.cpmValueEl.textContent = cpm;
    elements.accuracyValueEl.textContent = `${accuracy}%`;

    elements.resultWpm.textContent = wpm;
    elements.resultAccuracy.textContent = `${accuracy}%`;
    elements.resultTime.textContent = elapsedSec;
    elements.resultBox.hidden = false;

    if (completedEarly) {
        setRingProgress(1);
    }
}

// Handle input typing and live stats update
function handleTypingInput() {
    const typedText = elements.typingInput.value;
    totalTypedChars = typedText.length;

    const charSpans = elements.quoteArea.querySelectorAll("span.char");
    correctChars = 0;

    charSpans.forEach((span, idx) => {
        span.classList.remove("correct", "incorrect", "current");
        if (typedText[idx] === undefined) return;
        if (typedText[idx] === span.textContent) {
            span.classList.add("correct");
            correctChars++;
        } else {
            span.classList.add("incorrect");
        }
    });

    // Mark the current typing position
    if (charSpans[Math.min(totalTypedChars, charSpans.length - 1)]) {
        charSpans[Math.min(totalTypedChars, charSpans.length - 1)].classList.add("current");
    }

    // Live WPM, CPM, accuracy update
    const elapsedMinutes = Math.max((Date.now() - startTimestamp) / 60000, 0.001);
    elements.wpmValueEl.textContent = Math.round((correctChars / CHARS_PER_WORD) / elapsedMinutes);
    elements.cpmValueEl.textContent = Math.round(totalTypedChars / elapsedMinutes);
    elements.accuracyValueEl.textContent = totalTypedChars > 0 ? `${Math.round((correctChars / totalTypedChars) * 100)}%` : "0%";

    // Finish test if all characters match
    if (typedText === currentQuote) {
        finishTest(true);
    }
}

// Initialize app event listeners and start state
function initialize() {
    elements.ringForeground.style.strokeDasharray = RING_CIRCUMFERENCE;
    setRingProgress(0);
    elements.timeLeftEl.textContent = timeLimit;

    renderNewQuote();

    elements.startButton.addEventListener("click", async () => {
        resetState();
        await renderNewQuote();
        setTimeout(() => {
            elements.typingInput.disabled = false;
            elements.typingInput.focus();
            elements.restartButton.disabled = false;
        }, 200);
    });

    elements.restartButton.addEventListener("click", async () => {
        resetState();
        await renderNewQuote();
        setTimeout(() => {
            elements.typingInput.disabled = false;
            elements.typingInput.focus();
        }, 200);
    });

    elements.typingInput.addEventListener("input", () => {
        if (!testActive && elements.typingInput.value.length > 0) {
            testActive = true;
            elements.ringForeground.style.strokeDasharray = RING_CIRCUMFERENCE;
            startCountdown();
        }
        handleTypingInput();
    });

    elements.typingInput.addEventListener("paste", e => e.preventDefault());
}

// Run on page load
initialize();
