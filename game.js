import {
    db,
    collection,
    addDoc,
    getDocs,
    query,
    orderBy,
    limit
}
from "./firebase.js";

let leaderboard = [];

window.addEventListener('load', async () => {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const menuBgImage = new Image();
    menuBgImage.src = 'bg/menu-bg.jpg';

    const menuMusic = new Audio('bg_music/ブルーアーカイブ Blue Archive OST 1. Constant Moderato.mp3');
    menuMusic.loop = true;
    menuMusic.volume = 0.4;

    const playMusic = new Audio('bg_music/Blue Archive  Tech N Tech (Hard Arrange) (Theme 74) [10 Minutes Loop].mp3');
    playMusic.loop = true;
    playMusic.volume = 0.45;

    let gameOverRecorded = false;
    const skillDescriptions = {
        Yuuka: 'High rate fire with low damage and fast shots. Skill gives shield to gate',
        Hoshino: 'Burst spread weapon with slow reload and heavy damage. Skill causes burst explosion on hit.',
        Hina: 'Rapid-fire support skill with more pellets on release. Skill doubles fire rate for a short time.',
        Otogi: 'Massive single shots and a mark ability for targets. Skill marks an enemy, increasing damage taken and increases attack speed for a short time.'
    };
    const controlDescriptions = {
        Movement: 'A / D to move left and right',
        Fire: 'Hold Mouse button to shoot',
        Reload: 'R',
        Skill: 'E',
        Switch: '1 / 2 / 3 / 4',
        Pause: 'Escape'
    };

    // Firebase-backed leaderboard loader (fetches top 10 by score)
    async function loadLeaderboard() {
        try {
            const q = query(
                collection(db, 'scores'),
                orderBy('score', 'desc'),
                limit(10)
            );

            const snapshot = await getDocs(q);

            leaderboard = [];

            snapshot.forEach(doc => {
                const data = doc.data();
                leaderboard.push({
                    name: data.playerName || 'Player',
                    score: typeof data.score === 'number' ? data.score : 0,
                    wave: typeof data.wave === 'number' ? data.wave : 0,
                    date: data.createdAt ? new Date(data.createdAt).toLocaleDateString() : '-'
                });
            });

        } catch (err) {
            console.error('Failed to load leaderboard', err);
            leaderboard = [];
        }
    }

    async function saveScore(playerName, score, wave) {
        try {
            await addDoc(
                collection(db, 'scores'),
                {
                    playerName,
                    score,
                    wave,
                    createdAt: Date.now()
                }
            );

        } catch (err) {
            console.error('Failed to save score', err);
        }
    }

    function addScoreToLeaderboard(nameOrObj, scoreArg, waveArg) {
        let entry = null;
        if (typeof nameOrObj === 'object' && nameOrObj !== null) {
            entry = {
                name: nameOrObj.name || 'Player',
                score: typeof nameOrObj.score === 'number' ? nameOrObj.score : 0,
                wave: typeof nameOrObj.wave === 'number' ? nameOrObj.wave : 1,
                date: nameOrObj.date || new Date().toLocaleDateString()
            };
        } else {
            entry = {
                name: typeof nameOrObj === 'string' ? nameOrObj : 'Player',
                score: typeof scoreArg === 'number' ? scoreArg : 0,
                wave: typeof waveArg === 'number' ? waveArg : 1,
                date: new Date().toLocaleDateString()
            };
        }
        leaderboard.push(entry);
        leaderboard.sort((a, b) => b.score - a.score);
        leaderboard = leaderboard.slice(0, 10);
    }

    function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
        const words = text.split(' ');
        let line = '';
        let curY = y;
        for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
                ctx.fillText(line.trim(), x, curY);
                line = words[n] + ' ';
                curY += lineHeight;
            } else {
                line = testLine;
            }
        }
        if (line.length > 0) {
            ctx.fillText(line.trim(), x, curY);
            curY += lineHeight;
        }
        return curY - y; // total height used
    }

    function wrapTextLines(ctx, text, maxWidth) {
        // returns number of lines the wrapped text would take given current font
        const words = text.split(' ');
        let line = '';
        let lines = 0;
        for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
                lines++;
                line = words[n] + ' ';
            } else {
                line = testLine;
            }
        }
        if (line.length > 0) lines++;
        return lines;
    }

    function drawSkillPanel(x, y, w) {
        // compute needed height based on content
        const padding = 14;
        const titleHeight = 36;
        let cursor = y + padding + titleHeight;
        ctx.save();
        ctx.font = '16px Arial';
        const costReserve = 100; // reserve right side for cost text
        const descMaxWidth = w - padding * 2 - costReserve;
        Object.entries(skillDescriptions).forEach(([name, desc]) => {
            ctx.font = 'bold 16px Arial';
            cursor += 0; // name sits on current line
            ctx.font = '14px Arial';
            const lines = wrapTextLines(ctx, desc, descMaxWidth);
            cursor += 20 + (lines * 18) + 8; // name area + description lines + spacing
        });
        // controls section estimate
        ctx.font = '16px Arial';
        cursor += 20; // controls header
        const controlLines = Object.keys(controlDescriptions).length;
        cursor += controlLines * 22 + 12;
        const totalH = cursor - y + padding;

        // draw background with computed height
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(x, y, w, totalH);

        // draw content
        ctx.fillStyle = 'white';
        ctx.font = '20px Arial';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('Skills', x + padding, y + 12);

        let offsetY = y + padding + titleHeight;
        Object.entries(skillDescriptions).forEach(([name, desc]) => {
            const key = students ? Object.keys(students).find(k => students[k].name === name) : null;
            const cost = key ? students[key].skillCost : '';
            // name
            ctx.font = 'bold 16px Arial';
            ctx.fillStyle = 'white';
            ctx.fillText(name, x + padding, offsetY);
            // cost on right
            const costX = x + w - padding - 80;
            const affordable = (typeof cost === 'number') ? (skillPoints >= cost) : false;
            ctx.fillStyle = affordable ? '#2ecc71' : '#e74c3c';
            ctx.fillText(`Cost: ${cost}`, costX, offsetY);
            // description wrapped
            ctx.font = '14px Arial';
            ctx.fillStyle = 'rgba(255,255,255,0.95)';
            const used = wrapText(ctx, desc, x + padding, offsetY + 20, descMaxWidth, 18);
            offsetY += 20 + used + 8;
        });

        // Controls
        offsetY += 6;
        ctx.font = '20px Arial';
        ctx.fillStyle = 'white';
        ctx.fillText('Controls', x + padding, offsetY);
        offsetY += 28;
        ctx.font = '16px Arial';
        ctx.fillStyle = 'white';
        Object.entries(controlDescriptions).forEach(([name, desc]) => {
            ctx.fillText(`${name}: ${desc}`, x + padding, offsetY);
            offsetY += 22;
        });

        // Skill points hint
        offsetY += 6;
        ctx.fillStyle = '#f1c40f';
        ctx.fillText(`Skill Points: ${Math.floor(skillPoints)} (top-left HUD)`, x + padding, offsetY);
        ctx.restore();
    }

    

    function drawLeaderboard(x, y, w, h, title = 'Leaderboard') {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'white';
        ctx.font = '22px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(title, x + 14, y + 32);
        ctx.font = '16px Arial';
        const list = leaderboard.length ? leaderboard.slice(0, 10) : [{ name: '-', score: 0, wave: 0, date: '-' }];
        let offsetY = y + 60;
        list.forEach((entry, index) => {
            const name = entry.name || 'Player';
            const scoreStr = (typeof entry.score === 'number') ? entry.score.toString().padStart(4, ' ') : '   0';
            const waveStr = entry.wave ? `W${entry.wave}` : '';
            const dateStr = entry.date || '-';
            const label = `${index + 1}. ${name}  ${scoreStr}  ${waveStr}  ${dateStr}`;
            ctx.fillText(label, x + 14, offsetY);
            offsetY += 26;
        });
    }

    // --- AUDIO SYSTEM (Optimized for Rapid Fire) ---
    // Use a small round-robin pool per sound to guarantee simultaneous playback
    const soundPool = {}; // { name: { pool: Audio[], idx: number } }

    // Explicit mapping for known sounds and their file names
    const soundMap = {
        yuuka_fire: 'yuuka_fire.mp3',
        hoshino_fire: 'hoshino_fire.mp3',
        hina_fire: 'hina_fire.mp3',
        otogi_fire: 'otogi_fire.mp3',
        enemy_hit: 'enemy_hit.wav',
        enemy_death: 'enemy_death.wav',
        gate_hit: 'gate_hit.wav'
    };

    // Per-sound volume multipliers (helps balance quiet/loud files)
    const perSoundVolume = {
        yuuka_fire: 10.0,
        hoshino_fire: 10.0,
        hina_fire: 10.0,
        otogi_fire: 10.0,
        enemy_hit: 0.80,
        enemy_death: 0.80,
        gate_hit: 0.80
    };

    // Pool size for each sound (number of concurrent playbacks allowed)
    const POOL_SIZE = 6;

    // Preload and create a small pool for each important sound
    ['yuuka_fire', 'hoshino_fire', 'hina_fire', 'otogi_fire', 'enemy_hit', 'enemy_death', 'gate_hit'].forEach(name => {
        try {
            const file = soundMap[name] || `${name}.mp3`;
            const arr = [];
            for (let i = 0; i < POOL_SIZE; i++) {
                const audio = new Audio(`sounds/${file}`);
                audio.preload = 'auto';
                audio.volume = perSoundVolume[name] || 1;
                arr.push(audio);
            }
            soundPool[name] = { pool: arr, idx: 0 };
        } catch (e) {
            // ignore preload failures
        }
    });

    function playSound(name, volume = 1.0) {
        try {
            // If we have a decoded buffer for this sound, play via WebAudio to allow gain boosting
            if (audioContext && audioBuffers[name]) {
                // ensure context is running (requires user gesture on some browsers)
                if (audioContext.state === 'suspended') audioContext.resume().catch(()=>{});
                const base = perSoundVolume[name] ? perSoundVolume[name] : 1.6;
                const gain = base * (volume || 1);
                if (playBuffered(name, gain)) return;
            }
            const file = soundMap[name] || `${name}.mp3`;
            const volMultiplier = perSoundVolume[name] || 1;
            const finalVol = Math.min(1, (volume || 1) * volMultiplier);

            // If we have a pool, use round-robin to play without waiting for paused
            if (soundPool[name] && soundPool[name].pool) {
                const entry = soundPool[name];
                const audio = entry.pool[entry.idx % entry.pool.length];
                entry.idx = (entry.idx + 1) % entry.pool.length;
                try {
                    audio.pause();
                    audio.currentTime = 0;
                    audio.volume = finalVol;
                    audio.play().catch(() => {
                        // fallback: create a fresh audio instance
                        try { new Audio(`sounds/${file}`).play().catch(()=>{}); } catch (e) {}
                    });
                } catch (e) {
                    try { new Audio(`sounds/${file}`).play().catch(()=>{}); } catch (er) {}
                }
                return;
            }

            // Fallback: create a new Audio for ad-hoc sounds
            const ad = new Audio(`sounds/${file}`);
            ad.volume = finalVol;
            ad.currentTime = 0;
            ad.play().catch(() => {});
        } catch (e) {
            console.log('Audio error:', name, e);
        }
    }

    // --- WebAudio fallback for boosting quiet files ---
    const audioContext = (window.AudioContext || window.webkitAudioContext) ? new (window.AudioContext || window.webkitAudioContext)() : null;
    const audioBuffers = {}; // name -> AudioBuffer

    // Pre-decode buffers for character SFX so we can boost them
    ['yuuka_fire', 'hoshino_fire', 'hina_fire', 'otogi_fire'].forEach(name => {
        (async () => {
            try {
                const file = soundMap[name] || `${name}.mp3`;
                const res = await fetch(`sounds/${file}`);
                const ab = await res.arrayBuffer();
                if (audioContext) {
                    const buf = await audioContext.decodeAudioData(ab.slice(0));
                    audioBuffers[name] = buf;
                }
            } catch (e) {
                // ignore decode errors
            }
        })();
    });

    // Play using WebAudio when buffer is available (allows gain >1)
    function playBuffered(name, gain = 1.0) {
        try {
            if (!audioContext || !audioBuffers[name]) return false;
            const src = audioContext.createBufferSource();
            src.buffer = audioBuffers[name];
            const g = audioContext.createGain();
            g.gain.value = gain;
            src.connect(g);
            g.connect(audioContext.destination);
            src.start(0);
            return true;
        } catch (e) {
            return false;
        }
    }

    const students = {
        '1': { name: 'Yuuka', fireRate: 80, ammo: 40, maxAmmo: 40, reloadTime: 1000, spread: 0.1, auto: true, bulletSpeed: 25, damage: 1.5, pellets: 1, skillCost: 3 },
        '2': { name: 'Hoshino', fireRate: 600, ammo: 8, maxAmmo: 8, reloadTime: 500, spread: 0.2, auto: false, bulletSpeed: 20, damage: 2.5, pellets: 5, skillCost: 6 },
        '3': { name: 'Hina', fireRate: 120, ammo: 100, maxAmmo: 100, reloadTime: 3000, spread: 0.08, auto: true, bulletSpeed: 30, damage: 4, pellets: 1, skillCost: 7 },
        '4': { name: 'Otogi', fireRate: 2000, ammo: 5, maxAmmo: 5, reloadTime: 2500, spread: 0, auto: false, bulletSpeed: 100, damage: 25, pellets: 1, skillCost: 4 }
    };

    let currentPlayer = students['1'];
    let currentAmmo = currentPlayer.ammo;
    let isReloading = false;
    let reloadInterval = null;
    let lastSwapTime = Date.now() - 2000;
    const SWAP_COOLDOWN = 1500;
    
    let skillPoints = 0;
    let gateShield = 0;
    let activeSkillDuration = 0; 
    let activeSkillName = '';
    let isMouseDown = false;
    let mouseX = 0, mouseY = 0;
    let score = 0;
    let gameState = "menu";
    const buttons = {
        start: {},
        retry: {},
        menu: {},
        resume: {}
    };
    let gateHealth = 100;
    let spawnRate = 2000;

    let wave = 1;
    let isWaveActive = false;
    let isSpawning = false;
    let waveMessageTimer = 180;

    let bossWarning = false;
    let bossWarningTimer = 0;

    const player = { x: canvas.width / 2, y: canvas.height - 80, size: 50 };
    const keys = { a: false, d: false };
    const bullets = [];
    const enemyBullets = [];
    let enemies = []; 
    let lastFireTime = 0;

    function startNewGame() {
        score = 0;
        wave = 1;
        gateHealth = 100;
        gateShield = 0;
        skillPoints = 0;
        activeSkillDuration = 0;
        activeSkillName = '';
        currentPlayer = students['1'];
        currentAmmo = currentPlayer.ammo;
        isReloading = false;
        clearInterval(reloadInterval);
        enemies = [];
        bullets.length = 0;
        enemyBullets.length = 0;
        isWaveActive = false;
        isSpawning = false;
        bossWarning = false;
        bossWarningTimer = 0;
        waveMessageTimer = 180;
        gameOverRecorded = false;
        // refresh leaderboard from server when starting a new game
        loadLeaderboard().catch(()=>{});
        gameState = "playing";
        menuMusic.pause();
        if (audioContext && audioContext.state === 'suspended') audioContext.resume().catch(()=>{});
        playMusic.currentTime = 0;
        playMusic.play().catch(() => {});
        startWave();
    }

    function returnToMainMenu() {
        gameState = "menu";
        playMusic.pause();
        menuMusic.currentTime = 0;
        menuMusic.play().catch(() => {});
    }

    setInterval(() => { if (skillPoints < 10) skillPoints += 0.1; }, 500);
    window.addEventListener('keydown', (e) => { 
        if (e.key === 'Escape') {

            if (gameState === "playing") {
                gameState = "paused";
            }
            else if (gameState === "paused") {
                gameState = "playing";
            }
        }
        if(e.key.toLowerCase() === 'a') keys.a = true; 
        if(e.key.toLowerCase() === 'd') keys.d = true; 
        if(e.key.toLowerCase() === 'r') startReload();
        if(e.key.toLowerCase() === 'e') {
            if (skillPoints >= currentPlayer.skillCost) {
                skillPoints -= currentPlayer.skillCost;
                activateSkill(currentPlayer.name);
            }
        }
        if(['1','2','3','4'].includes(e.key)) {
            if (Date.now() - lastSwapTime > SWAP_COOLDOWN) {
                currentPlayer = students[e.key];
                currentAmmo = currentPlayer.ammo;
                isReloading = false;
                clearInterval(reloadInterval);
                lastSwapTime = Date.now();
                activeSkillDuration = 0;
            }
        }
    });
    window.addEventListener('keyup', (e) => { if(e.key.toLowerCase() === 'a') keys.a = false; if(e.key.toLowerCase() === 'd') keys.d = false; });
    window.addEventListener('mousedown', () => isMouseDown = true);
    window.addEventListener('mouseup', () => isMouseDown = false);
    window.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        mouseX = e.clientX - rect.left;
        mouseY = e.clientY - rect.top;
    });

    canvas.addEventListener("click", (e) => {

        const x = e.offsetX;
        const y = e.offsetY;

        function inside(btn) {

            if (!btn.x) return false;

            return (
                x > btn.x &&
                x < btn.x + btn.w &&
                y > btn.y &&
                y < btn.y + btn.h
            );
        }

        if (
            gameState === "menu" &&
            inside(buttons.start)
        ) {
            startNewGame();
        }

        if (
            gameState === "paused" &&
            inside(buttons.resume)
        ) {
            gameState = "playing";
        }

        if (
            (gameState === "paused" ||
            gameState === "gameover") &&
            inside(buttons.retry)
        ) {
            startNewGame();
        }

        if (
            (gameState === "paused" ||
            gameState === "gameover") &&
            inside(buttons.menu)
        ) {
            returnToMainMenu();
        }
    });

    function activateSkill(name) {
        activeSkillDuration = 5000; 
        activeSkillName = name;
        if (name === 'Yuuka') gateShield += 50;
        if (name === 'Otogi') {
            let bestEnemy = null;
            let minScore = Infinity;
            enemies.forEach(e => {
                let dist = Math.hypot(e.x - mouseX, e.y - mouseY);
                let score = dist / (e.size * 2); 
                if (score < minScore) { minScore = score; bestEnemy = e; }
            });
            if (bestEnemy) bestEnemy.isMarked = true;
        }
    }

    function startReload() {
        if(isReloading) return;
        isReloading = true;
        if (currentPlayer.name === 'Hoshino') {
            reloadInterval = setInterval(() => {
                if(currentAmmo < currentPlayer.maxAmmo) currentAmmo++;
                else { clearInterval(reloadInterval); isReloading = false; }
            }, currentPlayer.reloadTime);
        } else {
            setTimeout(() => { currentAmmo = currentPlayer.maxAmmo; isReloading = false; }, currentPlayer.reloadTime);
        }
    }

    function fire() {
        if (!currentPlayer.auto && lastFireTime > 0) return; 
        if (isReloading) {
            if (currentPlayer.name === 'Hoshino') { clearInterval(reloadInterval); isReloading = false; }
            else return;
        }
        if (currentAmmo <= 0) { startReload(); return; }
        
        const now = Date.now();
        let fireRate = (activeSkillName === 'Hina') ? currentPlayer.fireRate / 2 : (activeSkillName === 'Otogi' ? currentPlayer.fireRate * 0.8 : currentPlayer.fireRate);
        let dmg = (activeSkillName === 'Otogi') ? currentPlayer.damage * 1.5 : currentPlayer.damage;
        
        if (now - lastFireTime < fireRate) return;
        
        // play fire SFX at full base volume (per-sound multipliers will adjust if needed)
        const volume = 1.0;

        playSound(
            currentPlayer.name.toLowerCase() + '_fire',
            volume
        );
        
        const pellets = (activeSkillName === 'Hina') ? currentPlayer.pellets * 3 : currentPlayer.pellets;
        for(let i = 0; i < pellets; i++) {
            const angle = Math.atan2(mouseY - player.y, mouseX - player.x) + (Math.random() - 0.5) * currentPlayer.spread;
            bullets.push({ 
                x: player.x, y: player.y, 
                dx: Math.cos(angle) * currentPlayer.bulletSpeed, 
                dy: Math.sin(angle) * currentPlayer.bulletSpeed,
                damage: dmg,
                isPiercing: (currentPlayer.name === 'Otogi'),
                isCircle: (currentPlayer.name === 'Hoshino'),
                hitList: [] 
            });
        }
        currentAmmo--; 
        lastFireTime = now;
    }

    function spawnEnemy() {
        const types = ['big', 'fast', 'shooter', 'tank'];
        const type = types[Math.floor(Math.random() * types.length)];
        const stats = { 
            'big': { hp: 5, ramDmg: 10, projDmg: 5, pts: 30, size: 60, speed: 2 },
            'fast': { hp: 3, ramDmg: 5, projDmg: 2, pts: 20, size: 30, speed: 4 },
            'shooter': { hp: 4, ramDmg: 5, projDmg: 3, pts: 15, size: 40, speed: 2 },
            'tank': { hp: 20, ramDmg: 20, projDmg: 8, pts: 50, size: 80, speed: 0.5 }
        };
        
        enemies.push({ 
            x: canvas.width + 50, y: Math.random() * (canvas.height - 200) + 50, 
            type: type, speed: stats[type].speed, 
            size: stats[type].size, hp: stats[type].hp, maxHp: stats[type].hp,
            ramDamage: stats[type].ramDmg, projDamage: stats[type].projDmg, points: stats[type].pts,
            isShooter: Math.random() > 0.5, 
            burstCount: 0, burstTimer: 0, flash: 0, isMarked: false, isBoss: false
        });

    }

    function startWave() {
        const currentWave = wave;
        isWaveActive = true;
        isSpawning = true;
        waveMessageTimer = 180;

        const enemyCount =
            Math.min(
                5 + (wave * 2),
                40
            );

        for (let i = 0; i < enemyCount; i++) {
            setTimeout(() => {
                if (gameState !== "playing" || wave !== currentWave) return;
                spawnEnemy();
            }, i * 500);
        }

        setTimeout(() => {
            if (gameState !== "playing" || wave !== currentWave) return;
            isSpawning = false;
        }, (enemyCount * 500) + 1000);

        if (wave % 5 === 0) {
            setTimeout(() => {
                if (gameState !== "playing" || wave !== currentWave) return;
                spawnBoss();
            }, (enemyCount * 500) + 1000);
        }
    }

    function spawnBoss() {
        bossWarning = true;
        bossWarningTimer = 180;
    
        // Set a fair HP based on wave
        const bossHp = 200 + (wave * 20);

        setTimeout(() => {
            enemies.push({
                x: canvas.width + 250,
                y: canvas.height / 2 - 125,
                name: "GOLIATH", // or your random name logic
                type: 'boss',
                speed: 0.3,
                size: 250,
                hp: bossHp,
                maxHp: bossHp,
                ramDamage: 50,
                projDamage: 10,
                points: 1000,
                isBoss: true,
                pattern: Math.random() > 0.5 ? 'artillery' : 'charger',
                burstTimer: 0,
                flash: 0,
                isMarked: false
            });
        }, 3000); 
    }

