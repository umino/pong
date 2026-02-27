const canvas = document.getElementById('pong');
const context = canvas.getContext('2d');

// Game constants
const PADDLE_WIDTH = 10;
const PADDLE_HEIGHT = 80;
const BALL_SIZE = 10;
const PADDLE_SPEED = 8;
const INITIAL_BALL_SPEED = 4;
const SPEED_INCREMENT = 0.2;
const WIN_SCORE = 5;
const ROUND_DELAY_FRAMES = 60; // Approx 1 second

// Game state
let score = 0;
let comScore = 0;
let highScore = localStorage.getItem('pongHighScore') || 0;
let gameMode = 'wall'; // 'wall' or 'com'
let gameRunning = false;
let gamePaused = false;
let gameOver = false;

// AI Parameters
const COM_SPEED = 6;
const COM_REACTION_DELAY = 10; // Frames of delay
const COM_DECISION_CYCLE = 15; // Decisions every N frames
const COM_FOV = 0.6; // Reacts when ball is at 60% of width
let frameCount = 0;
let comTargetY = canvas.height / 2;
let reactionQueue = [];
let roundDelayTimer = 0;
let lastScorer = null; // 'player' or 'com'

// Entities
const paddle = {
    x: 20,
    y: canvas.height / 2 - PADDLE_HEIGHT / 2,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
};

const comPaddle = {
    x: canvas.width - 20 - PADDLE_WIDTH,
    y: canvas.height / 2 - PADDLE_HEIGHT / 2,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
};

const ball = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    radius: BALL_SIZE / 2,
    speed: INITIAL_BALL_SPEED,
    dx: INITIAL_BALL_SPEED,
    dy: INITIAL_BALL_SPEED
};

// UI Elements
const scoreVal = document.getElementById('score-val');
const comScoreVal = document.getElementById('com-score-val');
const comScoreContainer = document.getElementById('com-score-container');
const playerLabel = document.getElementById('player-label');
const highScoreVal = document.getElementById('high-score-val');
const startModal = document.getElementById('start-modal');
const pauseModal = document.getElementById('pause-modal');
const gameOverModal = document.getElementById('game-over-modal');
const finalScoreElement = document.getElementById('final-score');
const exitBtn = document.getElementById('exit-btn');
const modeWallBtn = document.getElementById('mode-wall-btn');
const modeComBtn = document.getElementById('mode-com-btn');
const highScoreContainer = document.getElementById('high-score-container');

highScoreVal.innerText = highScore.toString().padStart(2, '0');

modeWallBtn.addEventListener('click', () => setMode('wall'));
modeComBtn.addEventListener('click', () => setMode('com'));

function setMode(mode) {
    gameMode = mode;
    if (mode === 'wall') {
        modeWallBtn.classList.add('!bg-pong-ball', '!text-pong-bg');
        modeComBtn.classList.remove('!bg-pong-ball', '!text-pong-bg');
        comScoreContainer.classList.add('hidden');
        highScoreContainer.classList.remove('hidden');
        playerLabel.innerText = "PLAYER";
    } else {
        modeComBtn.classList.add('!bg-pong-ball', '!text-pong-bg');
        modeWallBtn.classList.remove('!bg-pong-ball', '!text-pong-bg');
        comScoreContainer.classList.remove('hidden');
        highScoreContainer.classList.add('hidden');
        playerLabel.innerText = "YOU";
    }
}

// Input handling
const keys = {};

window.addEventListener('keydown', e => {
    // Prevent scrolling for control keys
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code)) {
        e.preventDefault();
    }

    keys[e.code] = true;

    // Controls
    if (e.code === 'Space') {
        if (!gameRunning && !gameOver) {
            startGame();
        } else if (gameRunning && !gameOver) {
            togglePause();
        }
    }

    if (e.code === 'Enter') {
        if (gameOver || gamePaused) {
            resetGame();
        }
    }

    if (e.code === 'Escape') {
        exitGame();
    }
});

window.addEventListener('keyup', e => {
    keys[e.code] = false;
});

exitBtn.addEventListener('click', exitGame);

function startGame() {
    gameRunning = true;
    startModal.classList.remove('active');
    animate();
}

function togglePause() {
    gamePaused = !gamePaused;
    if (gamePaused) {
        pauseModal.classList.add('active');
    } else {
        pauseModal.classList.remove('active');
        animate();
    }
}

