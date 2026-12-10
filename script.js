"use strict";

/* ==========================================================
   Smart Calculator - script.js
   1. Page elements    2. State variables   3. Helper functions
   4. Calculator logic 5. History           6. Theme
   7. Event listeners (buttons + keyboard)
   ========================================================== */

/* ---------- 1. Page elements ---------- */
const displayElement = document.getElementById("display");
const expressionElement = document.getElementById("expression");
const buttonsContainer = document.querySelector(".buttons");
const historyListElement = document.getElementById("history-list");
const historyEmptyElement = document.getElementById("history-empty");
const clearHistoryButton = document.getElementById("clear-history");
const themeToggleButton = document.getElementById("theme-toggle");

/* ---------- 2. State variables ---------- */
const MAX_DIGITS = 15;            // maximum digits the user can type
const MAX_DISPLAY_LENGTH = 16;    // maximum characters shown for a result
const MAX_HISTORY_ITEMS = 50;
const THEME_STORAGE_KEY = "smart-calculator-theme";

let currentInput = "0";               // number shown on the main display
let previousValue = null;             // first number of the operation
let pendingOperator = null;           // + - × ÷ waiting to be calculated
let waitingForSecondOperand = false;  // true right after an operator is pressed
let justCalculated = false;           // true right after "=" is pressed
let hasError = false;                 // true while an error message is shown
let expressionText = "";              // small text above the main display
let historyItems = [];                // list of { expression, result }

/* ---------- 3. Helper functions ---------- */

// Turns a number into clean text (fixes 0.1 + 0.2 = 0.30000000000000004).
function formatNumber(value) {
  let text = String(parseFloat(value.toPrecision(15)));

  if (text.length > MAX_DISPLAY_LENGTH) {
    const absolute = Math.abs(value);
    if (absolute >= 1e15 || (absolute !== 0 && absolute < 1e-6)) {
      text = value.toExponential(8).replace(/\.?0+e/, "e");
    } else {
      text = String(parseFloat(value.toPrecision(12)));
    }
  }
  return text;
}

function countDigits(text) {
  return text.replace(/[^0-9]/g, "").length;
}

// Updates everything the user sees on the display.
function updateDisplay() {
  displayElement.textContent = currentInput;
  expressionElement.textContent = expressionText;

  displayElement.classList.toggle("error", hasError);
  displayElement.classList.toggle("medium", !hasError && currentInput.length > 9 && currentInput.length <= 13);
  displayElement.classList.toggle("small", !hasError && currentInput.length > 13);
}

/* ---------- 4. Calculator logic ---------- */

// Performs one calculation. Throws an Error for invalid operations.
function calculate(firstNumber, secondNumber, operator) {
  let result;

  switch (operator) {
    case "+":
      result = firstNumber + secondNumber;
      break;
    case "-":
      result = firstNumber - secondNumber;
      break;
    case "×":
      result = firstNumber * secondNumber;
      break;
    case "÷":
      if (secondNumber === 0) {
        throw new Error("Cannot divide by zero");
      }
      result = firstNumber / secondNumber;
      break;
    default:
      throw new Error("Invalid calculation");
  }

  if (!Number.isFinite(result)) {
    throw new Error("Invalid calculation");
  }
  return result;
}

// Runs calculate() safely. Returns the result, or null after showing an error.
function tryCalculate(firstNumber, secondNumber, operator) {
  try {
    return calculate(firstNumber, secondNumber, operator);
  } catch (error) {
    const attempted = formatNumber(firstNumber) + " " + operator + " " + formatNumber(secondNumber) + " =";
    showError(error.message, attempted);
    return null;
  }
}

function showError(message, attemptedExpression) {
  hasError = true;
  currentInput = message;
  expressionText = attemptedExpression || "";
  previousValue = null;
  pendingOperator = null;
  waitingForSecondOperand = false;
  justCalculated = false;
  updateDisplay();
}

