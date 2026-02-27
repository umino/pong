const canvas = document.getElementById('pong');
const context = canvas.getContext('2d');

// Audio Manager
class AudioManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.bgmPlaying = false;
        this.nextNoteTime = 0;
        this.tempo = 131.0;
        this.lookahead = 25.0;
        this.scheduleAheadTime = 0.1;
        this.timerID = null;

        // Pattern state
        this.currentStep = 0; // 0, 1, 2, 3
        this.noteInStep = 0;
    }

    // Helper to create and play a specific oscillator sound
    playNote(freq, type, startTime, duration, vol = 0.5, decay = true) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(vol, startTime);
        if (decay) {
            gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
        }

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + duration);
    }

    // Short SE: Paddle
    playPaddleHit(normalizedDist) {
        const now = this.ctx.currentTime;
        // Central (dull) -> End (sharp/high)
        // 0 (center) -> 1 (edge)
        const freq = 150 + (normalizedDist * 300); // 150Hz to 450Hz
        const type = normalizedDist > 0.8 ? 'square' : (normalizedDist > 0.4 ? 'sawtooth' : 'triangle');
        this.playNote(freq, type, now, 0.2, 0.3);
    }

    // Short SE: Score (Net break noise)
    playScore() {
        const now = this.ctx.currentTime;
        const duration = 0.3;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, now);
        filter.frequency.exponentialRampToValueAtTime(100, now + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.5, now);
        gain.gain.linearRampToValueAtTime(0, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start(now);
    }

    // Short SE: New Ball (Retro jump)
    playNewBall() {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.15);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
    }

    // Jingle: Start (Fanfare)
    playStartJingle() {
        const now = this.ctx.currentTime;
        const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
        notes.forEach((f, i) => {
            this.playNote(f, 'square', now + i * 0.15, 0.8, 0.2);
        });
    }

    // Jingle: Stage Clear
    playStageClearJingle() {
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((f, i) => {
            this.playNote(f, 'triangle', now + i * 0.1, 0.5, 0.2);
        });
    }

    // Jingle: Final Win
    playFinalWinJingle() {
        const now = this.ctx.currentTime;
        // C Major Chord
        [261.63, 329.63, 392.00, 523.25, 659.25].forEach(f => {
            this.playNote(f, 'square', now, 3.0, 0.15, true);
        });
    }

    // Jingle: Game Over (Punch/Down)
    playGameOverJingle() {
        const now = this.ctx.currentTime;
        // Impact
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(40, now + 1.5);
        gain.gain.setValueAtTime(0.5, now);
        gain.gain.linearRampToValueAtTime(0, now + 1.5);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 1.5);
    }

    // BGM: Blue Monday style Kick
    playKick(time) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.12);
        gain.gain.setValueAtTime(0.5, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.12);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(time);
        osc.stop(time + 0.12);
    }

    // BGM: Synthetic Clap (Noise based)
    playClap(time) {
        const duration = 0.2;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1200, time);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + duration);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start(time);
    }

    scheduler() {
        while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
            this.scheduleNote(this.nextNoteTime);
            this.advanceNote();
        }
        this.timerID = setTimeout(() => this.scheduler(), this.lookahead);
    }

    scheduleNote(time) {
        // Pattern Logic: 
        // Step 0: 2 beats (4th notes)
        // Step 1: 16 hits (16th notes)
        // Step 2: 2 beats (4th notes) + Clap on 1st beat
        // Step 3: 2 beats (4th notes) + Clap on 1st beat

        let isHit = false;
        let isClap = false;

        if (this.currentStep === 0) {
            // cycle: 2 beats (noteInStep 0, 4)
            if (this.noteInStep % 4 === 0) isHit = true;
        } else if (this.currentStep === 1) {
            // cycle: 16 hits (noteInStep 0-15)
            isHit = true;
        } else if (this.currentStep === 2 || this.currentStep === 3) {
            // cycle: 2 beats (noteInStep 0, 4)
            if (this.noteInStep % 4 === 0) {
                isHit = true;
                if (this.noteInStep === 0) isClap = true;
            }
        }

        if (isHit) {
            this.playKick(time);
            // Signal the beat to the game (slight delay approximation)
            setTimeout(() => {
                if (gameRunning) bgmPulse = 1.0;
            }, (time - this.ctx.currentTime) * 1000);
        }
        if (isClap) this.playClap(time);
    }

    advanceNote() {
        const secondsPer16th = 60.0 / (this.tempo * 4);
        this.nextNoteTime += secondsPer16th;
        this.noteInStep++;

        // Determine when to move to next step
        let stepLimit = 8; // Default 2 beats (in 16th notes)
        if (this.currentStep === 1) stepLimit = 16; // 16 hits cycle

        if (this.noteInStep >= stepLimit) {
            this.noteInStep = 0;
            this.currentStep = (this.currentStep + 1) % 4;
        }
    }

    startBGM() {
        if (this.bgmPlaying) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        this.bgmPlaying = true;
        this.currentStep = 0;
        this.noteInStep = 0;
        this.nextNoteTime = this.ctx.currentTime;
        this.scheduler();
    }

    stopBGM() {
        this.bgmPlaying = false;
        clearTimeout(this.timerID);
    }
}

