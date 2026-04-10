const namesInput = document.getElementById('namesInput');
const loadBtn = document.getElementById('loadBtn');
const sampleBtn = document.getElementById('sampleBtn');
const spinBtn = document.getElementById('spinBtn');
const resetBtn = document.getElementById('resetBtn');
const musicBtn = document.getElementById('musicBtn');
const soundBtn = document.getElementById('soundBtn');
const streamerBtn = document.getElementById('streamerBtn');
const overlayBtn = document.getElementById('overlayBtn');
const spinSecondsInput = document.getElementById('spinSeconds');
const winnerCountInput = document.getElementById('winnerCount');
const loadedPill = document.getElementById('loadedPill');
const remainingCount = document.getElementById('remainingCount');
const selectedCount = document.getElementById('selectedCount');
const winnersPill = document.getElementById('winnersPill');
const winnerList = document.getElementById('winnerList');
const countdownText = document.getElementById('countdownText');
const statusBox = document.getElementById('statusBox');
const wheelWrap = document.getElementById('wheelWrap');
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const streamerReveal = document.getElementById('streamerReveal');
const revealName = document.getElementById('revealName');
const revealRank = document.getElementById('revealRank');
const closeRevealBtn = document.getElementById('closeRevealBtn');
const podium1 = document.getElementById('podium1');
const podium2 = document.getElementById('podium2');
const podium3 = document.getElementById('podium3');
const podium = document.getElementById('podium');

let participants = [];
let winners = [];
let isSpinning = false;
let currentRotation = 0;
let streamerMode = false;
let soundOn = true;
let musicOn = false;
let audioCtx = null;
let musicTimer = null;
let spinNodes = [];
let countdownTimer = null;

const palette = [
  ['#ff5faf', '#ff9fda'],
  ['#67c8ff', '#9ce7ff'],
  ['#7c7cff', '#b0b4ff'],
  ['#ff8ad8', '#ffc0ec'],
  ['#69d8ff', '#bbf0ff'],
  ['#ffa3c7', '#ffd4e8']
];

function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function parseNames(raw) {
  return [...new Set(raw.split(/[\n,]+/g).map(v => v.trim()).filter(Boolean))];
}

function updateCounts() {
  loadedPill.textContent = `${participants.length + winners.length} loaded`;
  remainingCount.textContent = participants.length;
  selectedCount.textContent = winners.length;
  winnersPill.textContent = `${winners.length} selected`;
}

function setStatus(text) {
  statusBox.textContent = text;
}

function loadNames() {
  participants = parseNames(namesInput.value);
  winners = [];
  currentRotation = 0;
  wheelWrap.style.transform = 'rotate(0deg)';
  renderWinners();
  updatePodium();
  updateCounts();
  drawWheel();
  setStatus(participants.length ? `Loaded ${participants.length} participants.` : 'No names loaded yet.');
  saveOverlay("", "");
}

function sampleNames() {
  namesInput.value = `Sofia
Mia
Luna
Ava
Emma
Olivia
Chloe
Ella
Zoey
Lily
Amelia
Harper`;
  loadNames();
}

function resetAll() {
  stopSpinSound();
  stopMusic();
  clearCountdown();
  participants = [];
  winners = [];
  isSpinning = false;
  currentRotation = 0;
  namesInput.value = '';
  wheelWrap.style.transform = 'rotate(0deg)';
  renderWinners();
  updatePodium();
  updateCounts();
  drawWheel();
  countdownText.textContent = 'Ready';
  setStatus('Reset complete.');
  saveOverlay("", "");
}

function renderWinners() {
  winnerList.innerHTML = '';
  winners.forEach((winner, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<strong>#${i + 1}</strong> — ${escapeHtml(winner)}`;
    winnerList.appendChild(li);
  });
}

function updatePodium() {
  const a = winners[0] || '—';
  const b = winners[1] || '—';
  const c = winners[2] || '—';
  podium1.textContent = a;
  podium2.textContent = b;
  podium3.textContent = c;

  const slots = podium.querySelectorAll('.podium-slot');
  slots.forEach(s => s.classList.remove('show'));
  if (winners[1]) slots[0].classList.add('show');
  if (winners[0]) slots[1].classList.add('show');
  if (winners[2]) slots[2].classList.add('show');
}

function escapeHtml(text) {
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'", '&#039;');
}

