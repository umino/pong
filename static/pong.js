const canvas = document.getElementById('pong');
const context = canvas.getContext('2d');

// Game constants
const PADDLE_WIDTH = 10;
const PADDLE_HEIGHT = 80;
const BALL_SIZE = 10;
const PADDLE_SPEED = 8;
const INITIAL_BALL_SPEED = 4;
const SPEED_INCREMENT = 0.2;

// Game state
let score = 0;
let highScore = localStorage.getItem('pongHighScore') || 0;
let gameRunning = false;
let gamePaused = false;
let gameOver = false;

// Entities
const paddle = {
    x: 20,
    y: canvas.height / 2 - PADDLE_HEIGHT / 2,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    dy: 0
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
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const startModal = document.getElementById('start-modal');
const pauseModal = document.getElementById('pause-modal');
const gameOverModal = document.getElementById('game-over-modal');
const finalScoreElement = document.getElementById('final-score');
const exitBtn = document.getElementById('exit-btn');

highScoreElement.innerText = `BEST: ${highScore.toString().padStart(2, '0')}`;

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
    updateScore();
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.speed = INITIAL_BALL_SPEED;
    ball.dx = INITIAL_BALL_SPEED;
    ball.dy = INITIAL_BALL_SPEED * (Math.random() > 0.5 ? 1 : -1);

    paddle.y = canvas.height / 2 - PADDLE_HEIGHT / 2;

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
    scoreElement.innerText = `SCORE: ${score.toString().padStart(2, '0')}`;
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('pongHighScore', highScore);
        highScoreElement.innerText = `BEST: ${highScore.toString().padStart(2, '0')}`;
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

    // Draw net (not strictly a net in wall-drubbing, but looks cool)
    context.setLineDash([5, 15]);
    context.beginPath();
    context.moveTo(canvas.width - 5, 0);
    context.lineTo(canvas.width - 5, canvas.height);
    context.strokeStyle = '#38bdf844';
    context.stroke();
    context.setLineDash([]);

    // Draw paddle
    drawRect(paddle.x, paddle.y, paddle.width, paddle.height, '#38bdf8');

    // Draw ball
    drawCircle(ball.x, ball.y, ball.radius, '#f8fafc');
}

function update() {
    // Paddle movement
    if (keys['ArrowUp'] && paddle.y > 0) {
        paddle.y -= PADDLE_SPEED;
    }
    if (keys['ArrowDown'] && paddle.y < canvas.height - paddle.height) {
        paddle.y += PADDLE_SPEED;
    }

    // Ball movement
    ball.x += ball.dx;
    ball.y += ball.dy;

    // Wall collisions (Top and Bottom)
    if (ball.y + ball.radius > canvas.height || ball.y - ball.radius < 0) {
        ball.dy *= -1;
    }

    // Wall collision (Right) - In wall-drubbing mode, the right side is a wall
    if (ball.x + ball.radius > canvas.width) {
        ball.dx *= -1;
    }

    // Paddle collision
    if (ball.x - ball.radius < paddle.x + paddle.width &&
        ball.y > paddle.y && ball.y < paddle.y + paddle.height) {

        // Bounce back
        ball.dx *= -1;

        // Offset ball to prevent sticking
        ball.x = paddle.x + paddle.width + ball.radius;

        // Increase speed
        ball.speed += SPEED_INCREMENT;

        // Change angle based on where it hit the paddle
        let collidePoint = (ball.y - (paddle.y + paddle.height / 2));
        collidePoint = collidePoint / (paddle.height / 2);
        let angleRad = (Math.PI / 4) * collidePoint;

        ball.dx = ball.speed * Math.cos(angleRad);
        ball.dy = ball.speed * Math.sin(angleRad);

        score++;
        updateScore();
    }

    // Game Over (Out of left bound)
    if (ball.x - ball.radius < 0) {
        endGame();
    }
}

function endGame() {
    gameRunning = false;
    gameOver = true;
    finalScoreElement.innerText = `SCORE: ${score}`;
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