const audio = new AudioManager();

// Game constants
const PADDLE_WIDTH = 10;
const PADDLE_HEIGHT = 80;
const BALL_SIZE = 10;
const PADDLE_SPEED = 8;
const INITIAL_BALL_SPEED_BASE = 4;
const SPEED_INCREMENT = 0.4;
const WIN_SCORE = 5;
const ROUND_DELAY_FRAMES = 60; // Approx 1 second

// Particle System
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = Math.random() * 3 + 1;
        this.vx = (Math.random() - 0.5) * 12;
        this.vy = (Math.random() - 0.5) * 12;
        this.life = 1.0; // Life starts at 1 and goes to 0
        this.decay = Math.random() * 0.015 + 0.01;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;
        this.size *= 0.95; // Shrink
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.life;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

let particles = [];

function createExplosion(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

// Game state
let score = 0;
let comScore = 0;
let highScore = localStorage.getItem('pongHighScore') || 0;
let gameMode = 'wall'; // 'wall' or 'com'
let gameRunning = false;
let gamePaused = false;
let gameOver = false;
let isTransitioning = false;

// Gauntlet Levels
const COM_LEVELS = [
    { speed: 6, delay: 10, cycle: 15, fov: 0.6, color: '#f87171' },
    { speed: 7, delay: 8, cycle: 12, fov: 0.7, color: '#fb923c' },
    { speed: 8, delay: 6, cycle: 10, fov: 0.8, color: '#fbbf24' },
    { speed: 9, delay: 4, cycle: 8, fov: 0.9, color: '#a3e635' },
    { speed: 10, delay: 2, cycle: 5, fov: 1.0, color: '#22d3ee' }
];

let currentLevel = 0;
let baseSpeed = INITIAL_BALL_SPEED_BASE;
let currentBallSpeed = baseSpeed;

// AI Parameters (initialized to Level 0)
let COM_SPEED = COM_LEVELS[0].speed;
let COM_REACTION_DELAY = COM_LEVELS[0].delay;
let COM_DECISION_CYCLE = COM_LEVELS[0].cycle;
let COM_FOV = COM_LEVELS[0].fov;
let COM_COLOR = COM_LEVELS[0].color;

let frameCount = 0;
let comTargetY = canvas.height / 2;
let reactionQueue = [];
let roundDelayTimer = 0;
let lastScorer = null; // 'player' or 'com'
let shakeAmount = 0; // Screen shake intensity
let bgmPulse = 0; // BGM beat pulse (0 to 1)
let timeScale = 1.0; // Physics time scaling

function triggerShake(intensity) {
    shakeAmount = intensity;
}

function triggerSlowMo(duration = 800) {
    timeScale = 0.2;
    setTimeout(() => {
        timeScale = 1.0;
    }, duration);
}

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
    speed: INITIAL_BALL_SPEED_BASE,
    dx: INITIAL_BALL_SPEED_BASE,
    dy: INITIAL_BALL_SPEED_BASE,
    trail: [] // Array to store {x, y} positions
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
const levelContainer = document.getElementById('level-container');
const levelVal = document.getElementById('level-val');
const levelClearModal = document.getElementById('level-clear-modal');
const finalWinModal = document.getElementById('final-win-modal');
const modePvPBtn = document.getElementById('mode-pvp-btn');
const comLabel = document.getElementById('com-label');
const nextStageMsg = document.getElementById('next-stage-msg');

highScoreVal.innerText = highScore.toString().padStart(2, '0');

modeWallBtn.addEventListener('click', () => setMode('wall'));
modeComBtn.addEventListener('click', () => setMode('com'));
modePvPBtn.addEventListener('click', () => setMode('pvp'));

function setMode(mode) {
    gameMode = mode;
    if (mode === 'wall') {
        modeWallBtn.classList.add('!bg-pong-ball', '!text-pong-bg');
        modeComBtn.classList.remove('!bg-pong-ball', '!text-pong-bg');
        modePvPBtn.classList.remove('!bg-pong-ball', '!text-pong-bg');
        comScoreContainer.classList.add('hidden');
        highScoreContainer.classList.remove('hidden');
        levelContainer.classList.add('hidden');
        playerLabel.innerText = "PLAYER";
    } else if (mode === 'com') {
        modeComBtn.classList.add('!bg-pong-ball', '!text-pong-bg');
        modeWallBtn.classList.remove('!bg-pong-ball', '!text-pong-bg');
        modePvPBtn.classList.remove('!bg-pong-ball', '!text-pong-bg');
        comScoreContainer.classList.remove('hidden');
        highScoreContainer.classList.add('hidden');
        levelContainer.classList.remove('hidden');
        playerLabel.innerText = "YOU";
        comLabel.innerText = "COM";
    } else if (mode === 'pvp') {
        modePvPBtn.classList.add('!bg-pong-ball', '!text-pong-bg');
        modeWallBtn.classList.remove('!bg-pong-ball', '!text-pong-bg');
        modeComBtn.classList.remove('!bg-pong-ball', '!text-pong-bg');
        comScoreContainer.classList.remove('hidden');
        highScoreContainer.classList.add('hidden');
        levelContainer.classList.add('hidden');
        playerLabel.innerText = "PLAYER 1";
        comLabel.innerText = "PLAYER 2";
        COM_COLOR = '#22d3ee'; // Stage 5 color for Player 2
    }
}

// Input handling
const keys = {};

window.addEventListener('keydown', e => {
    // Prevent scrolling for control keys
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'KeyW', 'KeyS'].includes(e.code)) {
        e.preventDefault();
    }

    keys[e.code] = true;

    // Controls
    if (e.code === 'Space') {
        if (!gameRunning && !gameOver) {
            startGame();
        } else if (gameRunning && !gameOver) {
            togglePause();
        } else if (gameOver) {
            resetGame();
        }
    }

    if (e.code === 'Enter') {
        if (gameOver || gamePaused || finalWinModal.classList.contains('active')) {
            resetGame();
            if (finalWinModal.classList.contains('active')) {
                exitGame(); // Return to menu if from final win
            }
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
    audio.playStartJingle();
    audio.startBGM();
    resetBall(); // Ensure everything is initialized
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

    // Initial speed for the level (Stage 1: 4 -> Stage 5: 6)
    baseSpeed = INITIAL_BALL_SPEED_BASE + (currentLevel * 0.5);
    currentBallSpeed = baseSpeed;

    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.speed = baseSpeed;
    ball.dx = baseSpeed;
    ball.dy = baseSpeed * (Math.random() > 0.5 ? 1 : -1);

    paddle.y = canvas.height / 2 - PADDLE_HEIGHT / 2;
    comPaddle.y = canvas.height / 2 - PADDLE_HEIGHT / 2;

    if (gameMode === 'com') {
        currentLevel = 0;
        updateLevelParams();
    }

    reactionQueue = [];
    frameCount = 0;

    gameOver = false;
    gameRunning = true;
    gamePaused = false;

    gameOverModal.classList.remove('active');
    pauseModal.classList.remove('active');
    startModal.classList.remove('active');
    levelClearModal.classList.remove('active');
    finalWinModal.classList.remove('active');

    animate();
}

function updateLevelParams() {
    const params = COM_LEVELS[currentLevel];
    COM_SPEED = params.speed;
    COM_REACTION_DELAY = params.delay;
    COM_DECISION_CYCLE = params.cycle;
    COM_FOV = params.fov;
    COM_COLOR = params.color;
    levelVal.innerText = `${currentLevel + 1}/5`;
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
    audio.stopBGM();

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
            if (gameMode === 'com' && score >= WIN_SCORE) {
                if (currentLevel < COM_LEVELS.length - 1) {
                    advanceLevel();
                } else {
                    showFinalVictory();
                }
            } else {
                endGame();
            }
        }
    }
}