function resetGame() {
    score = 0;
    comScore = 0;
    updateScore();
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.speed = INITIAL_BALL_SPEED;
    ball.dx = INITIAL_BALL_SPEED;
    ball.dy = INITIAL_BALL_SPEED * (Math.random() > 0.5 ? 1 : -1);

    paddle.y = canvas.height / 2 - PADDLE_HEIGHT / 2;
    comPaddle.y = canvas.height / 2 - PADDLE_HEIGHT / 2;

    reactionQueue = [];
    frameCount = 0;

    gameOver = false;
    gameRunning = true;
    gamePaused = false;

    gameOverModal.classList.remove('active');
    pauseModal.classList.remove('active');
    startModal.classList.remove('active');

    animate();
}

function exitGame() {
    // In a real browser this might close the tab or go back
    // Here we'll just go back to start screen
    gameOver = false;
    gameRunning = false;
    gamePaused = false;

    gameOverModal.classList.remove('active');
    pauseModal.classList.remove('active');
    startModal.classList.add('active');

    context.clearRect(0, 0, canvas.width, canvas.height);
}

function updateScore() {
    scoreVal.innerText = score.toString().padStart(2, '0');
    comScoreVal.innerText = comScore.toString().padStart(2, '0');

    if (gameMode === 'wall') {
        if (score > highScore) {
            highScore = score;
            localStorage.setItem('pongHighScore', highScore);
            highScoreVal.innerText = highScore.toString().padStart(2, '0');
        }
    } else {
        if (score >= WIN_SCORE || comScore >= WIN_SCORE) {
            endGame();
        }
    }
}

function drawRect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
}

function drawCircle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2, false);
    context.closePath();
    context.fill();
}

function draw() {
    // Clear canvas
    context.clearRect(0, 0, canvas.width, canvas.height);

    // Draw background
    drawRect(0, 0, canvas.width, canvas.height, '#0f172a');

    // Draw net
    context.setLineDash([5, 15]);
    context.beginPath();
    context.moveTo(canvas.width / 2, 0);
    context.lineTo(canvas.width / 2, canvas.height);
    context.strokeStyle = '#38bdf844';
    context.stroke();
    context.setLineDash([]);

    // Draw paddles
    drawRect(paddle.x, paddle.y, paddle.width, paddle.height, '#38bdf8');
    if (gameMode === 'com') {
        drawRect(comPaddle.x, comPaddle.y, comPaddle.width, comPaddle.height, '#f87171'); // COM is reddish
    }

    // Draw ball
    if (roundDelayTimer === 0) {
        drawCircle(ball.x, ball.y, ball.radius, '#f8fafc');
    } else {
        // Draw visual aid for ball dropping
        context.strokeStyle = '#f8fafc44';
        context.setLineDash([2, 5]);
        context.beginPath();
        context.arc(canvas.width / 2, canvas.height / 2, ball.radius * 2, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);

        // Pulsing drop point
        let pulse = Math.abs(Math.sin(frameCount * 0.1)) * 5;
        drawCircle(canvas.width / 2, canvas.height / 2, ball.radius + pulse, '#f8fafc44');

        // Countdown text
        context.fillStyle = '#f8fafc';
        context.font = '12px "Press Start 2P"';
        context.textAlign = 'center';
        context.fillText('READY', canvas.width / 2, canvas.height / 2 + 30);
    }
}

