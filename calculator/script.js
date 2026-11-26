/**
 * ============================================================================
 * ApexCalc Pro - Modern High-Precision Calculator Logic
 * Developed by (Kuldeep)
 * ============================================================================
 */

(function () {
  'use strict';

  // --- 1. DOM Elements ---
  const expressionDisplay = document.getElementById('expression-display');
  const livePreviewBadge = document.getElementById('live-preview-badge');
  const previewValElem = document.getElementById('preview-val');
  const mainDisplay = document.getElementById('main-display');

  const keypad = document.getElementById('keypad');
  const scientificPanel = document.getElementById('scientific-panel');
  const toggleSciBtn = document.getElementById('toggle-sci-btn');
  const sciBtnText = document.getElementById('sci-btn-text');

  const copyBtn = document.getElementById('copy-btn');
  const screenBackspaceBtn = document.getElementById('screen-backspace-btn');
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toast-message');

  // Themes
  const themeBtn = document.getElementById('theme-btn');
  const themeDropdown = document.getElementById('theme-dropdown');
  const themeLabel = document.getElementById('theme-label');
  const themeOpts = document.querySelectorAll('.theme-opt');

  // Sound FX
  const soundToggleBtn = document.getElementById('sound-toggle-btn');
  const soundOnIcon = soundToggleBtn.querySelector('.sound-on');
  const soundOffIcon = soundToggleBtn.querySelector('.sound-off');

  // History Drawer
  const historyToggleBtn = document.getElementById('history-toggle-btn');
  const historyDrawer = document.getElementById('history-drawer');
  const closeHistoryBtn = document.getElementById('close-history-btn');
  const clearHistoryBtn = document.getElementById('clear-history-btn');
  const historyList = document.getElementById('history-list');
  const historyEmpty = document.getElementById('history-empty');
  const historyCountBadge = document.getElementById('history-count');

  // Keyboard Shortcuts Modal
  const shortcutsBtn = document.getElementById('shortcuts-btn');
  const shortcutsModal = document.getElementById('shortcuts-modal');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const gotItBtn = document.getElementById('got-it-btn');

  // --- 2. Calculator State ---
  let state = {
    expression: '',       // The raw mathematical expression
    isCalculated: false,  // True right after '=' is pressed
    lastResult: 0,        // Last computed numeric result
    hasError: false,      // Error flag
    memory: 0             // Memory register
  };

  const STORAGE_KEYS = {
    THEME: 'apexcalc_theme',
    SOUND: 'apexcalc_sound',
    HISTORY: 'apexcalc_history'
  };

  let soundEnabled = localStorage.getItem(STORAGE_KEYS.SOUND) !== 'false';
  let historyData = [];

  // --- 3. Web Audio API Click Synthesis ---
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audioCtx = new AudioContext();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playClickSound(type = 'default') {
    if (!soundEnabled) return;
    try {
      initAudio();
      if (!audioCtx) return;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      const now = audioCtx.currentTime;
      let startFreq = 800;
      let endFreq = 200;
      let duration = 0.025;
      let volume = 0.08;

      if (type === 'operator') {
        startFreq = 1100;
        endFreq = 400;
        volume = 0.1;
      } else if (type === 'equals') {
        startFreq = 600;
        endFreq = 1200;
        duration = 0.045;
        volume = 0.12;
      } else if (type === 'clear') {
        startFreq = 400;
        endFreq = 150;
        volume = 0.1;
      }

      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {
      // Audio not supported or blocked by user gesture policy
    }
  }

  // --- 4. Expression Parsing & Arithmetic Engine ---

  /**
   * Safe, AST / Shunting-Yard based arithmetic evaluator without eval()
   * Supports: +, -, *, /, %, ^, sqrt, pi, e, unary negation, parentheses
   */
  function evaluateExpression(exprStr) {
    if (!exprStr || !exprStr.trim()) return 0;

    // 1. Sanitize & Normalize tokens
    let sanitized = exprStr
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/π/g, `${Math.PI}`)
      .replace(/\be\b/g, `${Math.E}`);

    // Tokenize
    const tokens = tokenize(sanitized);
    if (!tokens || tokens.length === 0) return 0;

    // Convert infix tokens to postfix (RPN) using Shunting-Yard algorithm
    const rpn = shuntingYard(tokens);

    // Evaluate RPN
    return evaluateRPN(rpn);
  }

  /**
   * Tokenizer for arithmetic expressions
   */
  function tokenize(str) {
    const tokens = [];
    let i = 0;
    const len = str.length;

    while (i < len) {
      const char = str[i];

      // Skip whitespace
      if (/\s/.test(char)) {
        i++;
        continue;
      }

      // Check numbers (integer or floating point, including scientific e.g. 1.5e-3)
      if (/[0-9]/.test(char) || (char === '.' && i + 1 < len && /[0-9]/.test(str[i + 1]))) {
        let numStr = '';
        while (i < len && /[0-9.]/.test(str[i])) {
          numStr += str[i];
          i++;
        }
        tokens.push({ type: 'number', value: parseFloat(numStr) });
        continue;
      }

      // Check functions (sqrt, abs, sq)
      if (/[a-zA-Z]/.test(char)) {
        let ident = '';
        while (i < len && /[a-zA-Z0-9]/.test(str[i])) {
          ident += str[i];
          i++;
        }
        if (ident === 'sqrt' || ident === 'abs') {
          tokens.push({ type: 'function', value: ident });
        } else {
          // If unrecognized, treat as number if possible or ignore
          const val = parseFloat(ident);
          if (!isNaN(val)) tokens.push({ type: 'number', value: val });
        }
        continue;
      }

      // Check operators & parentheses
      if ('+-*/%^()'.includes(char)) {
        // Distinguish binary minus from unary negation
        if (char === '-') {
          const prev = tokens[tokens.length - 1];
          const isUnary = !prev || prev.type === 'operator' || (prev.type === 'paren' && prev.value === '(');
          if (isUnary) {
            tokens.push({ type: 'operator', value: 'u-', precedence: 4, assoc: 'right' });
            i++;
            continue;
          }
        }

        if (char === '(' || char === ')') {
          tokens.push({ type: 'paren', value: char });
        } else {
          let prec = 2;
          let assoc = 'left';
          if (char === '*' || char === '/' || char === '%') {
            prec = 3;
          } else if (char === '^') {
            prec = 5;
            assoc = 'right';
          }
          tokens.push({ type: 'operator', value: char, precedence: prec, assoc });
        }
        i++;
        continue;
      }

      // Unknown character, skip
      i++;
    }

    return tokens;
  }

  /**
   * Shunting-yard algorithm to transform infix to RPN
   */
  function shuntingYard(tokens) {
    const output = [];
    const opStack = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      if (token.type === 'number') {
        output.push(token);
      } else if (token.type === 'function') {
        opStack.push(token);
      } else if (token.type === 'operator') {
        while (
          opStack.length > 0 &&
          opStack[opStack.length - 1].type !== 'paren' &&
          ((token.assoc === 'left' && token.precedence <= opStack[opStack.length - 1].precedence) ||
           (token.assoc === 'right' && token.precedence < opStack[opStack.length - 1].precedence))
        ) {
          output.push(opStack.pop());
        }
        opStack.push(token);
      } else if (token.type === 'paren' && token.value === '(') {
        opStack.push(token);
      } else if (token.type === 'paren' && token.value === ')') {
        while (opStack.length > 0 && opStack[opStack.length - 1].value !== '(') {
          output.push(opStack.pop());
        }
        if (opStack.length > 0 && opStack[opStack.length - 1].value === '(') {
          opStack.pop(); // Pop '('
        }
        if (opStack.length > 0 && opStack[opStack.length - 1].type === 'function') {
          output.push(opStack.pop());
        }
      }
    }

    while (opStack.length > 0) {
      const top = opStack.pop();
      if (top.type !== 'paren') {
        output.push(top);
      }
    }

    return output;
  }

  /**
   * Evaluates Reverse Polish Notation array
   */
  function evaluateRPN(rpn) {
    const stack = [];

    for (let i = 0; i < rpn.length; i++) {
      const token = rpn[i];

      if (token.type === 'number') {
        stack.push(token.value);
      } else if (token.type === 'operator') {
        if (token.value === 'u-') {
          const a = stack.pop() || 0;
          stack.push(-a);
        } else {
          const b = stack.pop();
          const a = stack.pop();
          if (a === undefined || b === undefined) continue;

          switch (token.value) {
            case '+': stack.push(a + b); break;
            case '-': stack.push(a - b); break;
            case '*': stack.push(a * b); break;
            case '/':
              if (b === 0) throw new Error('Cannot divide by zero');
              stack.push(a / b);
              break;
            case '%':
              if (b === 0) throw new Error('Cannot divide by zero');
              stack.push(a % b);
              break;
            case '^': stack.push(Math.pow(a, b)); break;
            default: break;
          }
        }
      } else if (token.type === 'function') {
        const a = stack.pop();
        if (a === undefined) continue;
        if (token.value === 'sqrt') {
          if (a < 0) throw new Error('Invalid input');
          stack.push(Math.sqrt(a));
        } else if (token.value === 'abs') {
          stack.push(Math.abs(a));
        }
      }
    }

    if (stack.length === 0) return 0;
    const finalVal = stack[0];
    if (isNaN(finalVal)) throw new Error('Invalid calculation');
    return cleanFloatingPoint(finalVal);
  }

  /**
   * Fixes JavaScript floating-point precision issues like 0.1 + 0.2 = 0.30000000000000004
   */
  function cleanFloatingPoint(num) {
    if (typeof num !== 'number' || isNaN(num) || !isFinite(num)) return num;
    // Round to 12 decimal places to eliminate float quirks
    return parseFloat(num.toPrecision(12));
  }

  /**
   * Formats numbers for display with comma grouping when practical
   */
  function formatForDisplay(num) {
    if (num === null || num === undefined) return '0';
    if (typeof num === 'string') return num;
    if (isNaN(num)) return 'Error';
    if (!isFinite(num)) return num > 0 ? 'Infinity' : '-Infinity';

    const absNum = Math.abs(num);
    // Use scientific notation for very large or tiny numbers
    if ((absNum >= 1e14 || (absNum > 0 && absNum < 1e-6)) && absNum !== 0) {
      return num.toExponential(6).replace(/\+/, '');
    }

    const parts = num.toString().split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  // --- 5. UI Updates & Display Rendering ---

  function updateDisplay() {
    // 1. Update font size scaling based on length
    const displayLen = mainDisplay.textContent.length;
    mainDisplay.classList.remove('font-lg', 'font-md', 'font-sm');
    if (displayLen > 18) {
      mainDisplay.classList.add('font-sm');
    } else if (displayLen > 13) {
      mainDisplay.classList.add('font-md');
    } else if (displayLen > 9) {
      mainDisplay.classList.add('font-lg');
    }

    // 2. Real-time live result evaluation
    updateRealtimePreview();
  }

  function updateRealtimePreview() {
    if (state.hasError || !state.expression || state.isCalculated) {
      livePreviewBadge.classList.remove('visible');
      return;
    }

    try {
      // Check if expression has any operator and numbers
      const hasOp = /[+\-×*÷/^%]/.test(state.expression);
      if (!hasOp) {
        livePreviewBadge.classList.remove('visible');
        return;
      }

      // Try auto-balancing unclosed parentheses for real-time preview
      let exprToTest = state.expression;
      const openCount = (exprToTest.match(/\(/g) || []).length;
      const closeCount = (exprToTest.match(/\)/g) || []).length;
      if (openCount > closeCount) {
        exprToTest += ')'.repeat(openCount - closeCount);
      }

      // Strip trailing operator if user is still typing e.g. "12 + "
      const sanitized = exprToTest.replace(/[+\-×*÷/^%]+$/, '');
      if (!sanitized) {
        livePreviewBadge.classList.remove('visible');
        return;
      }

      const previewRes = evaluateExpression(sanitized);
      if (typeof previewRes === 'number' && !isNaN(previewRes) && isFinite(previewRes)) {
        previewValElem.textContent = formatForDisplay(previewRes);
        livePreviewBadge.classList.add('visible');
      } else {
        livePreviewBadge.classList.remove('visible');
      }
    } catch (e) {
      livePreviewBadge.classList.remove('visible');
    }
  }

  // --- 6. Input Handlers ---

  function handleNumberInput(digit) {
    playClickSound('default');

    if (state.hasError || state.isCalculated) {
      state.expression = digit.toString();
      state.isCalculated = false;
      state.hasError = false;
      expressionDisplay.textContent = '';
    } else {
      // Prevent consecutive zeros at start
      if (state.expression === '0' && digit === '0') return;
      if (state.expression === '0') {
        state.expression = digit.toString();
      } else {
        state.expression += digit;
      }
    }

    mainDisplay.textContent = state.expression;
    updateDisplay();
  }

  function handleDecimalInput() {
    playClickSound('default');

    if (state.hasError || state.isCalculated) {
      state.expression = '0.';
      state.isCalculated = false;
      state.hasError = false;
      expressionDisplay.textContent = '';
      mainDisplay.textContent = state.expression;
      updateDisplay();
      return;
    }

    // Get the current number segment being typed
    const parts = state.expression.split(/[+\-×*÷/^%()]/);
    const currentPart = parts[parts.length - 1];

    if (currentPart.includes('.')) {
      // Already contains a decimal point, reject
      return;
    }

    if (currentPart === '' || /[+\-×*÷/^%(]$/.test(state.expression)) {
      state.expression += '0.';
    } else {
      state.expression += '.';
    }

    mainDisplay.textContent = state.expression;
    updateDisplay();
  }

  function handleOperatorInput(opSymbol) {
    playClickSound('operator');

    if (state.hasError) {
      clearAll();
      return;
    }

    let displayOp = opSymbol;
    if (opSymbol === '/') displayOp = '÷';
    if (opSymbol === '*') displayOp = '×';
    if (opSymbol === '-') displayOp = '−';

    // If calculation just completed, chain off the last result
    if (state.isCalculated) {
      state.expression = state.lastResult.toString() + ' ' + displayOp + ' ';
      state.isCalculated = false;
      expressionDisplay.textContent = '';
      mainDisplay.textContent = state.expression;
      updateDisplay();
      return;
    }

    if (!state.expression) {
      // Allow leading minus for negative values
      if (displayOp === '−') {
        state.expression = '−';
        mainDisplay.textContent = state.expression;
        updateDisplay();
      }
      return;
    }

    // Check if ends with operator and replace
    const trimmed = state.expression.trimEnd();
    if (/[+−×÷^%]$/.test(trimmed)) {
      // Replace last operator
      state.expression = trimmed.slice(0, -1) + displayOp + ' ';
    } else {
      state.expression = trimmed + ' ' + displayOp + ' ';
    }

    mainDisplay.textContent = state.expression;
    updateDisplay();
  }

  function handleParentheses() {
    playClickSound('operator');

    if (state.hasError || state.isCalculated) {
      state.expression = '(';
      state.isCalculated = false;
      state.hasError = false;
      mainDisplay.textContent = state.expression;
      updateDisplay();
      return;
    }

    const openCount = (state.expression.match(/\(/g) || []).length;
    const closeCount = (state.expression.match(/\)/g) || []).length;
    const lastChar = state.expression.trim().slice(-1);

    // If there are unclosed parens and last token is a number or ')', close it
    if (openCount > closeCount && (/[0-9)]/.test(lastChar))) {
      state.expression += ')';
    } else {
      // Open paren: if preceding is a number, insert implicit multiplication
      if (/[0-9)]$/.test(state.expression.trim())) {
        state.expression += ' × (';
      } else {
        state.expression += '(';
      }
    }

    mainDisplay.textContent = state.expression;
    updateDisplay();
  }

  function handleToggleSign() {
    playClickSound('operator');

    if (state.hasError) return;

    if (state.isCalculated) {
      state.lastResult = -state.lastResult;
      state.expression = state.lastResult.toString();
      state.isCalculated = false;
      mainDisplay.textContent = state.expression;
      updateDisplay();
      return;
    }

    if (!state.expression || state.expression === '0') {
      state.expression = '−';
      mainDisplay.textContent = state.expression;
      updateDisplay();
      return;
    }

    // If starts with unary minus and is single number
    if (state.expression.startsWith('−')) {
      state.expression = state.expression.slice(1);
    } else {
      state.expression = '−' + state.expression;
    }

    mainDisplay.textContent = state.expression;
    updateDisplay();
  }

  function handlePercent() {
    playClickSound('operator');

    if (state.hasError || !state.expression) return;

    if (state.isCalculated) {
      const res = cleanFloatingPoint(state.lastResult / 100);
      state.lastResult = res;
      state.expression = res.toString();
      mainDisplay.textContent = formatForDisplay(res);
      updateDisplay();
      return;
    }

    state.expression += '%';
    mainDisplay.textContent = state.expression;
    updateDisplay();
  }

  function handleBackspace() {
    playClickSound('default');

    if (state.hasError || state.isCalculated) {
      clearAll();
      return;
    }

    if (state.expression.length > 0) {
      // If trailing space from operator, remove space and operator
      let trimmed = state.expression.trimEnd();
      if (state.expression.endsWith(' ')) {
        state.expression = trimmed.slice(0, -1).trimEnd();
      } else {
        state.expression = state.expression.slice(0, -1);
      }
    }

    if (state.expression === '' || state.expression === '-') {
      state.expression = '';
      mainDisplay.textContent = '0';
    } else {
      mainDisplay.textContent = state.expression;
    }

    updateDisplay();
  }

  function clearAll() {
    playClickSound('clear');

    state.expression = '';
    state.isCalculated = false;
    state.hasError = false;
    expressionDisplay.textContent = '';
    livePreviewBadge.classList.remove('visible');
    mainDisplay.textContent = '0';
    mainDisplay.classList.remove('font-lg', 'font-md', 'font-sm');
  }

  function handleCalculate() {
    playClickSound('equals');

    if (!state.expression || state.hasError) return;

    // Auto-close any open parentheses
    let finalExpr = state.expression;
    const openCount = (finalExpr.match(/\(/g) || []).length;
    const closeCount = (finalExpr.match(/\)/g) || []).length;
    if (openCount > closeCount) {
      finalExpr += ')'.repeat(openCount - closeCount);
    }

    // Remove any trailing loose operators
    finalExpr = finalExpr.trim().replace(/[+−×÷^%]+$/, '').trim();
    if (!finalExpr) return;

    try {
      const result = evaluateExpression(finalExpr);

      if (typeof result !== 'number' || isNaN(result)) {
        throw new Error('Invalid calculation');
      }

      // Record to History
      addHistoryRecord(finalExpr, result);

      // Update Screen
      expressionDisplay.textContent = finalExpr + ' =';
      livePreviewBadge.classList.remove('visible');
      mainDisplay.textContent = formatForDisplay(result);

      state.lastResult = result;
      state.expression = result.toString();
      state.isCalculated = true;
      state.hasError = false;

      updateDisplay();
    } catch (err) {
      state.hasError = true;
      expressionDisplay.textContent = finalExpr;
      livePreviewBadge.classList.remove('visible');
      mainDisplay.textContent = err.message || 'Error';
    }
  }

  // --- 7. Scientific Panel Functions ---

  function handleScientific(action, val) {
    playClickSound('operator');

    if (state.hasError) clearAll();

    const currentVal = state.isCalculated ? state.lastResult : parseFloat(state.expression) || 0;

    switch (action) {
      case 'sci-square': {
        const res = cleanFloatingPoint(currentVal * currentVal);
        addHistoryRecord(`sq(${currentVal})`, res);
        expressionDisplay.textContent = `(${currentVal})² =`;
        mainDisplay.textContent = formatForDisplay(res);
        state.lastResult = res;
        state.expression = res.toString();
        state.isCalculated = true;
        break;
      }
      case 'sci-sqrt': {
        if (currentVal < 0) {
          state.hasError = true;
          mainDisplay.textContent = 'Invalid Input';
          return;
        }
        const res = cleanFloatingPoint(Math.sqrt(currentVal));
        addHistoryRecord(`√(${currentVal})`, res);
        expressionDisplay.textContent = `√(${currentVal}) =`;
        mainDisplay.textContent = formatForDisplay(res);
        state.lastResult = res;
        state.expression = res.toString();
        state.isCalculated = true;
        break;
      }
      case 'sci-power': {
        handleOperatorInput('^');
        break;
      }
      case 'sci-reciprocal': {
        if (currentVal === 0) {
          state.hasError = true;
          mainDisplay.textContent = 'Cannot divide by 0';
          return;
        }
        const res = cleanFloatingPoint(1 / currentVal);
        addHistoryRecord(`1 / (${currentVal})`, res);
        expressionDisplay.textContent = `1 / (${currentVal}) =`;
        mainDisplay.textContent = formatForDisplay(res);
        state.lastResult = res;
        state.expression = res.toString();
        state.isCalculated = true;
        break;
      }
      case 'sci-abs': {
        const res = cleanFloatingPoint(Math.abs(currentVal));
        expressionDisplay.textContent = `|${currentVal}| =`;
        mainDisplay.textContent = formatForDisplay(res);
        state.lastResult = res;
        state.expression = res.toString();
        state.isCalculated = true;
        break;
      }
      case 'insert-const': {
        if (state.isCalculated) state.expression = '';
        state.isCalculated = false;
        state.expression += val;
        mainDisplay.textContent = state.expression;
        break;
      }
      case 'insert-ans': {
        if (state.isCalculated) state.expression = '';
        state.isCalculated = false;
        state.expression += state.lastResult.toString();
        mainDisplay.textContent = state.expression;
        break;
      }
      default: break;
    }

    updateDisplay();
  }

  // --- 8. History Drawer Management ---

  function loadHistoryFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.HISTORY);
      if (stored) {
        historyData = JSON.parse(stored);
        if (!Array.isArray(historyData)) historyData = [];
      }
    } catch (e) {
      historyData = [];
    }
    renderHistory();
  }

  function saveHistoryToStorage() {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(historyData));
    } catch (e) {}
  }

  function addHistoryRecord(expr, res) {
    const record = {
      id: Date.now(),
      expression: expr,
      result: res,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    historyData.unshift(record);
    if (historyData.length > 50) historyData.pop(); // Keep 50 items

    saveHistoryToStorage();
    renderHistory();
  }

  function renderHistory() {
    historyCountBadge.textContent = historyData.length;

    if (historyData.length === 0) {
      historyEmpty.style.display = 'flex';
      const items = historyList.querySelectorAll('.history-item');
      items.forEach(item => item.remove());
      return;
    }

    historyEmpty.style.display = 'none';

    // Clear previous items
    const oldItems = historyList.querySelectorAll('.history-item');
    oldItems.forEach(item => item.remove());

    historyData.forEach(item => {
      const card = document.createElement('div');
      card.className = 'history-item';
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Recall ${item.expression} equals ${item.result}`);

      card.innerHTML = `
        <div class="history-time">${item.time}</div>
        <div class="history-expr">${escapeHtml(item.expression)} =</div>
        <div class="history-res">${formatForDisplay(item.result)}</div>
      `;

      card.addEventListener('click', () => {
        playClickSound('default');
        state.expression = item.result.toString();
        state.lastResult = item.result;
        state.isCalculated = true;
        state.hasError = false;
        expressionDisplay.textContent = item.expression + ' =';
        mainDisplay.textContent = formatForDisplay(item.result);
        updateDisplay();
        showToast(`Recalled: ${formatForDisplay(item.result)}`);
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          card.click();
        }
      });

      historyList.appendChild(card);
    });
  }

  function clearHistory() {
    if (historyData.length === 0) return;
    historyData = [];
    saveHistoryToStorage();
    renderHistory();
    playClickSound('clear');
    showToast('Calculation history cleared');
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // --- 9. Toast Notifications ---
  let toastTimer = null;
  function showToast(msg) {
    toastMessage.textContent = msg;
    toast.classList.add('show');
    toast.setAttribute('aria-hidden', 'false');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      toast.setAttribute('aria-hidden', 'true');
    }, 2200);
  }

  // --- 10. Clipboard Copy ---
  function copyCurrentResult() {
    playClickSound('default');
    const textToCopy = mainDisplay.textContent.trim();

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(textToCopy)
        .then(() => showToast(`Copied: ${textToCopy}`))
        .catch(() => fallbackCopy(textToCopy));
    } else {
      fallbackCopy(textToCopy);
    }
  }

  function fallbackCopy(text) {
    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    tempInput.style.position = 'fixed';
    tempInput.style.opacity = '0';
    document.body.appendChild(tempInput);
    tempInput.select();
    try {
      document.execCommand('copy');
      showToast(`Copied: ${text}`);
    } catch (e) {
      showToast('Could not copy to clipboard');
    }
    document.body.removeChild(tempInput);
  }

  // --- 11. Theme Management ---
  function setTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
    localStorage.setItem(STORAGE_KEYS.THEME, themeName);

    themeOpts.forEach(opt => {
      if (opt.getAttribute('data-theme-val') === themeName) {
        opt.classList.add('active');
        themeLabel.textContent = opt.textContent.split(' ')[1] || themeName;
      } else {
        opt.classList.remove('active');
      }
    });
  }

  function initTheme() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'dark';
    setTheme(savedTheme);
  }

  // --- 12. Keyboard Event Listeners & Physical Key Feedback ---

  function triggerButtonVisualFeedback(dataKey) {
    const btn = document.querySelector(`.calc-btn[data-key="${dataKey}"]`) ||
                document.querySelector(`.calc-btn[data-val="${dataKey}"]`);
    if (btn) {
      btn.classList.add('active-press');
      setTimeout(() => btn.classList.remove('active-press'), 130);
    }
  }

  function handleKeyboardInput(e) {
    // If modal is open or active in another input, ignore
    if (shortcutsModal.open) return;

    // Shortcuts with Ctrl
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === 'c') {
        // Ctrl+C copy result
        copyCurrentResult();
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        // Ctrl+H toggle history
        e.preventDefault();
        historyDrawer.hidden = !historyDrawer.hidden;
        return;
      }
      return;
    }

    const key = e.key;

    // Digits 0-9
    if (key >= '0' && key <= '9') {
      triggerButtonVisualFeedback(key);
      handleNumberInput(key);
      return;
    }

    // Decimal point
    if (key === '.' || key === ',') {
      triggerButtonVisualFeedback('.');
      handleDecimalInput();
      return;
    }

    // Basic arithmetic operators
    if (key === '+') {
      triggerButtonVisualFeedback('+');
      handleOperatorInput('+');
      return;
    }
    if (key === '-') {
      triggerButtonVisualFeedback('-');
      handleOperatorInput('-');
      return;
    }
    if (key === '*' || key === 'x' || key === 'X') {
      triggerButtonVisualFeedback('*');
      handleOperatorInput('*');
      return;
    }
    if (key === '/') {
      e.preventDefault();
      triggerButtonVisualFeedback('/');
      handleOperatorInput('/');
      return;
    }

    // Equals / Calculate
    if (key === 'Enter' || key === '=') {
      e.preventDefault();
      triggerButtonVisualFeedback('Enter');
      handleCalculate();
      return;
    }

    // Backspace
    if (key === 'Backspace') {
      e.preventDefault();
      triggerButtonVisualFeedback('backspace');
      handleBackspace();
      return;
    }

    // Clear (Escape or 'c' / 'C')
    if (key === 'Escape' || key.toLowerCase() === 'c') {
      triggerButtonVisualFeedback('Escape');
      clearAll();
      return;
    }

    // Parentheses
    if (key === '(' || key === ')') {
      triggerButtonVisualFeedback('paren');
      handleParentheses();
      return;
    }

    // Percentage
    if (key === '%') {
      triggerButtonVisualFeedback('%');
      handlePercent();
      return;
    }

    // Power
    if (key === '^') {
      triggerButtonVisualFeedback('^');
      handleOperatorInput('^');
      return;
    }
  }

  // --- 13. Event Listeners Setup ---

  function setupEventListeners() {
    // Keypad Clicks
    keypad.addEventListener('click', (e) => {
      const btn = e.target.closest('.calc-btn');
      if (!btn) return;

      const action = btn.getAttribute('data-action');
      const val = btn.getAttribute('data-val');

      switch (action) {
        case 'num':
          handleNumberInput(val);
          break;
        case 'decimal':
          handleDecimalInput();
          break;
        case 'operator':
          handleOperatorInput(val);
          break;
        case 'calculate':
          handleCalculate();
          break;
        case 'clear':
          clearAll();
          break;
        case 'toggle-sign':
          handleToggleSign();
          break;
        case 'percent':
          handlePercent();
          break;
        case 'paren':
          handleParentheses();
          break;
        default:
          break;
      }
    });

    // Scientific Panel Clicks
    scientificPanel.addEventListener('click', (e) => {
      const btn = e.target.closest('.calc-btn');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const val = btn.getAttribute('data-value');
      handleScientific(action, val);
    });

    // Toggle Scientific panel
    toggleSciBtn.addEventListener('click', () => {
      playClickSound('default');
      scientificPanel.classList.toggle('open');
      const isOpen = scientificPanel.classList.contains('open');
      sciBtnText.textContent = isOpen ? 'Basic' : 'Science';
    });

    // Screen toolbar buttons
    copyBtn.addEventListener('click', copyCurrentResult);
    screenBackspaceBtn.addEventListener('click', handleBackspace);

    // Physical Keyboard Listener
    window.addEventListener('keydown', handleKeyboardInput);

    // Theme selector dropdown toggle
    themeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playClickSound('default');
      const isHidden = themeDropdown.hasAttribute('hidden');
      if (isHidden) {
        themeDropdown.removeAttribute('hidden');
        themeBtn.setAttribute('aria-expanded', 'true');
      } else {
        themeDropdown.setAttribute('hidden', '');
        themeBtn.setAttribute('aria-expanded', 'false');
      }
    });

    // Theme options
    themeOpts.forEach(opt => {
      opt.addEventListener('click', () => {
        playClickSound('default');
        const theme = opt.getAttribute('data-theme-val');
        setTheme(theme);
        themeDropdown.setAttribute('hidden', '');
        themeBtn.setAttribute('aria-expanded', 'false');
        showToast(`Theme changed to ${opt.textContent}`);
      });
    });

    // Close theme dropdown when clicking outside
    document.addEventListener('click', (e) => {
      if (!themeBtn.contains(e.target) && !themeDropdown.contains(e.target)) {
        themeDropdown.setAttribute('hidden', '');
        themeBtn.setAttribute('aria-expanded', 'false');
      }
    });

    // Sound FX Toggle
    soundToggleBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      localStorage.setItem(STORAGE_KEYS.SOUND, soundEnabled.toString());
      soundOnIcon.classList.toggle('hidden', !soundEnabled);
      soundOffIcon.classList.toggle('hidden', soundEnabled);
      if (soundEnabled) {
        initAudio();
        playClickSound('equals');
        showToast('Sound clicks enabled');
      } else {
        showToast('Sound muted');
      }
    });

    // Initial sound icon state
    soundOnIcon.classList.toggle('hidden', !soundEnabled);
    soundOffIcon.classList.toggle('hidden', soundEnabled);

    // History Drawer Toggle & Close
    historyToggleBtn.addEventListener('click', () => {
      playClickSound('default');
      historyDrawer.hidden = !historyDrawer.hidden;
    });

    closeHistoryBtn.addEventListener('click', () => {
      playClickSound('default');
      historyDrawer.hidden = true;
    });

    clearHistoryBtn.addEventListener('click', clearHistory);

    // Keyboard Shortcuts Dialog
    shortcutsBtn.addEventListener('click', () => {
      playClickSound('default');
      shortcutsModal.showModal();
    });

    closeModalBtn.addEventListener('click', () => {
      shortcutsModal.close();
    });

    gotItBtn.addEventListener('click', () => {
      shortcutsModal.close();
    });

    shortcutsModal.addEventListener('click', (e) => {
      if (e.target === shortcutsModal) {
        shortcutsModal.close();
      }
    });
  }

  // --- 14. Initialization ---
  function init() {
    initTheme();
    loadHistoryFromStorage();
    setupEventListeners();
    updateDisplay();
    console.log('%c ApexCalc Pro Initialized • Developed by (Kuldeep) ', 'background: #7c3aed; color: #fff; font-weight: bold; padding: 4px 8px; border-radius: 4px;');
  }

  // Start application once DOM is loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
