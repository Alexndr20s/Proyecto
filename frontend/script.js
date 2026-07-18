// ==================== CALCULADORA ====================
let calcCurrentInput = '';
let calcFullExpression = '';
let calcJustEvaluated = false;

const calcExpressionEl = document.getElementById('calcExpression');
const calcResultEl = document.getElementById('calcResult');
const historyListEl = document.getElementById('historyList');

// Historial: usar localStorage como respaldo, sincronizar con backend
let historyData = [];
try {
    const stored = localStorage.getItem('calcHistory');
    if (stored) historyData = JSON.parse(stored);
} catch (e) {
    historyData = [];
}

// Sincronizar historial con el backend
async function syncHistoryToBackend() {
    try {
        await fetch('/api/history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ history: historyData })
        });
    } catch (e) {
        // backend no disponible, se queda en localStorage
    }
}

function saveHistory() {
    localStorage.setItem('calcHistory', JSON.stringify(historyData));
    syncHistoryToBackend();
}

function renderHistory() {
    if (historyData.length === 0) {
        historyListEl.innerHTML = '<li class="history-empty">Sin operaciones aún</li>';
        return;
    }
    historyListEl.innerHTML = historyData.slice().reverse().map((item, i) => {
        const originalIndex = historyData.length - 1 - i;
        return `
            <li class="history-item" onclick="loadHistoryItem(${originalIndex})" title="Clic para cargar">
                <span class="expr">${escapeHTML(item.expression)}</span>
                <span class="res">= ${escapeHTML(String(item.result))}</span>
            </li>`;
    }).join('');
}

function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function addToHistory(expression, result) {
    if (historyData.length > 0 &&
        historyData[historyData.length - 1].expression === expression &&
        historyData[historyData.length - 1].result === result) {
        return;
    }
    historyData.push({ expression, result, timestamp: Date.now() });
    if (historyData.length > 50) historyData.shift();
    saveHistory();
    renderHistory();
}

function loadHistoryItem(index) {
    const item = historyData[index];
    if (item) {
        calcFullExpression = item.expression;
        calcCurrentInput = '';
        calcJustEvaluated = true;
        updateDisplay();
        calcResultEl.textContent = formatNumber(item.result);
        calcResultEl.classList.remove('error');
    }
}

function clearHistory() {
    historyData = [];
    saveHistory();
    renderHistory();
    fetch('/api/history', { method: 'DELETE' }).catch(() => {});
}

function updateDisplay() {
    calcExpressionEl.textContent = calcFullExpression || '';
    if (!calcJustEvaluated) {
        calcResultEl.textContent = calcCurrentInput || '0';
        calcResultEl.classList.remove('error');
    }
}

function formatNumber(num) {
    if (num === undefined || num === null || isNaN(num)) return 'Error';
    if (!isFinite(num)) return num > 0 ? '∞' : '−∞';
    if (Number.isInteger(num) && Math.abs(num) < 1e15) return num.toString();
    const str = parseFloat(num.toPrecision(12)).toString();
    if (str.length > 15) return num.toExponential(8);
    return str;
}

