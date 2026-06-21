/**
 * ============================================================
 *  贪吃蛇小游戏 - 核心逻辑 (script.js)
 *  功能：渲染、操控、碰撞检测、分数记录
 * ============================================================
 */

// ========== 常量配置 ==========
const GRID_SIZE   = 20;      // 每格像素大小
const INIT_SPEED  = 150;     // 初始速度（毫秒/帧），越小越快
const SPEED_STEP = 3;       // 每吃一个食物加速多少 ms
const MIN_SPEED   = 50;      // 最快速度下限

// ========== DOM 元素 ==========
const canvas     = document.getElementById('gameCanvas');
const ctx        = canvas.getContext('2d');
const scoreEl    = document.getElementById('score');
const highScoreEl = document.getElementById('highScore');
const overlay    = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayMsg   = document.getElementById('overlayMsg');
const startBtn    = document.getElementById('startBtn');

// 移动端按钮
const btnUp    = document.getElementById('btnUp');
const btnDown  = document.getElementById('btnDown');
const btnLeft  = document.getElementById('btnLeft');
const btnRight = document.getElementById('btnRight');

// ========== 游戏状态变量 ==========
let snake       = [];        // 蛇身坐标数组 [{x, y}, ...]
let direction   = 'right';   // 当前方向
let nextDirection = 'right'; // 下一帧生效的方向（防止快速按键穿身）
let food        = { x: 0, y: 0 };
let score       = 0;
let highScore   = parseInt(localStorage.getItem('snakeHighScore')) || 0;
let speed       = INIT_SPEED;
let gameLoop    = null;      // setInterval ID
let isRunning   = false;
let isPaused    = false;

// Canvas 实际格数
const COLS = canvas.width  / GRID_SIZE;
const ROWS = canvas.height / GRID_SIZE;

// ========== 初始化 ==========
highScoreEl.textContent = highScore;

/**
 * 重置游戏状态，回到初始画面
 */
function resetGame() {
    snake = [
        { x: 5, y: 10 },
        { x: 4, y: 10 },
        { x: 3, y: 10 },
    ];
    direction    = 'right';
    nextDirection = 'right';
    score        = 0;
    speed        = INIT_SPEED;
    scoreEl.textContent = score;
    placeFood();
    draw();
}

/**
 * 在空白格子随机放置食物
 */
function placeFood() {
    const occupied = new Set(snake.map(s => `${s.x},${s.y}`));
    let x, y;
    do {
        x = Math.floor(Math.random() * COLS);
        y = Math.floor(Math.random() * ROWS);
    } while (occupied.has(`${x},${y}`));
    food = { x, y };
}

// ========== 绘制函数 ==========

/** 绘制单个格子 */
function drawCell(x, y, color, radius = 4) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x * GRID_SIZE + 1, y * GRID_SIZE + 1, GRID_SIZE - 2, GRID_SIZE - 2, radius);
    ctx.fill();
}

/** 绘制网格背景 */
function drawGrid() {
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // 绘制微弱网格线
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(x * GRID_SIZE, 0);
        ctx.lineTo(x * GRID_SIZE, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * GRID_SIZE);
        ctx.lineTo(canvas.width, y * GRID_SIZE);
        ctx.stroke();
    }
}