function drawWheel() {
  const size = canvas.width;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.48;
  ctx.clearRect(0, 0, size, size);

  if (!participants.length) {
    const grad = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.28, radius * 0.1, cx, cy, radius);
    grad.addColorStop(0, '#ffd1ea');
    grad.addColorStop(0.55, '#9ce5ff');
    grad.addColorStop(1, '#6588ff');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.94)';
    ctx.font = '800 54px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('SOFIA', cx, cy - 10);
    ctx.font = '700 32px Arial';
    ctx.fillText('GIVEAWAYS', cx, cy + 36);
    return;
  }

  const anglePer = (Math.PI * 2) / participants.length;

  for (let i = 0; i < participants.length; i++) {
    const start = i * anglePer - Math.PI / 2;
    const end = start + anglePer;
    const [c1, c2] = palette[i % palette.length];
    const grad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
    grad.addColorStop(0, c2);
    grad.addColorStop(0.45, c1);
    grad.addColorStop(1, shadeColor(c1, -22));

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();
    ctx.clip();
    const gx = cx + Math.cos((start + end) / 2 - 0.7) * radius * 0.45;
    const gy = cy + Math.sin((start + end) / 2 - 0.7) * radius * 0.45;
    const gloss = ctx.createRadialGradient(gx, gy, radius * 0.03, gx, gy, radius);
    gloss.addColorStop(0, 'rgba(255,255,255,.38)');
    gloss.addColorStop(0.32, 'rgba(255,255,255,.14)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius * 0.985, start, end);
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,.48)';
    ctx.stroke();

    drawLabel(participants[i], cx, cy, radius, start + anglePer / 2, anglePer);
  }
}

function drawLabel(text, cx, cy, radius, angle, sliceAngle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  const maxChars = sliceAngle < 0.35 ? 10 : sliceAngle < 0.55 ? 14 : 18;
  const label = text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
  const fontSize = Math.max(18, Math.min(34, radius * 0.07, (sliceAngle * radius * 0.62) / Math.max(label.length * 0.5, 1)));
  ctx.font = `700 ${fontSize}px Arial`;
  ctx.shadowColor = 'rgba(60,35,128,.45)';
  ctx.shadowBlur = 8;
  ctx.fillText(label, radius * 0.82, 10);
  ctx.restore();
}

function shadeColor(hex, amt) {
  const c = hex.replace('#', '');
  const num = parseInt(c, 16);
  let r = (num >> 16) + amt;
  let g = ((num >> 8) & 0x00FF) + amt;
  let b = (num & 0x0000FF) + amt;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `rgb(${r}, ${g}, ${b})`;
}

function clearCountdown() {
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = null;
}

function startCountdown(seconds) {
  clearCountdown();
  let left = seconds;
  countdownText.textContent = `${left}s`;
  countdownTimer = setInterval(() => {
    left--;
    if (left > 0) countdownText.textContent = `${left}s`;
    else {
      clearCountdown();
      countdownText.textContent = 'Winner!';
    }
  }, 1000);
}

function getWinnerIndex(rotationDeg) {
  if (!participants.length) return -1;
  const normalized = ((rotationDeg % 360) + 360) % 360;
  const anglePer = 360 / participants.length;
  return Math.floor(((360 - normalized) % 360) / anglePer) % participants.length;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

async function spinAndPick() {
  if (isSpinning) return;
  if (!participants.length) {
    setStatus('Please load participants first.');
    return;
  }

  isSpinning = true;
  spinBtn.disabled = true;
  const draws = Math.min(Math.max(1, parseInt(winnerCountInput.value || '1', 10)), participants.length);

  for (let i = 0; i < draws; i++) {
    const seconds = Math.max(5, Math.min(30, parseInt(spinSecondsInput.value || '12', 10)));
    startCountdown(seconds);
    setStatus(`Spinning for winner ${i + 1}...`);
    await spinOnce(seconds);

    const winnerIndex = getWinnerIndex(currentRotation);
    const winnerName = participants[winnerIndex];
    winners.push(winnerName);
    participants.splice(winnerIndex, 1);

    renderWinners();
    updatePodium();
    updateCounts();
    drawWheel();
    playWinSound();
    burstConfetti();

    const rank = `Winner #${winners.length}`;
    saveOverlay(winnerName, rank);
    countdownText.textContent = winnerName;
    setStatus(`${winnerName} selected as ${rank}.`);

    if (streamerMode) {
      showReveal(winnerName, rank);
      await wait(2200);
    } else {
      await wait(1200);
    }
  }

  isSpinning = false;
  spinBtn.disabled = false;
  setStatus('Draw complete.');
}

function spinOnce(seconds) {
  return new Promise(resolve => {
    const duration = seconds * 1000;
    const start = performance.now();
    const startRot = currentRotation;
    const spins = 8 + Math.floor(Math.random() * 5);
    const finalOffset = Math.random() * 360;
    const target = startRot + spins * 360 + finalOffset;

    playSpinSound();

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      currentRotation = startRot + (target - startRot) * easeOutCubic(t);
      wheelWrap.style.transform = `rotate(${currentRotation}deg)`;
      if (t < 1) requestAnimationFrame(frame);
      else {
        stopSpinSound();
        resolve();
      }
    }
    requestAnimationFrame(frame);
  });
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

function showReveal(name, rank) {
  revealName.textContent = name;
  revealRank.textContent = rank;
  streamerReveal.classList.remove('hidden');
}

function hideReveal() {
  streamerReveal.classList.add('hidden');
}

function saveOverlay(name, meta) {
  localStorage.setItem('sofiaGiveawaysOverlay', JSON.stringify({ name, meta }));
}

function openOverlay() {
  window.open('overlay.html', '_blank', 'width=1280,height=720');
}

function playTone(freq, startTime, duration, type = 'sine', volume = 0.04, destination = null) {
  const ac = ensureAudio();
  if (!ac || !soundOn) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain).connect(destination || ac.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

function playSpinSound() {
  const ac = ensureAudio();
  if (!ac || !soundOn) return;
  stopSpinSound();
  const now = ac.currentTime;
  for (let i = 0; i < 3; i++) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = i === 0 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(180 + i * 22, now);
    osc.frequency.exponentialRampToValueAtTime(110 + i * 10, now + 0.6);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.017 - i * 0.003, now + 0.06);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    spinNodes.push({ osc, gain });
  }
}