function calcInput(value) {
    if (calcJustEvaluated) {
        if (['+', '-', '*', '/', '%'].includes(value)) {
            const prevResult = calcResultEl.textContent;
            if (prevResult === 'Error' || prevResult === '∞' || prevResult === '−∞' || prevResult === 'NaN') {
                calcFullExpression = '0';
                calcCurrentInput = '0';
            } else {
                calcFullExpression = prevResult;
                calcCurrentInput = prevResult;
            }
            calcJustEvaluated = false;
            calcFullExpression += value;
            calcCurrentInput = '';
            updateDisplay();
            return;
        } else {
            calcFullExpression = '';
            calcCurrentInput = '';
            calcJustEvaluated = false;
        }
    }

    if (value === '±') {
        if (calcCurrentInput && calcCurrentInput !== '0') {
            calcCurrentInput = calcCurrentInput.startsWith('-') ? calcCurrentInput.substring(1) : '-' + calcCurrentInput;
        } else if (!calcCurrentInput && calcFullExpression) {
            calcCurrentInput = '-';
        }
        updateDisplay();
        return;
    }

    if (value === '√') {
        if (calcCurrentInput) {
            const num = parseFloat(calcCurrentInput);
            if (num >= 0) {
                const sqrtResult = Math.sqrt(num);
                calcFullExpression += `√(${calcCurrentInput})`;
                calcCurrentInput = formatNumber(sqrtResult);
                calcJustEvaluated = true;
                addToHistory(calcFullExpression, parseFloat(calcCurrentInput));
            } else {
                calcResultEl.textContent = 'Error';
                calcResultEl.classList.add('error');
                calcCurrentInput = '';
            }
        }
        updateDisplay();
        return;
    }

    if (value === '²') {
        if (calcCurrentInput) {
            const num = parseFloat(calcCurrentInput);
            const sqResult = num * num;
            calcFullExpression += `(${calcCurrentInput})²`;
            calcCurrentInput = formatNumber(sqResult);
            calcJustEvaluated = true;
            addToHistory(calcFullExpression, parseFloat(calcCurrentInput));
        }
        updateDisplay();
        return;
    }

    if (value === '%') {
        if (calcCurrentInput) {
            const num = parseFloat(calcCurrentInput) / 100;
            calcCurrentInput = formatNumber(num);
            calcFullExpression += `${calcCurrentInput}%`;
        }
        updateDisplay();
        return;
    }

    if (['+', '-', '*', '/'].includes(value)) {
        if (calcCurrentInput) {
            calcFullExpression += calcCurrentInput;
            calcCurrentInput = '';
        } else if (calcFullExpression && ['+', '-', '*', '/'].includes(calcFullExpression.slice(-1))) {
            calcFullExpression = calcFullExpression.slice(0, -1);
        }
        calcFullExpression += value;
        calcJustEvaluated = false;
        updateDisplay();
        return;
    }

    if (value === '.') {
        if (!calcCurrentInput) calcCurrentInput = '0';
        if (!calcCurrentInput.includes('.')) calcCurrentInput += '.';
        updateDisplay();
        return;
    }

    if (value === '(' || value === ')') {
        if (calcCurrentInput) {
            calcFullExpression += calcCurrentInput;
            calcCurrentInput = '';
        }
        calcFullExpression += value;
        calcJustEvaluated = false;
        updateDisplay();
        return;
    }

    // Números
    if (calcCurrentInput === '0' && value !== '.') {
        calcCurrentInput = value;
    } else {
        calcCurrentInput += value;
    }
    calcJustEvaluated = false;
    updateDisplay();
}

function calcCalculate() {
    let fullExpr = calcFullExpression + (calcCurrentInput || '');
    if (!fullExpr || fullExpr.trim() === '') {
        calcResultEl.textContent = '0';
        return;
    }
    fullExpr = fullExpr.trim();
    try {
        const result = safeEval(fullExpr);
        if (result === null || result === undefined || isNaN(result)) throw new Error('Invalid');
        const formattedResult = formatNumber(result);
        calcResultEl.textContent = formattedResult;
        calcResultEl.classList.remove('error');
        calcFullExpression = fullExpr;
        calcCurrentInput = '';
        calcJustEvaluated = true;
        addToHistory(fullExpr, result);
        renderHistory();
    } catch (e) {
        calcResultEl.textContent = 'Error';
        calcResultEl.classList.add('error');
        calcCurrentInput = '';
        calcJustEvaluated = true;
    }
    updateDisplay();
}

function safeEval(expr) {
    const sanitized = expr.replace(/[^0-9+\-*/().%\s]/g, '');
    const func = new Function('return (' + sanitized + ')');
    return func();
}

function calcClearAll() {
    calcCurrentInput = '';
    calcFullExpression = '';
    calcJustEvaluated = false;
    updateDisplay();
    calcResultEl.textContent = '0';
    calcResultEl.classList.remove('error');
}