async function update() {
        // Player Movement
        if (gameState !== "playing") return;
        if (keys.a && player.x > 50) player.x -= 8;
        if (keys.d && player.x < canvas.width - 50) player.x += 8;
        if (isMouseDown) fire();
        else lastFireTime = 0;

        // Skills
        if (activeSkillDuration > 0) activeSkillDuration -= 16;
        else { activeSkillName = ''; enemies.forEach(e => e.isMarked = false); }

        // Bullet Logic
        for (let j = bullets.length - 1; j >= 0; j--) {
            let b = bullets[j];
            b.x += b.dx; b.y += b.dy;
            if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) { bullets.splice(j, 1); continue; }

            for (let i = enemies.length - 1; i >= 0; i--) {
                let e = enemies[i];
                if (b.hitList.includes(e)) continue;
                let ex = e.x + e.size / 2;
                let ey = e.y + e.size / 2;
                if (Math.hypot(b.x - ex, b.y - ey) < (e.size / 2) + 10) {
                    e.hp -= b.damage;
                    e.flash = 5;
                    b.hitList.push(e);
                    if (activeSkillName === 'Hoshino') {
                        enemies.forEach(expTarget => {
                            if (Math.hypot(ex - (expTarget.x + expTarget.size/2), ey - (expTarget.y + expTarget.size/2)) < 100) expTarget.hp -= 2;
                        });
                    }
                    if (!b.isPiercing) bullets.splice(j, 1);
                    if (e.hp > 0) {
                        playSound('enemy_hit');
                    }
                    if (e.hp <= 0) {
                        playSound('enemy_death');
                        score += e.points;
                        enemies.splice(i, 1);
                        if (isWaveActive && !isSpawning && enemies.length === 0) {
                            isWaveActive = false;
                            wave++;
                            setTimeout(() => { startWave(); }, 3000);
                        }
                        break;
                    }
                }
            }
        }

        // Enemy Logic
        for (let i = enemies.length - 1; i >= 0; i--) {
            let e = enemies[i];
            if (e.flash > 0) e.flash--;

            if (e.isBoss) {
                if (e.pattern === 'charger') {
                    e.x -= e.speed * 2;
                } else if (e.pattern === 'artillery') {
                    if (e.x > canvas.width * 0.6) e.x -= 1;
                    else {
                        e.burstTimer++;
                        if (e.burstTimer % 40 === 0) {
                            for(let a=0; a<3; a++) {
                                enemyBullets.push({ x: e.x, y: e.y + 50, dx: -4, dy: (a-1)*2, damage: e.projDamage });
                            }
                        }
                    }
                }
            } else {
                if (e.isShooter && e.x < canvas.width * 0.25) {
                    e.burstTimer++;
                    if (e.burstTimer % 60 === 0 && e.burstCount < 3) {
                        enemyBullets.push({ x: e.x, y: e.y, dx: -5, dy: 0, damage: e.projDamage });
                        e.burstCount++;
                    } else if (e.burstCount >= 3 && e.burstTimer > 300) e.burstCount = 0;
                } else { e.x -= e.speed; }
            }

            if (e.x < 50) {
                playSound('gate_hit');
                if (gateShield > 0) { gateShield -= e.ramDamage; if (gateShield < 0) { gateHealth += gateShield; gateShield = 0; } }
                else { gateHealth -= e.ramDamage; }
                enemies.splice(i, 1);
                if (isWaveActive && !isSpawning && enemies.length === 0) {
                    isWaveActive = false;
                    wave++;
                    setTimeout(() => { startWave(); }, 3000);
                }
            }
        }

        // Enemy Bullet Logic
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
            let b = enemyBullets[i];
            b.x += b.dx; b.y += b.dy;
            if (b.x < 50) {
                playSound('gate_hit');
                if (gateShield > 0) { gateShield -= b.damage; if (gateShield < 0) { gateHealth += gateShield; gateShield = 0; } }
                else { gateHealth -= b.damage; }
                enemyBullets.splice(i, 1);
            }
        }
        
        // Game Over Check
        if (gateHealth <= 0) {
            gameState = "gameover";
            if (!gameOverRecorded) {
                const playerName = prompt("Enter your name for the leaderboard");
                if (playerName) {
                    await saveScore(playerName, score, wave);
                    await loadLeaderboard();
                }
                gameOverRecorded = true;
            }
        }
    }

    function gameLoop() {
        if (gameState === "menu") {
            if (menuBgImage.complete && menuBgImage.naturalWidth) {
                ctx.drawImage(menuBgImage, 0, 0, canvas.width, canvas.height);
            } else {
                ctx.fillStyle = "#111";
                ctx.fillRect(0,0,canvas.width,canvas.height);
            }

            if (menuMusic.paused) {
                menuMusic.play().catch(() => {});
            }

            ctx.fillStyle = "#00d4ff";
            ctx.font = "bold 60px Arial";
            ctx.textAlign = "center";
            ctx.textBaseline = 'middle';

            // outline (white) then fill for title
            ctx.lineWidth = 8;
            ctx.strokeStyle = 'white';
            ctx.strokeText(
                "SCHALE",
                canvas.width/2,
                150
            );
            ctx.fillText(
                "SCHALE",
                canvas.width/2,
                150
            );

            ctx.strokeText(
                "DEFENSE",
                canvas.width/2,
                230
            );
            ctx.fillText(
                "DEFENSE",
                canvas.width/2,
                230
            );
            buttons.start = {
                x: canvas.width/2 - 100,
                y: 350,
                w: 200,
                h: 60
            };
            ctx.fillStyle = "#3498db";
            ctx.fillRect(
                buttons.start.x,
                buttons.start.y,
                buttons.start.w,
                buttons.start.h
            );
            ctx.fillStyle = "white";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(
                "START",
                canvas.width/2,
                buttons.start.y + buttons.start.h / 2
            );
            drawSkillPanel(40, canvas.height/2 - 110, 520, 220);
            drawLeaderboard(canvas.width - 360, 140, 360, 360);
            requestAnimationFrame(gameLoop);
            return;
        }

        if (gameState === "paused") {

            ctx.fillStyle = "rgba(0,0,0,0.7)";
            ctx.fillRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            ctx.fillStyle = "white";
            ctx.font = "bold 60px Arial";

            ctx.fillText(
                "PAUSED",
                canvas.width/2,
                180
            );

            buttons.resume = {
                x: canvas.width/2 - 100,
                y: 280,
                w: 200,
                h: 60
            };

            buttons.retry = {
                x: canvas.width/2 - 100,
                y: 370,
                w: 200,
                h: 60
            };

            buttons.menu = {
                x: canvas.width/2 - 100,
                y: 460,
                w: 200,
                h: 60
            };

            ctx.fillStyle = "#2ecc71";
            ctx.fillRect(
                buttons.resume.x,
                buttons.resume.y,
                200,
                60
            );

            ctx.fillStyle = "#f39c12";
            ctx.fillRect(
            buttons.retry.x,
                buttons.retry.y,
                200,
                60
            );

            ctx.fillStyle = "#e74c3c";
            ctx.fillRect(
                buttons.menu.x,
                buttons.menu.y,
                200,
                60
            );

            ctx.fillStyle = "white";

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText("Resume", canvas.width/2, buttons.resume.y + buttons.resume.h / 2);
            ctx.fillText("Restart", canvas.width/2, buttons.retry.y + buttons.retry.h / 2);
            ctx.fillText("Menu", canvas.width/2, buttons.menu.y + buttons.menu.h / 2);
            drawSkillPanel(40, canvas.height/2 - 110, 520, 220);
            drawLeaderboard(canvas.width - 360, 140, 360, 360, 'Top Scores');
            requestAnimationFrame(gameLoop);
            return;
        }

        if (gameState === "gameover") {

            ctx.fillStyle = "rgba(0,0,0,0.85)";
            ctx.fillRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            ctx.fillStyle = "red";
            ctx.font = "bold 70px Arial";

            ctx.fillText(
                "MISSION FAILED",
                canvas.width/2,
                180
            );

            ctx.fillStyle = "white";
            ctx.font = "40px Arial";

            ctx.fillText(
                `Score: ${score}`,
                canvas.width/2,
                260
            );

            buttons.retry = {
                x: canvas.width/2 - 100,
                y: 350,
                w: 200,
                h: 60
            };

            buttons.menu = {
                x: canvas.width/2 - 100,
                y: 440,
                w: 200,
                h: 60
            };

            ctx.fillStyle = "#f39c12";
            ctx.fillRect(
                buttons.retry.x,
                buttons.retry.y,
                200,
                60
            );

            ctx.fillStyle = "#3498db";
            ctx.fillRect(
                buttons.menu.x,
            buttons.menu.y,
                200,
                60
            );

            ctx.fillStyle = "white";

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(
                "Try Again",
                canvas.width/2,
                buttons.retry.y + buttons.retry.h / 2
            );

            ctx.fillText(
                "Main Menu",
                canvas.width/2,
                buttons.menu.y + buttons.menu.h / 2
            );
            requestAnimationFrame(gameLoop);
            return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'white'; ctx.font = '20px Arial'; ctx.textAlign = 'left';
        ctx.fillText(`Score: ${score}`, 20, 30);
        ctx.fillText(`Wave: ${wave}`, 20, 120);
        ctx.fillStyle = '#333'; ctx.fillRect(20, 45, 300, 20);
        ctx.fillStyle = gateShield > 0 ? '#00d4ff' : 'green';
        ctx.fillRect(20, 45, 300 * (Math.max(0, gateHealth + gateShield / 2) / 100), 20);
        for (let i = 0; i < 10; i++) {
            ctx.fillStyle = skillPoints >= (i + 1) ? '#f1c40f' : '#333';
            ctx.fillRect(20 + (i * 31), 75, 28, 15);
            ctx.strokeStyle = 'white'; ctx.strokeRect(20 + (i * 31), 75, 28, 15);
        }
        ctx.fillStyle = '#00d4ff'; ctx.fillRect(player.x - 25, player.y - 25, 50, 50);
        const timeSinceSwap = Date.now() - lastSwapTime;
        if (timeSinceSwap < SWAP_COOLDOWN) {
            ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 3;
            ctx.beginPath();
            let progress = timeSinceSwap / SWAP_COOLDOWN;
            ctx.arc(player.x, player.y - 85, 10, -Math.PI / 2, -Math.PI / 2 + (2 * Math.PI * progress));
            ctx.stroke();
        }
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';

        let ammoStatus = isReloading ? "RELOADING" : `${currentAmmo}/${currentPlayer.maxAmmo}`;

        ctx.fillText(currentPlayer.name, player.x, player.y - 50);
        ctx.fillText(ammoStatus, player.x, player.y - 30);

        if (waveMessageTimer > 0) {
            waveMessageTimer--;
            ctx.fillStyle = 'yellow';
            ctx.font = 'bold 60px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(
                `WAVE ${wave}`,
                canvas.width / 2,
                120
            );
        }

        if (bossWarning) {
            bossWarningTimer--;
            ctx.fillStyle = 'red';
            ctx.font = 'bold 70px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(
                '⚠ WARNING: BOSS INCOMING ⚠',
                canvas.width / 2,
                canvas.height / 2
            );
            if (bossWarningTimer <= 0) {
                bossWarning = false;
            }
        }

        enemies.forEach(e => {
            if (e.isBoss) {
                ctx.fillStyle = e.flash > 0 ? 'white' : '#e67e22';
                ctx.fillRect(e.x, e.y, e.size, e.size);
                ctx.fillStyle = 'white'; ctx.font = 'bold 28px Arial';
                ctx.fillText(
                    e.name,
                    e.x + e.size / 2,
                    e.y - 20
                );
            } else {
                ctx.fillStyle = e.isMarked ? 'yellow' : (e.flash > 0 ? 'white' : (e.type === 'tank' ? '#2f3542' : (e.type === 'big' ? '#ff9f43' : (e.type === 'fast' ? '#5f27cd' : '#ff4757'))));
                ctx.fillRect(e.x, e.y, e.size, e.size);
            }

            if (e.isMarked) {
                ctx.strokeStyle = 'yellow'; ctx.lineWidth = 3;
                let centerX = e.x + e.size / 2;
                let centerY = e.y + e.size / 2;
                ctx.beginPath(); ctx.arc(centerX, centerY, e.size / 2 + 5, 0, Math.PI * 2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(centerX - 10, centerY); ctx.lineTo(centerX + 10, centerY);
                ctx.moveTo(centerX, centerY - 10); ctx.lineTo(centerX, centerY + 10); ctx.stroke();
            }
            
            // REPLACE WITH THIS
            if (e.isBoss) {
            // Boss specific bar (thicker)
                ctx.fillStyle = '#333';
                ctx.fillRect(e.x, e.y - 25, e.size, 20);
                ctx.fillStyle = '#e74c3c';
                ctx.fillRect(e.x, e.y - 25, e.size * (Math.max(0, e.hp) / e.maxHp), 20);
            } else {
            // Normal enemy bar
                ctx.fillStyle = 'red';
                ctx.fillRect(e.x, e.y - 10, e.size * (Math.max(0, e.hp) / e.maxHp), 5);
            }
        });

        bullets.forEach(b => {
            ctx.fillStyle = '#ffffff';
            if (b.isCircle) { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); }
            else { ctx.fillRect(b.x, b.y, 5, 5); }
        });

        ctx.fillStyle = '#ff0000'; enemyBullets.forEach(b => ctx.fillRect(b.x, b.y, 8, 8));

        update();
        requestAnimationFrame(gameLoop);
    }
    // initial leaderboard load
    loadLeaderboard().catch(()=>{});
    gameLoop();
});
