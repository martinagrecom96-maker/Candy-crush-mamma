let rows = 8, cols = 8;

let board = [];

let candies = ['🍕', '🌭', '🍟', '🍔', '🍨', '🍪'];

let special = '💖', kiss = '😘', ice = '🧊';

let selected = null;

let score = 0, highScore = 0, timeLeft = 60;

let level = 1, gameOver = false, isAnimating = false, cellSize;

let particles = [], floatingTexts = [], trail = [];

let comboText = "", comboTimer = 0, shakeAmount = 0;

let showTutorial = true;

let musicEnabled = false, osc, env;

let scale = [261.63, 329.63, 392.00, 523.25];

let lastMoveTime = 0, hint = null;

function setup() {

  let canvasWidth = min(windowWidth, 400);

  cellSize = canvasWidth / cols;

  createCanvas(canvasWidth, min(windowHeight, 700));

  highScore = getItem('ermelinda_record') ? parseInt(getItem('ermelinda_record')) : 0;

  // Inizializzazione Audio

  osc = new p5.Oscillator('sine');

  env = new p5.Envelope();

  env.setADSR(0.05, 0.1, 0.2, 0.2);

  env.setRange(0.4, 0);

  initBoard();

  

  // Timer di gioco

  setInterval(() => {

    if (!gameOver && !showTutorial && timeLeft > 0) timeLeft--;

    else if (timeLeft === 0 && !gameOver) endGame();

  }, 1000);

}

function initBoard() {

  for (let r = 0; r < rows; r++) {

    board[r] = [];

    for (let c = 0; c < cols; c++) {

      let type;

      do { 

        type = random(candies); 

      } while ((c >= 2 && board[r][c-1].type === type && board[r][c-2].type === type) ||

               (r >= 2 && board[r-1][c].type === type && board[r-2][c].type === type));

      let frozen = (level >= 3 && random() < 0.15);

      board[r][c] = { type: type, y: r * cellSize, targetY: r * cellSize, frozen: frozen };

    }

  }

}

function draw() {

  background('#FFF9F0');

  if (shakeAmount > 0) {

    translate(random(-shakeAmount, shakeAmount), random(-shakeAmount, shakeAmount));

    shakeAmount *= 0.9;

  }

  drawHeader();

  push();

  let gridOffset = 165;

  translate(0, gridOffset);

  // Suggerimento (Hint)

  if (!isAnimating && !gameOver && !showTutorial && millis() - lastMoveTime > 5000) {

    if (!hint) hint = findPossibleMove();

  } else { hint = null; }

  drawGrid();

  updatePhysics();

  drawTrail();

  drawParticles();

  drawFloatingTexts();

  if (comboText !== "" && comboTimer > 0) {

    textAlign(CENTER); textSize(28); textStyle(BOLD); fill(216, 27, 96, comboTimer * 5);

    text(comboText, width/2, height/3); comboTimer--;

  }

  pop();

  if (!gameOver && !isAnimating && !showTutorial) {

    checkMatches();

    checkLevelUp();

  }

  if (showTutorial) drawTutorialScreen();

  if (gameOver) showGameOver();

  if (musicEnabled && frameCount % 60 === 0) playNote();

}

function drawHeader() {

  textAlign(CENTER); noStroke();

  fill('#E67E22'); textSize(22); textStyle(BOLD);

  text("CANDY CRUSH DI ERMELINDA ❤️", width/2, 35);

  

  fill(255); stroke('#D81B60'); strokeWeight(3);

  rect(width * 0.2, 50, width * 0.6, 45, 12);

  noStroke(); fill('#D81B60'); textSize(28);

  text(score, width/2, 83);

  

  fill(80); textSize(14); textStyle(BOLD);

  text("LIVELLO: " + level, width * 0.18, 118);

  text("RECORD: " + highScore, width * 0.5, 118);

  text("⏳ " + timeLeft + "s", width * 0.82, 118);

  let target = level === 1 ? 1000 : 1000 + (level - 1) * 1500;

  let prev = level === 1 ? 0 : 1000 + (level - 2) * 1500;

  let progress = map(score, prev, target, 0, width * 0.8, true);

  fill(230); rect(width * 0.1, 125, width * 0.8, 10, 5);

  fill('#FFD700'); rect(width * 0.1, 125, progress, 10, 5);

  fill(musicEnabled ? '#4CAF50' : '#999');

  rect(width/2 - 50, 142, 100, 18, 9);

  fill(255); textSize(10); text(musicEnabled ? "AUDIO ON" : "AUDIO OFF", width/2, 155);

}