function calcBackspace() {
    if (calcCurrentInput) {
        calcCurrentInput = calcCurrentInput.slice(0, -1);
    } else if (calcFullExpression) {
        calcFullExpression = calcFullExpression.trimEnd();
        if (['+', '-', '*', '/'].includes(calcFullExpression.slice(-1))) {
            calcFullExpression = calcFullExpression.slice(0, -1);
        } else if (calcFullExpression.slice(-1) === '(' || calcFullExpression.slice(-1) === ')') {
            calcFullExpression = calcFullExpression.slice(0, -1);
        }
    }
    calcJustEvaluated = false;
    updateDisplay();
    if (!calcCurrentInput && !calcFullExpression) calcResultEl.textContent = '0';
}

// Teclado
document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'color') return;
    const key = e.key;
    if (key >= '0' && key <= '9') calcInput(key);
    else if (key === '+') calcInput('+');
    else if (key === '-') calcInput('-');
    else if (key === '*') calcInput('*');
    else if (key === '/') { e.preventDefault(); calcInput('/'); }
    else if (key === '.') calcInput('.');
    else if (key === '(') calcInput('(');
    else if (key === ')') calcInput(')');
    else if (key === '%') calcInput('%');
    else if (key === 'Enter' || key === '=') { e.preventDefault(); calcCalculate(); }
    else if (key === 'Escape') calcClearAll();
    else if (key === 'Backspace') { e.preventDefault(); calcBackspace(); }
});

// Cargar historial del backend al iniciar
async function loadHistoryFromBackend() {
    try {
        const response = await fetch('/api/history');
        if (response.ok) {
            const data = await response.json();
            if (data.history && Array.isArray(data.history) && data.history.length > 0) {
                historyData = data.history;
                saveHistory(); // sincroniza localStorage
                renderHistory();
            }
        }
    } catch (e) {}
}
loadHistoryFromBackend();
renderHistory();
updateDisplay();

// ==================== PIZARRA VIRTUAL ====================
const canvas = document.getElementById('whiteboardCanvas');
const ctx = canvas.getContext('2d');
const canvasContainer = document.getElementById('canvasContainer');
const colorPicker = document.getElementById('colorPicker');
const brushSizeInput = document.getElementById('brushSize');
const sizeLabel = document.getElementById('sizeLabel');

let currentTool = 'pencil';
let isDrawing = false;
let startX = 0, startY = 0, lastX = 0, lastY = 0;
let snapshot = null;
let brushColor = colorPicker.value;
let brushSize = parseInt(brushSizeInput.value);