function advanceLevel() {
    isTransitioning = true;
    levelClearModal.classList.add('active');
    nextStageMsg.innerText = `READY FOR STAGE ${currentLevel + 2}?`;
    audio.playStageClearJingle();
    audio.stopBGM();

    setTimeout(() => {
        currentLevel++;
        updateLevelParams();
        score = 0;
        comScore = 0;
        updateScore();
        resetBall();
        levelClearModal.classList.remove('active');
        isTransitioning = false;
        audio.startBGM();
        animate();
    }, 3000);
}

function showFinalVictory() {
    isTransitioning = true;
    finalWinModal.classList.add('active');
    audio.playFinalWinJingle();
    audio.stopBGM();

    // Auto-return to menu after 5s or wait for Enter
    setTimeout(() => {
        // We don't auto-reset, let user enjoy the screen
    }, 5000);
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
    context.save(); // Save state for screen shake

    if (shakeAmount > 0) {
        const dx = (Math.random() - 0.5) * shakeAmount;
        const dy = (Math.random() - 0.5) * shakeAmount;
        context.translate(dx, dy);
    }

    // Clear canvas
    context.clearRect(-50, -50, canvas.width + 100, canvas.height + 100);

    // Draw background
    drawRect(0, 0, canvas.width, canvas.height, '#0f172a');

    // Music Pulse Background Glow
    if (bgmPulse > 0) {
        const pulseColor = `rgba(56, 189, 248, ${bgmPulse * 0.1})`;
        drawRect(0, 0, canvas.width, canvas.height, pulseColor);
    }

    // Draw particles
    particles.forEach(p => p.draw(context));

    // Draw net
    context.setLineDash([5, 15]);
    context.beginPath();
    context.moveTo(canvas.width / 2, 0);
    context.lineTo(canvas.width / 2, canvas.height);
    const netOpacity = 0.2 + (bgmPulse * 0.5);
    context.strokeStyle = `rgba(56, 189, 248, ${netOpacity})`;
    context.lineWidth = 2 + (bgmPulse * 2);
    context.stroke();
    context.setLineDash([]);
    context.lineWidth = 1;

    // Draw paddles
    drawRect(paddle.x, paddle.y, paddle.width, paddle.height, '#38bdf8');
    if (gameMode === 'com' || gameMode === 'pvp') {
        drawRect(comPaddle.x, comPaddle.y, comPaddle.width, comPaddle.height, COM_COLOR);
    }

    // Draw ball trail
    ball.trail.forEach((pos, index) => {
        const opacity = (index + 1) / ball.trail.length * 0.3;
        const size = ball.radius * (index + 1) / ball.trail.length;
        drawCircle(pos.x, pos.y, size, `rgba(248, 250, 252, ${opacity})`);
    });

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

    context.restore(); // Restore state after screen shake
}