function update() {
    frameCount++;

    if (roundDelayTimer > 0) {
        roundDelayTimer--;
        return;
    }

    // Paddle movement
    if (keys['ArrowUp'] && paddle.y > 0) {
        paddle.y -= PADDLE_SPEED;
    }
    if (keys['ArrowDown'] && paddle.y < canvas.height - paddle.height) {
        paddle.y += PADDLE_SPEED;
    }

    // COM AI Logic
    if (gameMode === 'com') {
        // 1. Reaction Delay: Store current ball position in a queue
        reactionQueue.push({ x: ball.x, y: ball.y });
        if (reactionQueue.length > COM_REACTION_DELAY) {
            const delayedBall = reactionQueue.shift();

            // 2. Reaction Cycle & FOV: Decisons only happen on cycle and if in FOV
            if (frameCount % COM_DECISION_CYCLE === 0) {
                if (delayedBall.x > canvas.width * (1 - COM_FOV)) {
                    // Target the center of the ball
                    comTargetY = delayedBall.y - comPaddle.height / 2;
                } else {
                    // Stay at current or move to middle if bored
                    // comTargetY = comPaddle.y; 
                }
            }

            // Move COM paddle towards target
            if (Math.abs(comPaddle.y - comTargetY) > COM_SPEED) {
                comPaddle.y += (comTargetY > comPaddle.y ? 1 : -1) * COM_SPEED;
            }
        }
    }

    // Ball movement
    ball.x += ball.dx;
    ball.y += ball.dy;

    // Wall collisions (Top and Bottom)
    if (ball.y + ball.radius > canvas.height || ball.y - ball.radius < 0) {
        ball.dy *= -1;
    }

    // Wall/Paddle collision (Right side)
    if (gameMode === 'wall') {
        if (ball.x + ball.radius > canvas.width) {
            ball.dx *= -1;
            ball.x = canvas.width - ball.radius;
        }
    } else {
        // COM Paddle collision
        if (ball.x + ball.radius > comPaddle.x &&
            ball.y > comPaddle.y && ball.y < comPaddle.y + comPaddle.height) {
            ball.dx *= -1;
            ball.x = comPaddle.x - ball.radius;
            ball.speed += SPEED_INCREMENT;

            // Adjust angle
            let collidePoint = (ball.y - (comPaddle.y + comPaddle.height / 2));
            collidePoint = collidePoint / (comPaddle.height / 2);
            let angleRad = (Math.PI / 4) * collidePoint;
            ball.dx = -ball.speed * Math.cos(angleRad);
            ball.dy = ball.speed * Math.sin(angleRad);
        }

        // COM Score (Player Misses)
        if (ball.x + ball.radius > canvas.width) {
            score++; // Player point when COM misses
            updateScore();
            if (!gameOver) resetBall('com'); // Send to COM
        }
    }

    // Player Paddle collision
    if (ball.x - ball.radius < paddle.x + paddle.width &&
        ball.y > paddle.y && ball.y < paddle.y + paddle.height) {

        ball.dx *= -1;
        ball.x = paddle.x + paddle.width + ball.radius;
        ball.speed += SPEED_INCREMENT;

        let collidePoint = (ball.y - (paddle.y + paddle.height / 2));
        collidePoint = collidePoint / (paddle.height / 2);
        let angleRad = (Math.PI / 4) * collidePoint;

        ball.dx = ball.speed * Math.cos(angleRad);
        ball.dy = ball.speed * Math.sin(angleRad);

        if (gameMode === 'wall') {
            score++;
            updateScore();
        }
    }

    // Player Miss (COM Point)
    if (ball.x - ball.radius < 0) {
        if (gameMode === 'wall') {
            endGame();
        } else {
            comScore++; // COM point when Player misses
            updateScore();
            if (!gameOver) resetBall('player'); // Send to Player
        }
    }
}

function resetBall(target) {
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.speed = INITIAL_BALL_SPEED;

    // Direction based on target or random
    if (target === 'player') {
        ball.dx = -INITIAL_BALL_SPEED;
    } else if (target === 'com') {
        ball.dx = INITIAL_BALL_SPEED;
    } else {
        ball.dx = (Math.random() > 0.5 ? 1 : -1) * INITIAL_BALL_SPEED;
    }

    ball.dy = INITIAL_BALL_SPEED * (Math.random() > 0.5 ? 1 : -1);
    reactionQueue = [];
    roundDelayTimer = ROUND_DELAY_FRAMES;
}

function endGame() {
    gameRunning = false;
    gameOver = true;

    if (gameMode === 'wall') {
        finalScoreElement.innerText = `SCORE: ${score}`;
        gameOverModal.querySelector('h2').innerText = "GAME OVER";
        gameOverModal.querySelector('h2').classList.remove('text-green-500');
        gameOverModal.querySelector('h2').classList.add('text-red-500');
    } else {
        const win = score > comScore;
        gameOverModal.querySelector('h2').innerText = win ? "YOU WIN!" : "YOU LOSE!";
        gameOverModal.querySelector('h2').classList.remove('text-red-500', 'text-green-500');
        gameOverModal.querySelector('h2').classList.add(win ? 'text-green-500' : 'text-red-500');
        finalScoreElement.innerText = `${score} - ${comScore}`;
    }

    gameOverModal.classList.add('active');
}

function animate() {
    if (!gameRunning || gamePaused || gameOver) return;

    update();
    draw();
    requestAnimationFrame(animate);
}

// Initial draw
draw();
