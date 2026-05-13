// --- Web Audio API for Premium Sound Effects ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let soundEnabled = true;

function playSound(type) {
    if (!soundEnabled) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'click') {
        // Modern soft click sound
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.05);
        gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.05);
    } else if (type === 'error') {
        // Low error buzz
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.15);
        gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.15);
    } else if (type === 'equals') {
        // Success chime
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(600, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.1);
    }
}

// --- DOM Elements ---
const currentOperandEl = document.getElementById('current-operand');
const previousOperandEl = document.getElementById('previous-operand');
const historyPanel = document.getElementById('history-panel');
const historyList = document.getElementById('history-list');

// --- Calculator State ---
let currentOperand = '0';
let previousOperand = '';
let operation = undefined;
let shouldResetScreen = false;
let history = [];

// --- Calculator Logic ---

// Format numbers nicely (e.g. 1,000,000)
function getDisplayNumber(number) {
    if (number === 'Error') return 'Error';
    
    const stringNumber = number.toString();
    if (stringNumber === '-') return '-0';
    if (stringNumber === '') return '';
    
    const parts = stringNumber.split('.');
    const integerDigits = parseFloat(parts[0]);
    let integerDisplay;
    
    if (isNaN(integerDigits)) {
        integerDisplay = '';
    } else {
        integerDisplay = integerDigits.toLocaleString('en', { maximumFractionDigits: 0 });
        // Handle standalone negative zero visually
        if (stringNumber.startsWith('-') && integerDisplay === '0') {
            integerDisplay = '-0';
        }
    }
    
    if (parts[1] != null) {
        return `${integerDisplay}.${parts[1]}`;
    } else {
        // Keep trailing decimal point if typing
        if (stringNumber.endsWith('.')) {
            return `${integerDisplay}.`;
        }
        return integerDisplay === '' ? '0' : integerDisplay;
    }
}

function updateDisplay() {
    currentOperandEl.innerText = getDisplayNumber(currentOperand);
    
    if (operation != null) {
        previousOperandEl.innerText = `${getDisplayNumber(previousOperand)} ${operation}`;
    } else {
        previousOperandEl.innerText = '';
    }
    
    // Dynamic Font Sizing for long numbers
    const len = currentOperandEl.innerText.length;
    if (len > 14) {
        currentOperandEl.style.fontSize = '1.5rem';
    } else if (len > 10) {
        currentOperandEl.style.fontSize = '1.8rem';
    } else if (len > 7) {
        currentOperandEl.style.fontSize = '2.1rem';
    } else {
        currentOperandEl.style.fontSize = '2.5rem';
    }
}

function clear() {
    currentOperand = '0';
    previousOperand = '';
    operation = undefined;
    updateActiveOperator();
}

function deleteNumber() {
    if (currentOperand === 'Error') {
        clear();
        return;
    }
    if (shouldResetScreen) {
        clear();
        return;
    }
    if (currentOperand.length === 1 || (currentOperand.length === 2 && currentOperand.startsWith('-'))) {
        currentOperand = '0';
    } else {
        currentOperand = currentOperand.toString().slice(0, -1);
    }
}

function appendNumber(number) {
    if (currentOperand === 'Error') clear();
    
    // Prevent multiple decimals
    if (number === '.' && currentOperand.includes('.')) return;
    
    // Prevent extremely long numbers
    if (currentOperand.length > 15 && !shouldResetScreen) return;
    
    if (currentOperand === '0' && number !== '.') {
        currentOperand = number.toString();
    } else {
        if (shouldResetScreen) {
            currentOperand = number.toString();
            shouldResetScreen = false;
        } else {
            currentOperand = currentOperand.toString() + number.toString();
        }
    }
}

function chooseOperation(op) {
    if (currentOperand === 'Error') clear();
    if (currentOperand === '' && previousOperand === '') return;
    
    // Allow changing operator if no new number is typed
    if (currentOperand === '' && previousOperand !== '') {
        operation = op;
        updateActiveOperator();
        return;
    }
    
    if (previousOperand !== '') {
        compute(false); // compute silently without equals sound
    }
    
    operation = op;
    previousOperand = currentOperand;
    currentOperand = '';
    shouldResetScreen = true;
    
    updateActiveOperator();
}

function updateActiveOperator() {
    document.querySelectorAll('.op-btn').forEach(btn => {
        btn.classList.remove('active-op');
        if (btn.dataset.operator === operation) {
            btn.classList.add('active-op');
        }
    });
}

function compute(isEqualsPress = true) {
    let computation;
    const prev = parseFloat(previousOperand);
    const current = parseFloat(currentOperand);
    
    if (isNaN(prev) || isNaN(current)) return;
    
    switch (operation) {
        case '+': computation = prev + current; break;
        case '−': computation = prev - current; break;
        case '×': computation = prev * current; break;
        case '÷':
            if (current === 0) {
                currentOperand = 'Error';
                previousOperand = '';
                operation = undefined;
                playSound('error');
                updateActiveOperator();
                return;
            }
            computation = prev / current; 
            break;
        default: return;
    }
    
    // Fix JS floating point errors (e.g. 0.1 + 0.2 = 0.30000000000000004)
    computation = Math.round(computation * 1e12) / 1e12;
    
    // Add to history
    addToHistory(`${getDisplayNumber(prev)} ${operation} ${getDisplayNumber(current)}`, getDisplayNumber(computation));
    
    currentOperand = computation.toString();
    operation = undefined;
    previousOperand = '';
    shouldResetScreen = true;
    
    if (isEqualsPress) playSound('equals');
    updateActiveOperator();
}