function appendDigit(digit) {
  if (hasError) {
    clearAll();
  }

  if (justCalculated || waitingForSecondOperand) {
    if (justCalculated) {
      expressionText = "";
    }
    currentInput = digit;
    justCalculated = false;
    waitingForSecondOperand = false;
  } else if (currentInput === "0") {
    currentInput = digit;
  } else if (currentInput === "-0") {
    currentInput = "-" + digit;
  } else if (countDigits(currentInput) < MAX_DIGITS) {
    currentInput += digit;
  }
  updateDisplay();
}

function appendDecimalPoint() {
  if (hasError) {
    clearAll();
  }

  if (justCalculated || waitingForSecondOperand) {
    if (justCalculated) {
      expressionText = "";
    }
    currentInput = "0.";
    justCalculated = false;
    waitingForSecondOperand = false;
  } else if (!currentInput.includes(".") && countDigits(currentInput) < MAX_DIGITS) {
    currentInput += ".";
  }
  updateDisplay();
}

function chooseOperator(operator) {
  if (hasError) {
    return;
  }

  if (pendingOperator !== null && !waitingForSecondOperand) {
    // Chained calculation, e.g. 2 + 3 × ... calculates 2 + 3 first.
    const result = tryCalculate(previousValue, parseFloat(currentInput), pendingOperator);
    if (result === null) {
      return;
    }
    previousValue = result;
    currentInput = formatNumber(result);
  } else if (pendingOperator === null) {
    previousValue = parseFloat(currentInput);
  }
  // If an operator was already waiting, the new one simply replaces it.

  pendingOperator = operator;
  waitingForSecondOperand = true;
  justCalculated = false;
  expressionText = formatNumber(previousValue) + " " + operator;
  updateDisplay();
}

function handleEquals() {
  if (hasError || pendingOperator === null) {
    return;
  }

  const secondValue = parseFloat(currentInput);
  const result = tryCalculate(previousValue, secondValue, pendingOperator);
  if (result === null) {
    return;
  }

  const fullExpression = formatNumber(previousValue) + " " + pendingOperator + " " + formatNumber(secondValue);
  const resultText = formatNumber(result);

  addToHistory(fullExpression, resultText);

  expressionText = fullExpression + " =";
  currentInput = resultText;
  previousValue = null;
  pendingOperator = null;
  waitingForSecondOperand = false;
  justCalculated = true;
  updateDisplay();
}

function applyPercentage() {
  if (hasError) {
    return;
  }

  const value = parseFloat(currentInput);
  let result;

  if ((pendingOperator === "+" || pendingOperator === "-") && previousValue !== null) {
    // 200 + 10%  means 200 + (10% of 200)
    result = (previousValue * value) / 100;
  } else {
    result = value / 100;
  }

  currentInput = formatNumber(result);
  waitingForSecondOperand = false;
  updateDisplay();
}

function toggleSign() {
  if (hasError || currentInput === "0") {
    return;
  }

  if (currentInput.startsWith("-")) {
    currentInput = currentInput.slice(1);
  } else {
    currentInput = "-" + currentInput;
  }
  updateDisplay();
}

function deleteLastDigit() {
  if (hasError) {
    clearAll();
    return;
  }
  if (justCalculated || waitingForSecondOperand) {
    return;
  }

  currentInput = currentInput.slice(0, -1);
  if (currentInput === "" || currentInput === "-") {
    currentInput = "0";
  }
  updateDisplay();
}

function clearAll() {
  currentInput = "0";
  previousValue = null;
  pendingOperator = null;
  waitingForSecondOperand = false;
  justCalculated = false;
  hasError = false;
  expressionText = "";
  updateDisplay();
}

/* ---------- 5. History ---------- */
function addToHistory(expression, result) {
  historyItems.unshift({ expression: expression, result: result });
  if (historyItems.length > MAX_HISTORY_ITEMS) {
    historyItems.pop();
  }
  renderHistory();
}