function resizeCanvas() {
    const rect = canvasContainer.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = rect.width, height = rect.height;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.drawImage(canvas, 0, 0);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    ctx.drawImage(tempCanvas, 0, 0, tempCanvas.width, tempCanvas.height, 0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

ctx.lineCap = 'round';
ctx.lineJoin = 'round';
ctx.strokeStyle = brushColor;
ctx.lineWidth = brushSize;
ctx.fillStyle = brushColor;

function setTool(tool) {
    currentTool = tool;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active', 'eraser-active'));
    const toolBtn = document.getElementById('tool' + tool.charAt(0).toUpperCase() + tool.slice(1));
    if (toolBtn) {
        if (tool === 'eraser') toolBtn.classList.add('eraser-active');
        else toolBtn.classList.add('active');
    }
    canvas.style.cursor = (tool === 'eraser') ? 'cell' : (['line','rect','circle','triangle'].includes(tool) ? 'crosshair' : 'crosshair');
}

colorPicker.addEventListener('input', (e) => {
    brushColor = e.target.value;
    if (currentTool !== 'eraser') {
        ctx.strokeStyle = brushColor;
        ctx.fillStyle = brushColor;
    }
});
brushSizeInput.addEventListener('input', (e) => {
    brushSize = parseInt(e.target.value);
    sizeLabel.textContent = brushSize + 'px';
    ctx.lineWidth = brushSize;
});

function clearBoard() {
    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.fillStyle = brushColor;
}
clearBoard();

function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}
function saveSnapshot() {
    const dpr = window.devicePixelRatio || 1;
    snapshot = ctx.getImageData(0, 0, canvas.width / dpr, canvas.height / dpr);
}
function restoreSnapshot() {
    if (snapshot) {
        const dpr = window.devicePixelRatio || 1;
        ctx.putImageData(snapshot, 0, 0);
    }
}

canvas.addEventListener('mousedown', (e) => {
    const pos = getPos(e);
    startX = pos.x; startY = pos.y; lastX = pos.x; lastY = pos.y;
    isDrawing = true;
    if (['line','rect','circle','triangle'].includes(currentTool)) saveSnapshot();
    if (currentTool === 'pencil') {
        ctx.strokeStyle = brushColor; ctx.lineWidth = brushSize;
        ctx.globalCompositeOperation = 'source-over';
        ctx.beginPath(); ctx.moveTo(pos.x, pos.y);
    } else if (currentTool === 'eraser') {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = brushSize * 2;
        ctx.globalCompositeOperation = 'source-over';
        ctx.beginPath(); ctx.moveTo(pos.x, pos.y);
    }
});
canvas.addEventListener('mousemove', (e) => {
    if (!isDrawing) return;
    const pos = getPos(e);
    if (currentTool === 'pencil' || currentTool === 'eraser') {
        ctx.lineTo(pos.x, pos.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pos.x, pos.y);
        lastX = pos.x; lastY = pos.y;
    } else if (['line','rect','circle','triangle'].includes(currentTool)) {
        restoreSnapshot();
        drawShapePreview(pos);
    }
});
canvas.addEventListener('mouseup', (e) => {
    if (!isDrawing) return;
    const pos = getPos(e);
    if (['line','rect','circle','triangle'].includes(currentTool)) {
        restoreSnapshot();
        drawShapeFinal(pos);
    }
    isDrawing = false; snapshot = null; ctx.beginPath();
});
canvas.addEventListener('mouseleave', () => {
    if (isDrawing) {
        if (['line','rect','circle','triangle'].includes(currentTool) && snapshot) {
            restoreSnapshot();
            drawShapeFinal({ x: lastX, y: lastY });
        }
        isDrawing = false; snapshot = null; ctx.beginPath();
    }
});

function drawShapePreview(pos) {
    ctx.strokeStyle = brushColor;
    ctx.fillStyle = brushColor + '30';
    ctx.lineWidth = brushSize;
    ctx.globalCompositeOperation = 'source-over';
    ctx.setLineDash([6, 4]);
    drawShape(startX, startY, pos.x, pos.y, currentTool, false);
    ctx.setLineDash([]);
}
function drawShapeFinal(pos) {
    ctx.strokeStyle = brushColor;
    ctx.fillStyle = brushColor + '30';
    ctx.lineWidth = brushSize;
    ctx.globalCompositeOperation = 'source-over';
    ctx.setLineDash([]);
    drawShape(startX, startY, pos.x, pos.y, currentTool, true);
}
function drawShape(x1, y1, x2, y2, tool, fillLight) {
    ctx.beginPath();
    switch (tool) {
        case 'line':
            ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); break;
        case 'rect':
            const rx = Math.min(x1, x2), ry = Math.min(y1, y2), rw = Math.abs(x2 - x1), rh = Math.abs(y2 - y1);
            ctx.rect(rx, ry, rw, rh);
            if (fillLight) { ctx.fillStyle = brushColor + '25'; ctx.fill(); ctx.fillStyle = brushColor; }
            ctx.stroke(); break;
        case 'circle':
            const radius = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
            ctx.arc(x1, y1, radius, 0, Math.PI * 2);
            if (fillLight) { ctx.fillStyle = brushColor + '25'; ctx.fill(); ctx.fillStyle = brushColor; }
            ctx.stroke(); break;
        case 'triangle':
            const cx = (x1 + x2) / 2, height = y2 - y1;
            ctx.moveTo(cx, y1); ctx.lineTo(x2, y2); ctx.lineTo(x1 - (x2 - x1), y2); ctx.closePath();
            if (fillLight) { ctx.fillStyle = brushColor + '25'; ctx.fill(); ctx.fillStyle = brushColor; }
            ctx.stroke(); break;
    }
}

// Touch events
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    canvas.dispatchEvent(new MouseEvent('mousedown', { clientX: touch.clientX, clientY: touch.clientY }));
});
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: touch.clientX, clientY: touch.clientY }));
});
canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    canvas.dispatchEvent(new MouseEvent('mouseup', {}));
});

setTool('pencil');
sizeLabel.textContent = brushSize + 'px';