function toggleSign() {
    if (currentOperand === 'Error' || currentOperand === '0') return;
    currentOperand = (parseFloat(currentOperand) * -1).toString();
}

function calculatePercent() {
    if (currentOperand === 'Error' || currentOperand === '0') return;
    currentOperand = (parseFloat(currentOperand) / 100).toString();
}

// --- History Logic ---

function addToHistory(expr, res) {
    history.unshift({ expr, res });
    if (history.length > 20) history.pop();
    renderHistory();
}

function renderHistory() {
    historyList.innerHTML = '';
    history.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <div class="history-expr">${item.expr} =</div>
            <div class="history-res">${item.res}</div>
        `;
        div.addEventListener('click', () => {
            currentOperand = item.res.replace(/,/g, ''); // Remove commas to parse cleanly
            shouldResetScreen = true;
            updateDisplay();
            playSound('click');
        });
        historyList.appendChild(div);
    });
}

// --- Event Listeners for UI ---

// Number Buttons
document.querySelectorAll('.num-btn').forEach(button => {
    button.addEventListener('click', () => {
        appendNumber(button.dataset.number);
        updateDisplay();
    });
});

// Operator Buttons
document.querySelectorAll('.op-btn').forEach(button => {
    button.addEventListener('click', () => {
        chooseOperation(button.dataset.operator);
        updateDisplay();
    });
});

// Function Buttons
document.querySelectorAll('.fn-btn').forEach(button => {
    button.addEventListener('click', () => {
        const action = button.dataset.action;
        if (action === 'clear') clear();
        if (action === 'delete') deleteNumber();
        if (action === 'toggle-sign') toggleSign();
        if (action === 'percent') calculatePercent();
        updateDisplay();
    });
});

// Equals Button
document.querySelector('.eq-btn').addEventListener('click', () => {
    compute(true);
    updateDisplay();
});

// Ripple Effect & Click Sounds for all buttons
document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('mousedown', function (e) {
        if (!this.classList.contains('eq-btn')) {
            playSound('click');
        }
        
        // Calculate Ripple Position
        const rect = this.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        const ripple = document.createElement('span');
        ripple.classList.add('ripple');
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        
        this.appendChild(ripple);
        
        setTimeout(() => ripple.remove(), 600);
    });
});

// --- Top Controls ---

// Theme Toggle
document.getElementById('theme-toggle').addEventListener('click', () => {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', newTheme);
    
    document.getElementById('theme-toggle').innerHTML = newTheme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    playSound('click');
});

// History Toggle
document.getElementById('history-toggle').addEventListener('click', () => {
    historyPanel.classList.toggle('hidden');
    playSound('click');
});

// Sound Toggle
document.getElementById('sound-toggle').addEventListener('click', (e) => {
    soundEnabled = !soundEnabled;
    const btn = e.currentTarget;
    if (soundEnabled) {
        btn.classList.add('active');
        btn.innerHTML = '<i class="fas fa-volume-up"></i>';
        playSound('click');
    } else {
        btn.classList.remove('active');
        btn.innerHTML = '<i class="fas fa-volume-mute"></i>';
    }
});

// Clear History
document.getElementById('clear-history').addEventListener('click', () => {
    history = [];
    renderHistory();
    playSound('click');
});

// Theme Colors
document.querySelectorAll('.color-dot').forEach(dot => {
    dot.addEventListener('click', (e) => {
        document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
        e.target.classList.add('active');
        document.body.setAttribute('data-color', e.target.dataset.color);
        playSound('click');
    });
});

// --- Keyboard Support ---

window.addEventListener('keydown', (e) => {
    // Prevent default browser behavior for shortcuts
    if (['Enter', 'Backspace', 'Escape', ' '].includes(e.key)) {
        if (e.target.nodeName !== 'INPUT') e.preventDefault();
    }
    
    // Numbers & Decimals
    if ((e.key >= '0' && e.key <= '9') || e.key === '.') {
        appendNumber(e.key);
        playSound('click');
        triggerKeyEffect(`[data-number="${e.key}"]`);
    }
    
    // Operators
    const opMap = { '+': '+', '-': '−', '*': '×', '/': '÷' };
    if (opMap[e.key]) {
        chooseOperation(opMap[e.key]);
        playSound('click');
        triggerKeyEffect(`[data-operator="${opMap[e.key]}"]`);
    }
    
    // Equals
    if (e.key === '=' || e.key === 'Enter') {
        compute(true);
        triggerKeyEffect('.eq-btn');
    }
    
    // Backspace / Delete
    if (e.key === 'Backspace') {
        deleteNumber();
        playSound('click');
        triggerKeyEffect('[data-action="delete"]');
    }
    
    // Clear
    if (e.key === 'Escape') {
        clear();
        playSound('click');
        triggerKeyEffect('[data-action="clear"]');
    }
    
    // Percent
    if (e.key === '%') {
        calculatePercent();
        playSound('click');
        triggerKeyEffect('[data-action="percent"]');
    }

    updateDisplay();
});

// Visual effect for keyboard presses
function triggerKeyEffect(selector) {
    const btn = document.querySelector(selector);
    if (btn) {
        btn.classList.add('active-keyboard');
        setTimeout(() => btn.classList.remove('active-keyboard'), 150);
    }
}

// --- Initialization ---

// Set initial color explicitly
document.body.setAttribute('data-color', 'neon-blue');
updateDisplay();