function drawGrid() {

  for (let r = 0; r < rows; r++) {

    for (let c = 0; c < cols; c++) {

      let p = board[r][c];

      fill(255, 250); stroke('#FAD7A0'); strokeWeight(1);

      rect(c * cellSize, r * cellSize, cellSize, cellSize, 4);

      if (p.frozen) {

        fill(173, 216, 230, 180);

        rect(c * cellSize + 5, r * cellSize + 5, cellSize - 10, cellSize - 10, 8);

        textSize(cellSize * 0.3); text("🧊", c * cellSize + cellSize/2, r * cellSize + cellSize/2);

      }

      if (p.type) {

        let s = (hint && ((r === hint.r1 && c === hint.c1) || (r === hint.r2 && c === hint.c2))) ? sin(frameCount * 0.2) * 8 : 0;

        textSize(cellSize * 0.65 + s); textAlign(CENTER, CENTER);

        if (p.frozen) fill(255, 150); else fill(0);

        text(p.type, c * cellSize + cellSize/2, p.y + cellSize/2);

      }

      if (selected && selected.r === r && selected.c === c) {

        noFill(); stroke('#D81B60'); strokeWeight(4);

        rect(c * cellSize + 2, r * cellSize + 2, cellSize - 4, cellSize - 4, 4);

      }

    }

  }

}

function updatePhysics() {

  isAnimating = false;

  for (let r = 0; r < rows; r++) {

    for (let c = 0; c < cols; c++) {

      let p = board[r][c];

      if (abs(p.y - p.targetY) > 0.5) { 

        p.y = lerp(p.y, p.targetY, 0.2); 

        isAnimating = true; 

      } else { 

        p.y = p.targetY; 

      }

    }

  }

}

function mouseDragged() {

  if (!showTutorial && !gameOver && !isAnimating) {

    trail.push({x: mouseX, y: mouseY - 165, alpha: 255});

  }

}

function drawTrail() {

  for (let i = trail.length - 1; i >= 0; i--) {

    let t = trail[i];

    noStroke(); fill(255, 215, 0, t.alpha);

    ellipse(t.x, t.y, 8);

    t.alpha -= 15;

    if (t.alpha <= 0) trail.splice(i, 1);

  }

}

function mousePressed() {

  if (showTutorial) {

    if (mouseY > height * 0.75 && mouseY < height * 0.75 + 50) {

      showTutorial = false;

      if (typeof userStartAudio === 'function') userStartAudio();

    }

    return;

  }

  if (mouseY > 140 && mouseY < 165 && mouseX > width/2-50 && mouseX < width/2+50) {

    musicEnabled = !musicEnabled;

    if (musicEnabled) osc.start(); else osc.stop();

    return;

  }

  if (gameOver) { restart(); return; }

  if (isAnimating) return;

  let gridOffset = 165;

  let c = floor(mouseX / cellSize);

  let r = floor((mouseY - gridOffset) / cellSize);

  

  if (r >= 0 && r < rows && c >= 0 && c < cols) {

    if (board[r][c].frozen) {

      shakeAmount = 2;

      return;

    }

    lastMoveTime = millis();

    if (selected && abs(selected.r - r) + abs(selected.c - c) === 1) {

      swapCandies(selected.r, selected.c, r, c);

      selected = null;

    } else { selected = { r, c }; }

  }

}

function swapCandies(r1, c1, r2, c2) {

  let t1 = board[r1][c1].type, t2 = board[r2][c2].type;

  board[r1][c1].type = t2; board[r2][c2].type = t1;

  

  if (t1 === special || t2 === special) {

    shakeAmount = 10;

    setTimeout(() => activateHeart(r2, c2), 100);

    return;

  }

  if (t1 === kiss || t2 === kiss) {

    shakeAmount = 8;

    setTimeout(() => activateKiss(r2, c2), 100);

    return;

  }

  if (!hasAnyMatch()) {

    setTimeout(() => { 

      board[r1][c1].type = t1; 

      board[r2][c2].type = t2; 

    }, 300);

  }

}