/** 绘制蛇 */
function drawSnake() {
    snake.forEach((seg, i) => {
        const ratio = 1 - i / snake.length;
        const g = Math.floor(200 + 55 * ratio);
        const color = `rgb(0, ${g}, ${Math.floor(80 + 80 * ratio)})`;
        const radius = i === 0 ? 6 : 3;
        drawCell(seg.x, seg.y, color, radius);
    });
    // 蛇头眼睛
    const head = snake[0];
    ctx.fillStyle = '#fff';
    const eyeOffset = direction === 'right' ? 2 : direction === 'left' ? -2 : 0;
    const eyeYOff   = direction === 'down'  ? 2 : direction === 'up'   ? -2 : 0;
    if (direction === 'right' || direction === 'left') {
        ctx.beginPath();
        ctx.arc(head.x * GRID_SIZE + 13 + eyeOffset, head.y * GRID_SIZE + 6, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(head.x * GRID_SIZE + 13 + eyeOffset, head.y * GRID_SIZE + 14, 2, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.beginPath();
        ctx.arc(head.x * GRID_SIZE + 6, head.y * GRID_SIZE + 13 + eyeYOff, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(head.x * GRID_SIZE + 14, head.y * GRID_SIZE + 13 + eyeYOff, 2, 0, Math.PI * 2);
        ctx.fill();
    }
}

/** 绘制食物（带脉冲动画） */
function drawFood() {
    const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 200);
    ctx.fillStyle = `rgba(255, 60, 80, ${pulse})`;
    ctx.beginPath();
    ctx.arc(
        food.x * GRID_SIZE + GRID_SIZE / 2,
        food.y * GRID_SIZE + GRID_SIZE / 2,
        GRID_SIZE / 2 - 2,
        0,
        Math.PI * 2
    );
    ctx.fill();
    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(food.x * GRID_SIZE + 7, food.y * GRID_SIZE + 7, 3, 0, Math.PI * 2);
    ctx.fill();
}

/** 主绘制 */
function draw() {
    drawGrid();
    drawFood();
    drawSnake();
}

// ========== 游戏逻辑 ==========

/** 每帧执行 */
function tick() {
    direction = nextDirection;
    const head = { ...snake[0] };

    switch (direction) {
        case 'up':    head.y--; break;
        case 'down':  head.y++; break;
        case 'left':  head.x--; break;
        case 'right': head.x++; break;
    }

    // 撞墙检测
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
        return gameOver();
    }

    // 撞自身检测
    if (snake.some(seg => seg.x === head.x && seg.y === head.y)) {
        return gameOver();
    }

    snake.unshift(head);

    // 吃到食物
    if (head.x === food.x && head.y === food.y) {
        score += 10;
        scoreEl.textContent = score;
        if (score > highScore) {
            highScore = score;
            highScoreEl.textContent = highScore;
            localStorage.setItem('snakeHighScore', highScore);
        }
        speed = Math.max(MIN_SPEED, speed - SPEED_STEP);
        clearInterval(gameLoop);
        gameLoop = setInterval(tick, speed);
        placeFood();
    } else {
        snake.pop();
    }

    draw();
}

/** 游戏结束 */
function gameOver() {
    clearInterval(gameLoop);
    isRunning = false;
    overlayTitle.textContent = '游戏结束！';
    overlayMsg.textContent   = `你的得分：${score}  最高分：${highScore}`;
    startBtn.textContent     = '再来一局';
    overlay.classList.remove('hidden');
}

/** 开始 /  restart */
function startGame() {
    overlay.classList.add('hidden');
    resetGame();
    isRunning = true;
    isPaused  = false;
    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(tick, speed);
}

/** 暂停 / 继续 */
function togglePause() {
    if (!isRunning) return;
    isPaused = !isPaused;
    if (isPaused) {
        clearInterval(gameLoop);
        // 绘制"暂停"文字
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⏸ 已暂停', canvas.width / 2, canvas.height / 2);
    } else {
        gameLoop = setInterval(tick, speed);
    }
}

// ========== 键盘控制 ==========
document.addEventListener('keydown', (e) => {
    // 回车：开始 / 重启
    if (e.key === 'Enter' && !isRunning) {
        startGame();
        return;
    }
    // P：暂停
    if ((e.key === 'p' || e.key === 'P') && isRunning) {
        togglePause();
        return;
    }
    if (!isRunning || isPaused) return;

    switch (e.key) {
        case 'ArrowUp':    case 'w': case 'W': if (direction !== 'down')  nextDirection = 'up';    break;
        case 'ArrowDown':  case 's': case 'S': if (direction !== 'up')    nextDirection = 'down';  break;
        case 'ArrowLeft':  case 'a': case 'A': if (direction !== 'right') nextDirection = 'left';  break;
        case 'ArrowRight': case 'd': case 'D': if (direction !== 'left')  nextDirection = 'right'; break;
    }
});

// ========== 按钮控制 ==========
startBtn.addEventListener('click', startGame);

btnUp.addEventListener('click',    () => { if (direction !== 'down')  nextDirection = 'up'; });
btnDown.addEventListener('click',   () => { if (direction !== 'up')    nextDirection = 'down'; });
btnLeft.addEventListener('click',   () => { if (direction !== 'right') nextDirection = 'left'; });
btnRight.addEventListener('click',  () => { if (direction !== 'left')  nextDirection = 'right'; });

// 阻止移动端按钮的默认触摸行为
[btnUp, btnDown, btnLeft, btnRight].forEach(btn => {
    btn.addEventListener('touchstart', e => e.preventDefault());
});

// ========== 初始绘制 ==========
resetGame();
draw();