function update() {
    frameCount++;

    if (roundDelayTimer > 0) {
        roundDelayTimer--;
        return;
    }

    // Update ball trail
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 12) {
        ball.trail.shift();
    }

    // Update particles
    particles.forEach(p => p.update());
    particles = particles.filter(p => p.life > 0);

    // Update screen shake
    if (shakeAmount > 0) {
        shakeAmount *= 0.9; // Decay
        if (shakeAmount < 0.1) shakeAmount = 0;
    }

    // Update BGM Pulse
    if (bgmPulse > 0) {
        bgmPulse *= 0.85; // Faster decay for snappiness
        if (bgmPulse < 0.01) bgmPulse = 0;
    }

    // Paddle movement
    const currentPaddleSpeed = PADDLE_SPEED * timeScale;
    if ((keys['ArrowUp'] || (gameMode !== 'pvp' && keys['KeyW'])) && (gameMode === 'pvp' ? comPaddle.y : paddle.y) > 0) {
        if (gameMode === 'pvp') {
            comPaddle.y -= currentPaddleSpeed;
        } else {
            paddle.y -= currentPaddleSpeed;
        }
    }
    if ((keys['ArrowDown'] || (gameMode !== 'pvp' && keys['KeyS'])) && (gameMode === 'pvp' ? comPaddle.y : paddle.y) < canvas.height - (gameMode === 'pvp' ? comPaddle.height : paddle.height)) {
        if (gameMode === 'pvp') {
            comPaddle.y += currentPaddleSpeed;
        } else {
            paddle.y += currentPaddleSpeed;
        }
    }

    // Player 1 (W/S) for PvP
    if (gameMode === 'pvp') {
        if (keys['KeyW'] && paddle.y > 0) {
            paddle.y -= currentPaddleSpeed;
        }
        if (keys['KeyS'] && paddle.y < canvas.height - paddle.height) {
            paddle.y += currentPaddleSpeed;
        }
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
                comPaddle.y += (comTargetY > comPaddle.y ? 1 : -1) * COM_SPEED * timeScale;
            }
        }
    }

    // Ball movement
    ball.x += ball.dx * timeScale;
    ball.y += ball.dy * timeScale;

    // Wall collisions (Top and Bottom)
    if (ball.y + ball.radius > canvas.height || ball.y - ball.radius < 0) {
        ball.dy *= -1;
        createExplosion(ball.x, ball.y + (ball.y < 0 ? ball.radius : -ball.radius), '#38bdf8', 5);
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

            // Base speed increase
            baseSpeed += SPEED_INCREMENT;

            // Temporary strike multiplier (quadratic)
            let relativeIntersectY = (comPaddle.y + (comPaddle.height / 2)) - ball.y;
            let normalizedRelativeIntersectionY = (relativeIntersectY / (comPaddle.height / 2));
            let strikeMultiplier = 1 + 0.6 * Math.pow(normalizedRelativeIntersectionY, 2); // 1.0 to 1.6

            currentBallSpeed = baseSpeed * strikeMultiplier;

            ball.dx *= -1;
            ball.x = comPaddle.x - ball.radius;

            // Adjust angle
            let collidePoint = (ball.y - (comPaddle.y + comPaddle.height / 2));
            collidePoint = collidePoint / (comPaddle.height / 2);
            let angleRad = (Math.PI / 4) * collidePoint;
            ball.dx = -currentBallSpeed * Math.cos(angleRad);
            ball.dy = currentBallSpeed * Math.sin(angleRad);

            audio.playPaddleHit(Math.abs(normalizedRelativeIntersectionY));
            createExplosion(ball.x + ball.radius, ball.y, COM_COLOR, 15);
            if (Math.abs(normalizedRelativeIntersectionY) > 0.8) triggerShake(10); // Smash shake
        }

        // COM Score (Player Misses)
        if (ball.x + ball.radius > canvas.width) {
            score++; // Player point when COM misses
            updateScore();
            audio.playScore();
            createExplosion(ball.x, ball.y, '#f87171', 20);
            triggerShake(15); // Large score shake
            triggerSlowMo(800); // Slow mo on goal
            if (!gameOver) resetBall('player'); // Send towards Player (who scored)
        }
    }

    // Player Paddle collision
    if (ball.x - ball.radius < paddle.x + paddle.width &&
        ball.y > paddle.y && ball.y < paddle.y + paddle.height) {

        // Base speed increase
        baseSpeed += SPEED_INCREMENT;

        // Temporary strike multiplier (quadratic)
        let relativeIntersectY = (paddle.y + (paddle.height / 2)) - ball.y;
        let normalizedRelativeIntersectionY = (relativeIntersectY / (paddle.height / 2));
        let strikeMultiplier = 1 + 0.6 * Math.pow(normalizedRelativeIntersectionY, 2); // 1.0 to 1.6

        currentBallSpeed = baseSpeed * strikeMultiplier;

        ball.dx *= -1;
        ball.x = paddle.x + paddle.width + ball.radius;

        let collidePoint = (ball.y - (paddle.y + paddle.height / 2));
        collidePoint = collidePoint / (paddle.height / 2);
        let angleRad = (Math.PI / 4) * collidePoint;

        ball.dx = currentBallSpeed * Math.cos(angleRad);
        ball.dy = currentBallSpeed * Math.sin(angleRad);

        audio.playPaddleHit(Math.abs(normalizedRelativeIntersectionY));
        createExplosion(ball.x - ball.radius, ball.y, '#38bdf8', 15);
        if (Math.abs(normalizedRelativeIntersectionY) > 0.8) triggerShake(10); // Smash shake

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
            audio.playScore();
            createExplosion(ball.x, ball.y, '#f87171', 20);
            triggerShake(15); // Large score shake
            triggerSlowMo(800); // Slow mo on goal
            if (!gameOver) resetBall('com'); // Send towards COM (who scored)
        }
    }
}