function activateHeart(r, c) {

  comboText = "BOOM AMORE! 💖"; comboTimer = 60;

  addScore(400, width/2, height/2);

  for (let i = 0; i < cols; i++) {

    breakIce(r, i);

    createParticles(i * cellSize + cellSize/2, r * cellSize + cellSize/2, 5, '#FF69B4');

    board[r][i].type = null;

  }

  for (let i = 0; i < rows; i++) {

    breakIce(i, c);

    createParticles(c * cellSize + cellSize/2, i * cellSize + cellSize/2, 5, '#FF69B4');

    board[i][c].type = null;

  }

  setTimeout(fillGaps, 200);

}

function activateKiss(r, c) {

  comboText = "MILLE BACI! 😘"; comboTimer = 60;

  let type = random(candies); addScore(500, width/2, height/2);

  for(let i=0; i<12; i++) {

    let rr = floor(random(rows)), rc = floor(random(cols));

    breakIce(rr, rc);

    board[rr][rc].type = type;

    createParticles(rc * cellSize + cellSize/2, rr * cellSize + cellSize/2, 3, '#FF1493');

  }

  board[r][c].type = null;

  setTimeout(fillGaps, 200);

}

function breakIce(r, c) {

  if (board[r][c].frozen) {

    board[r][c].frozen = false;

    createParticles(c * cellSize + cellSize/2, r * cellSize + cellSize/2, 8, '#ADD8E6');

    addScore(50, c * cellSize + cellSize/2, r * cellSize);

  }

}

function checkMatches() {

  let toRemove = new Set(), specials = [];

  // Righe

  for (let r = 0; r < rows; r++) {

    let count = 1;

    for (let c = 0; c < cols; c++) {

      if (c < cols - 1 && board[r][c].type === board[r][c+1].type && board[r][c].type && !isSpec(board[r][c].type)) count++;

      else {

        if (count >= 3) {

          for (let i = 0; i < count; i++) toRemove.add(`${r},${c-i}`);

          if (count >= 4) specials.push({r, c: c - floor(count/2), t: (level>=2 && random()>0.4)?kiss:special});

        }

        count = 1;

      }

    }

  }

  // Colonne

  for (let c = 0; c < cols; c++) {

    let count = 1;

    for (let r = 0; r < rows; r++) {

      if (r < rows - 1 && board[r][c].type === board[r+1][c].type && board[r][c].type && !isSpec(board[r][c].type)) count++;

      else {

        if (count >= 3) {

          for (let i = 0; i < count; i++) toRemove.add(`${r-i},${c}`);

          if (count >= 4) specials.push({r: r - floor(count/2), c, t: (level>=2 && random()>0.4)?kiss:special});

        }

        count = 1;

      }

    }

  }

  

  if (toRemove.size > 0) {

    if (musicEnabled) playNote();

    addScore(toRemove.size * 20, width/2, 50);

    toRemove.forEach(p => {

      let [r,c] = p.split(',').map(Number);

      if (r > 0) breakIce(r-1, c); if (r < rows-1) breakIce(r+1, c);

      if (c > 0) breakIce(r, c-1); if (c < cols-1) breakIce(r, c+1);

      board[r][c].type = null;

    });

    specials.forEach(s => board[s.r][s.c].type = s.t);

    fillGaps();

  }

}

function isSpec(t) { return t === special || t === kiss; }

function fillGaps() {

  for (let c = 0; c < cols; c++) {

    let empty = 0;

    for (let r = rows - 1; r >= 0; r--) {

      if (!board[r][c].type) empty++;

      else if (empty > 0) {

        board[r+empty][c].type = board[r][c].type;

        board[r+empty][c].frozen = board[r][c].frozen;

        board[r+empty][c].targetY = (r+empty) * cellSize;

        board[r][c].type = null;

        board[r][c].frozen = false;

      }

    }

    for (let i = 0; i < empty; i++) {

      board[i][c].type = (level >= 2 && random() < 0.05) ? kiss : random(candies);

      board[i][c].frozen = (level >= 3 && random() < 0.1);

      board[i][c].y = -cellSize * (empty - i);

      board[i][c].targetY = i * cellSize;

    }

  }

}

function checkLevelUp() {

  let target = level === 1 ? 1000 : 1000 + (level - 1) * 1500;

  if (score >= target) {

    level++; timeLeft += 30;

    comboText = "LIVELLO " + level + "! 🚀"; comboTimer = 90;

    shakeAmount = 15;

  }

}

function addScore(p, x, y) { score += p; floatingTexts.push({ x, y, val: "+" + p, alpha: 255 }); }