function renderHistory() {
  historyListElement.innerHTML = "";
  historyEmptyElement.hidden = historyItems.length > 0;

  historyItems.forEach(function (item) {
    const listItem = document.createElement("li");
    const itemButton = document.createElement("button");
    const expressionSpan = document.createElement("span");
    const resultSpan = document.createElement("span");

    itemButton.type = "button";
    itemButton.className = "history-item";
    itemButton.title = "Click to reuse this result";
    expressionSpan.className = "history-expression";
    expressionSpan.textContent = item.expression + " =";
    resultSpan.className = "history-result";
    resultSpan.textContent = item.result;

    itemButton.appendChild(expressionSpan);
    itemButton.appendChild(resultSpan);
    itemButton.addEventListener("click", function () {
      useHistoryResult(item.result);
    });

    listItem.appendChild(itemButton);
    historyListElement.appendChild(listItem);
  });
}

// Clicking a history entry loads its result back into the calculator.
function useHistoryResult(resultText) {
  if (hasError) {
    clearAll();
  }

  currentInput = resultText;
  if (pendingOperator !== null) {
    waitingForSecondOperand = false;
  } else {
    justCalculated = true;
    expressionText = "";
  }
  updateDisplay();
}

function clearHistory() {
  historyItems = [];
  renderHistory();
}

/* ---------- 6. Theme (dark / light) ---------- */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  if (theme === "dark") {
    themeToggleButton.textContent = "☀️";
    themeToggleButton.setAttribute("aria-label", "Switch to light theme");
  } else {
    themeToggleButton.textContent = "🌙";
    themeToggleButton.setAttribute("aria-label", "Switch to dark theme");
  }
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute("data-theme");
  const newTheme = currentTheme === "dark" ? "light" : "dark";
  applyTheme(newTheme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, newTheme);
  } catch (error) {
    // Saving the theme is optional, so ignore storage problems.
  }
}

function loadSavedTheme() {
  let savedTheme = "dark";
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "dark";
  } catch (error) {
    savedTheme = "dark";
  }
  applyTheme(savedTheme === "light" ? "light" : "dark");
}

/* ---------- 7. Event listeners ---------- */

// One function that handles every calculator action (buttons AND keyboard).
function handleAction(action, value) {
  switch (action) {
    case "digit":       appendDigit(value); break;
    case "decimal":     appendDecimalPoint(); break;
    case "operator":    chooseOperator(value); break;
    case "equals":      handleEquals(); break;
    case "percent":     applyPercentage(); break;
    case "toggle-sign": toggleSign(); break;
    case "delete":      deleteLastDigit(); break;
    case "clear":       clearAll(); break;
  }
}

// Button clicks (event delegation: one listener for all buttons).
buttonsContainer.addEventListener("click", function (event) {
  const button = event.target.closest(".btn");
  if (button) {
    handleAction(button.dataset.action, button.dataset.value);
  }
});

// Briefly highlights the on-screen button when a keyboard key is used.
function flashButton(action, value) {
  let selector = '.btn[data-action="' + action + '"]';
  if (value !== undefined) {
    selector += '[data-value="' + value + '"]';
  }
  const button = document.querySelector(selector);
  if (button) {
    button.classList.add("pressed");
    setTimeout(function () {
      button.classList.remove("pressed");
    }, 120);
  }
}

// Keyboard support.
document.addEventListener("keydown", function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  const key = event.key;
  let action = null;
  let value;

  if (/^[0-9]$/.test(key)) {
    action = "digit";
    value = key;
  } else if (key === "." || key === ",") {
    action = "decimal";
  } else if (key === "+" || key === "-") {
    action = "operator";
    value = key;
  } else if (key === "*" || key === "x" || key === "X") {
    action = "operator";
    value = "×";
  } else if (key === "/") {
    action = "operator";
    value = "÷";
  } else if (key === "%") {
    action = "percent";
  } else if (key === "Enter" || key === "=") {
    action = "equals";
  } else if (key === "Backspace") {
    action = "delete";
  } else if (key === "Escape" || key === "Delete") {
    action = "clear";
  }

  if (action !== null) {
    event.preventDefault(); // stops "/" quick-find and Enter re-clicking a focused button
    handleAction(action, value);
    flashButton(action, value);
  }
});

clearHistoryButton.addEventListener("click", clearHistory);
themeToggleButton.addEventListener("click", toggleTheme);

/* ---------- Start the app ---------- */
loadSavedTheme();
updateDisplay();
renderHistory();