function resetBall(target) {
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;

    // Reset speed to the stage's base speed (Stage 1: 4 -> Stage 5: 6)
    baseSpeed = INITIAL_BALL_SPEED_BASE + (currentLevel * 0.5);
    currentBallSpeed = baseSpeed;

    // Direction based on target or random
    if (target === 'player') {
        ball.dx = -currentBallSpeed;
    } else if (target === 'com') {
        ball.dx = currentBallSpeed;
    } else {
        ball.dx = (Math.random() > 0.5 ? 1 : -1) * currentBallSpeed;
    }

    ball.dy = currentBallSpeed * (Math.random() > 0.5 ? 1 : -1);
    ball.trail = []; // Clear trail on reset
    reactionQueue = [];
    roundDelayTimer = ROUND_DELAY_FRAMES;
    audio.playNewBall();
}

function endGame() {
    gameRunning = false;
    gameOver = true;

    if (gameMode === 'wall') {
        finalScoreElement.innerText = `SCORE: ${score}`;
        gameOverModal.querySelector('h2').innerText = "GAME OVER";
        gameOverModal.querySelector('h2').classList.remove('text-green-500');
        gameOverModal.querySelector('h2').classList.add('text-red-500');
    } else if (gameMode === 'pvp') {
        const win1 = score >= WIN_SCORE;
        gameOverModal.querySelector('h2').innerText = win1 ? "PLAYER 1 WIN!" : "PLAYER 2 WIN!";
        gameOverModal.querySelector('h2').classList.remove('text-red-500', 'text-green-500');
        gameOverModal.querySelector('h2').classList.add('text-green-500');
        finalScoreElement.innerText = `${score} - ${comScore}`;
    } else {
        const win = score > comScore;
        gameOverModal.querySelector('h2').innerText = win ? "YOU WIN!" : "YOU LOSE!";
        gameOverModal.querySelector('h2').classList.remove('text-red-500', 'text-green-500');
        gameOverModal.querySelector('h2').classList.add(win ? 'text-green-500' : 'text-red-500');
        finalScoreElement.innerText = `${score} - ${comScore}`;
    }

    gameOverModal.classList.add('active');
    audio.playGameOverJingle();
    audio.stopBGM();
}

function animate() {
    if (!gameRunning || gamePaused || gameOver || isTransitioning) return;

    update();
    draw();
    requestAnimationFrame(animate);
}

// Initial draw
draw();