function drawFloatingTexts() {

  for (let i = floatingTexts.length-1; i>=0; i--) {

    let f = floatingTexts[i]; fill(216, 27, 96, f.alpha); textAlign(CENTER); textSize(24);

    text(f.val, f.x, f.y); f.y -= 2; f.alpha -= 5; if(f.alpha<0) floatingTexts.splice(i,1);

  }

}

function hasAnyMatch() {

  for (let r = 0; r < rows; r++) {

    for (let c = 0; c < cols; c++) {

      let t = board[r][c].type; if (!t || isSpec(t)) continue;

      if (c < cols - 2 && board[r][c+1].type === t && board[r][c+2].type === t) return true;

      if (r < rows - 2 && board[r+1][c].type === t && board[r+2][c].type === t) return true;

    }

  }

  return false;

}

function findPossibleMove() {

  for (let r = 0; r < rows; r++) {

    for (let c = 0; c < cols; c++) {

      if (board[r][c].frozen) continue;

      if (c < cols - 1 && !board[r][c+1].frozen && canMatch(r, c, r, c + 1)) return {r1: r, c1: c, r2: r, c2: c + 1};

      if (r < rows - 1 && !board[r+1][c].frozen && canMatch(r, c, r + 1, c)) return {r1: r, c1: c, r2: r + 1, c2: c};

    }

  }

  return null;

}

function canMatch(r1, c1, r2, c2) {

  let t1 = board[r1][c1].type, t2 = board[r2][c2].type;

  if (isSpec(t1) || isSpec(t2)) return true;

  board[r1][c1].type = t2; board[r2][c2].type = t1;

  let res = hasAnyMatch();

  board[r1][c1].type = t1; board[r2][c2].type = t2;

  return res;

}

function createParticles(x, y, count, col) {

  for (let i = 0; i < count; i++) {

    particles.push({ x, y, vx: random(-3, 3), vy: random(-3, 3), alpha: 255, col });

  }

}

function drawParticles() {

  for (let i = particles.length - 1; i >= 0; i--) {

    let p = particles[i];

    fill(p.col); noStroke(); ellipse(p.x, p.y, 6);

    p.x += p.vx; p.y += p.vy; p.alpha -= 10;

    if (p.alpha < 0) particles.splice(i, 1);

  }

}

function playNote() { osc.freq(random(scale)); env.play(osc); }

function drawTutorialScreen() {

  fill(0, 230); rect(0, 0, width, height);

  fill(255); rect(25, 40, width-50, 520, 20);

  textAlign(CENTER); fill('#D81B60'); textSize(22); textStyle(BOLD);

  text("ISTRUZIONI DI GIOCO", width/2, 80);

  textAlign(LEFT); fill(50); textSize(15); textStyle(NORMAL);

  let msg = "1. TRASCINA i cibi (3 UGUALI).\n\n" +

            "2. LIVELLO 2: Arriva a 1000 punti.\n\n" +

            "3. LIVELLO 3+: Attenta al GHIACCIO 🧊!\n" +

            "   Non puoi muoverlo, devi romperlo\n   facendo match vicini.\n\n" +

            "4. POTERI:\n" +

            "   💖 CUORE: Esplosione riga/colonna.\n" +

            "   😘 BACIO: Trasforma 12 pezzi.";

  text(msg, 45, 120, width-90);

  textAlign(CENTER);

  fill('#4CAF50'); rect(width * 0.25, height * 0.75, width * 0.5, 45, 22);

  fill(255); textStyle(BOLD); text("GIOCA ORA", width/2, height * 0.75 + 28);

}

function showGameOver() {

  fill(0, 220); rect(0, 0, width, height);

  fill(255); rect(width * 0.1, height * 0.35, width * 0.8, 180, 20);

  textAlign(CENTER); fill('#D81B60'); textSize(24); text("TEMPO FINITO!", width/2, height * 0.42);

  fill(0); textSize(18); text("Punti: " + score, width/2, height * 0.49);

  text("Record: " + highScore, width/2, height * 0.54);

  textSize(13); text("Tocca per riprovare", width/2, height * 0.6);

}

function endGame() {

  gameOver = true;

  if (score > highScore) { 

    highScore = score; 

    storeItem('ermelinda_record', highScore); 

  }

}

function restart() { 

  score = 0; timeLeft = 60; level = 1; gameOver = false; 

  initBoard(); lastMoveTime = millis(); 

}