function stopSpinSound() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  spinNodes.forEach(n => {
    try {
      n.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      n.osc.stop(now + 0.1);
    } catch (e) {}
  });
  spinNodes = [];
}

function playWinSound() {
  if (!soundOn) return;
  const ac = ensureAudio();
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => playTone(n, ac.currentTime + i * 0.11, 0.25, 'triangle', 0.045));
}

function startMusic() {
  const ac = ensureAudio();
  if (!ac || musicTimer) return;

  const master = ac.createGain();
  master.gain.value = 0.045;
  master.connect(ac.destination);
  window.__musicMaster = master;

  const melody = [523.25, 659.25, 783.99, 659.25, 698.46, 783.99, 880, 783.99, 659.25, 523.25];
  const bells = [1046.5, 1318.5, 1174.66, 1318.5];
  let step = 0;

  musicTimer = setInterval(() => {
    if (!musicOn || !soundOn) return;
    const t = ac.currentTime + 0.01;
    const note = melody[step % melody.length];
    const bell = bells[step % bells.length];

    playTone(note, t, 0.28, step % 2 ? 'triangle' : 'sine', 0.032, master);
    playTone(note / 2, t, 0.24, 'sine', 0.012, master);
    playTone(bell, t + 0.12, 0.16, 'triangle', 0.014, master);

    step++;
  }, 320);
}

function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
  if (window.__musicMaster) {
    try { window.__musicMaster.disconnect(); } catch (e) {}
    window.__musicMaster = null;
  }
  musicOn = false;
  musicBtn.textContent = '🎶 Music: Off';
}

function toggleMusic() {
  ensureAudio();
  musicOn = !musicOn;
  if (musicOn) {
    startMusic();
    musicBtn.textContent = '🎶 Music: On';
  } else {
    stopMusic();
  }
}

function toggleSound() {
  soundOn = !soundOn;
  if (!soundOn) {
    stopSpinSound();
    stopMusic();
    soundBtn.textContent = '🔇 Sound: Off';
  } else {
    soundBtn.textContent = '🔊 Sound: On';
  }
}

function burstConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pieces = Array.from({ length: 180 }, () => ({
    x: Math.random() * window.innerWidth,
    y: -20 - Math.random() * window.innerHeight * 0.2,
    size: 5 + Math.random() * 10,
    speedY: 2 + Math.random() * 4,
    speedX: -2 + Math.random() * 4,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: -0.18 + Math.random() * 0.36,
    color: ['#ff5faf','#7cd7ff','#fff0a8','#ffffff','#9e95ff'][Math.floor(Math.random() * 5)]
  }));

  const start = performance.now();
  function frame(now) {
    const elapsed = now - start;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    pieces.forEach(p => {
      p.x += p.speedX;
      p.y += p.speedY;
      p.rotation += p.rotSpeed;
      p.speedY += 0.015;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      ctx.restore();
    });
    if (elapsed < 2800) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
  requestAnimationFrame(frame);
}

loadBtn.addEventListener('click', loadNames);
sampleBtn.addEventListener('click', sampleNames);
resetBtn.addEventListener('click', resetAll);
spinBtn.addEventListener('click', spinAndPick);
musicBtn.addEventListener('click', toggleMusic);
soundBtn.addEventListener('click', toggleSound);
streamerBtn.addEventListener('click', () => {
  streamerMode = !streamerMode;
  streamerBtn.textContent = streamerMode ? '🎥 Streamer Mode: On' : '🎥 Streamer Mode';
});
overlayBtn.addEventListener('click', openOverlay);
closeRevealBtn.addEventListener('click', hideReveal);
document.addEventListener('click', ensureAudio, { once: true });
window.addEventListener('resize', drawWheel);

drawWheel();
updateCounts();
