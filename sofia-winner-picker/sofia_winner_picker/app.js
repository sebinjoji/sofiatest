const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');

const namesInput = document.getElementById('namesInput');
const winnerCountInput = document.getElementById('winnerCount');
const participantCountEl = document.getElementById('participantCount');
const targetCountEl = document.getElementById('targetCount');
const statusText = document.getElementById('statusText');
const countdownText = document.getElementById('countdownText');
const latestWinnerEl = document.getElementById('latestWinner');
const latestWinnerMetaEl = document.getElementById('latestWinnerMeta');
const winnerHistoryEl = document.getElementById('winnerHistory');
const winnerHistoryCountEl = document.getElementById('winnerHistoryCount');
const modal = document.getElementById('winnerModal');
const winnerNameEl = document.getElementById('winnerName');
const confettiLayer = document.getElementById('confettiLayer');
const statusDot = document.querySelector('.status-dot');

const loadBtn = document.getElementById('loadBtn');
const spinBtn = document.getElementById('spinBtn');
const respinBtn = document.getElementById('respinBtn');
const resetBtn = document.getElementById('resetBtn');
const removeWinnerBtn = document.getElementById('removeWinnerBtn');
const keepWinnerBtn = document.getElementById('keepWinnerBtn');
const modalRemoveBtn = document.getElementById('modalRemoveBtn');
const modalKeepBtn = document.getElementById('modalKeepBtn');
const musicToggle = document.getElementById('musicToggle');
const soundToggle = document.getElementById('soundToggle');

const WHEEL_SIZE = canvas.width;
const CENTER = WHEEL_SIZE / 2;
const OUTER_RADIUS = 360;
const INNER_RADIUS = 78;
const SPIN_DURATION = 20000;

let participants = [];
let originalParticipants = [];
let winners = [];
let currentRotation = 0;
let selectedWinner = null;
let isSpinning = false;
let countdownInterval = null;
let audioEnabled = true;
let musicEnabled = false;
let musicInterval = null;
let spinOscillators = [];

const palette = [
  ['#ff69b4', '#ff9ecf'],
  ['#ff4fa3', '#ffc0dd'],
  ['#ff8cc0', '#ffd4e8'],
  ['#ff6f9a', '#ffc1d6'],
  ['#ff92cc', '#ffe0ef'],
  ['#ff5d8f', '#ffbfd8']
];

function cleanNames(rawText) {
  const seen = new Set();
  return rawText
    .split(/\n|,/)
    .map(name => name.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .filter(name => {
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function updateCounts() {
  participantCountEl.textContent = participants.length;
  targetCountEl.textContent = Math.max(1, parseInt(winnerCountInput.value || '1', 10));
  winnerHistoryCountEl.textContent = `${winners.length} picked`;
  const target = Math.max(1, parseInt(winnerCountInput.value || '1', 10));
  respinBtn.disabled = participants.length === 0 || winners.length >= target || isSpinning || !selectedWinner;
}

function updateStatus(text, mode = 'ready') {
  statusText.textContent = text;
  statusDot.classList.remove('ready', 'spin', 'done');
  statusDot.classList.add(mode);
}

function drawWheel(highlightIndex = -1) {
  ctx.clearRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);

  if (!participants.length) {
    drawEmptyWheel();
    return;
  }

  const anglePer = (Math.PI * 2) / participants.length;
  const rotation = currentRotation;

  ctx.save();
  ctx.translate(CENTER, CENTER);
  ctx.rotate(rotation);

  for (let i = 0; i < participants.length; i++) {
    const start = i * anglePer - Math.PI / 2;
    const end = start + anglePer;
    const [c1, c2] = palette[i % palette.length];

    const grad = ctx.createLinearGradient(
      Math.cos(start) * OUTER_RADIUS,
      Math.sin(start) * OUTER_RADIUS,
      Math.cos(end) * OUTER_RADIUS,
      Math.sin(end) * OUTER_RADIUS
    );
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, OUTER_RADIUS, start, end);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, OUTER_RADIUS, start, end);
    ctx.closePath();
    ctx.clip();

    const sheen = ctx.createLinearGradient(0, -OUTER_RADIUS, 0, OUTER_RADIUS);
    sheen.addColorStop(0, 'rgba(255,255,255,0.38)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.12)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-OUTER_RADIUS, -OUTER_RADIUS, OUTER_RADIUS * 2, OUTER_RADIUS * 2);
    ctx.restore();

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.stroke();

    if (i === highlightIndex) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, OUTER_RADIUS, start, end);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.26)';
      ctx.fill();
      ctx.restore();
    }

    const labelAngle = start + anglePer / 2;
    ctx.save();
    ctx.rotate(labelAngle);
    ctx.translate(240, 0);
    ctx.rotate(Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7b2255';
    ctx.font = `700 ${Math.max(16, Math.min(24, 360 / participants.length))}px Nunito`;
    const label = truncateText(participants[i], 18);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  ctx.restore();

  const rimGradient = ctx.createRadialGradient(CENTER, CENTER, INNER_RADIUS, CENTER, CENTER, OUTER_RADIUS + 16);
  rimGradient.addColorStop(0, 'rgba(255,255,255,0)');
  rimGradient.addColorStop(0.82, 'rgba(255,255,255,0)');
  rimGradient.addColorStop(0.9, 'rgba(255, 255, 255, 0.7)');
  rimGradient.addColorStop(0.96, 'rgba(255, 114, 182, 0.65)');
  rimGradient.addColorStop(1, 'rgba(219, 45, 131, 0.8)');

  ctx.beginPath();
  ctx.arc(CENTER, CENTER, OUTER_RADIUS + 10, 0, Math.PI * 2);
  ctx.fillStyle = rimGradient;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(CENTER, CENTER, INNER_RADIUS, 0, Math.PI * 2);
  const centerGrad = ctx.createRadialGradient(CENTER - 18, CENTER - 18, 10, CENTER, CENTER, INNER_RADIUS);
  centerGrad.addColorStop(0, '#ffd7eb');
  centerGrad.addColorStop(0.45, '#ff72b6');
  centerGrad.addColorStop(1, '#de2b82');
  ctx.fillStyle = centerGrad;
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CENTER, CENTER, OUTER_RADIUS + 1, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 6;
  ctx.stroke();
}

function drawEmptyWheel() {
  ctx.save();
  ctx.translate(CENTER, CENTER);
  ctx.beginPath();
  ctx.arc(0, 0, OUTER_RADIUS, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(-80, -100, 0, 0, 0, OUTER_RADIUS);
  g.addColorStop(0, '#fff7fb');
  g.addColorStop(1, '#ffcce2');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#9a5b7b';
  ctx.font = '700 34px Fredoka';
  ctx.textAlign = 'center';
  ctx.fillText('Load participants to begin', CENTER, CENTER - 10);
  ctx.font = '700 20px Nunito';
  ctx.fillText('Paste names, remove duplicates, then spin', CENTER, CENTER + 28);
}

function truncateText(text, max) {
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

function easeOutQuint(t) {
  return 1 - Math.pow(1 - t, 5);
}

function getWinnerIndexFromRotation(rotation) {
  const anglePer = (Math.PI * 2) / participants.length;
  const normalized = ((-Math.PI / 2 - rotation) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor((normalized % (Math.PI * 2)) / anglePer) % participants.length;
}

function startCountdown(seconds = 20) {
  clearInterval(countdownInterval);
  let remaining = seconds;
  countdownText.textContent = `${remaining}s`;
  countdownInterval = setInterval(() => {
    remaining -= 1;
    countdownText.textContent = `${Math.max(0, remaining)}s`;
    if (remaining <= 0) clearInterval(countdownInterval);
  }, 1000);
}

function stopCountdown() {
  clearInterval(countdownInterval);
  countdownText.textContent = 'Done';
}

function renderWinnerHistory() {
  winnerHistoryEl.innerHTML = '';
  winners.forEach((name, index) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="rank">${index + 1}</span><span class="name">${name}</span><span>🏆</span>`;
    winnerHistoryEl.appendChild(li);
  });
  winnerHistoryCountEl.textContent = `${winners.length} picked`;
}

function setWinnerControls(enabled) {
  removeWinnerBtn.disabled = !enabled;
  keepWinnerBtn.disabled = !enabled;
}

function showWinnerModal(name) {
  winnerNameEl.textContent = name;
  modal.classList.remove('hidden');
  launchConfetti();
}

function hideWinnerModal() {
  modal.classList.add('hidden');
  confettiLayer.innerHTML = '';
}

function launchConfetti() {
  confettiLayer.innerHTML = '';
  const colors = ['#ff4fa3', '#ffc1dc', '#ffffff', '#ff89bf', '#ffd9ea'];
  for (let i = 0; i < 46; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = colors[i % colors.length];
    bit.style.animationDuration = `${2 + Math.random() * 1.8}s`;
    bit.style.animationDelay = `${Math.random() * 0.35}s`;
    bit.style.transform = `translateY(0) rotate(${Math.random() * 180}deg)`;
    confettiLayer.appendChild(bit);
  }
}

function applyWinner(name, highlightIndex) {
  selectedWinner = name;
  if (!winners.includes(name)) winners.push(name);
  latestWinnerEl.textContent = name;
  latestWinnerMetaEl.textContent = 'Choose Remove Winner or Keep Winner before the next spin.';
  renderWinnerHistory();
  updateStatus('Winner Selected', 'done');
  setWinnerControls(true);
  drawWheel(highlightIndex);
  showWinnerModal(name);
  playWinnerSound();
  updateCounts();
}

function spinWheel() {
  if (!participants.length || isSpinning) return;

  const targetCount = Math.max(1, parseInt(winnerCountInput.value || '1', 10));
  if (winners.length >= targetCount) {
    alert('You already reached the selected number of winners. Reset or increase the winner count to continue.');
    return;
  }

  isSpinning = true;
  selectedWinner = null;
  setWinnerControls(false);
  hideWinnerModal();
  updateStatus('Spinning...', 'spin');
  startCountdown(20);
  playSpinSound();

  spinBtn.disabled = true;
  respinBtn.disabled = true;
  loadBtn.disabled = true;
  resetBtn.disabled = true;

  const winnerIndex = Math.floor(Math.random() * participants.length);
  const anglePer = (Math.PI * 2) / participants.length;
  const centerOfSlice = winnerIndex * anglePer + anglePer / 2;
  const finalRotation = (-Math.PI / 2) - centerOfSlice - (Math.PI * 2 * 12);
  const startRotation = currentRotation;
  const deltaRotation = finalRotation - startRotation;
  const startTime = performance.now();

  function animate(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / SPIN_DURATION, 1);
    const eased = easeOutQuint(progress);
    currentRotation = startRotation + deltaRotation * eased;
    drawWheel();

    if (progress < 1) {
      requestAnimationFrame(animate);
      return;
    }

    isSpinning = false;
    stopSpinSound();
    stopCountdown();

    const landedIndex = getWinnerIndexFromRotation(currentRotation);
    const winnerName = participants[landedIndex];

    spinBtn.disabled = false;
    loadBtn.disabled = false;
    resetBtn.disabled = false;
    applyWinner(winnerName, landedIndex);
  }

  requestAnimationFrame(animate);
}

function removeLatestWinner() {
  if (!selectedWinner) return;
  participants = participants.filter(name => name !== selectedWinner);
  latestWinnerMetaEl.textContent = `${selectedWinner} removed from the wheel.`;
  selectedWinner = null;
  setWinnerControls(false);
  hideWinnerModal();
  drawWheel();
  updateCounts();

  const targetCount = Math.max(1, parseInt(winnerCountInput.value || '1', 10));
  if (participants.length > 0 && winners.length < targetCount) {
    respinBtn.disabled = false;
  }
}

function keepLatestWinner() {
  if (!selectedWinner) return;
  latestWinnerMetaEl.textContent = `${selectedWinner} kept in the wheel.`;
  selectedWinner = null;
  setWinnerControls(false);
  hideWinnerModal();
  updateCounts();

  const targetCount = Math.max(1, parseInt(winnerCountInput.value || '1', 10));
  if (participants.length > 0 && winners.length < targetCount) {
    respinBtn.disabled = false;
  }
}

function loadParticipants() {
  const cleaned = cleanNames(namesInput.value);
  participants = [...cleaned];
  originalParticipants = [...cleaned];
  winners = [];
  selectedWinner = null;
  latestWinnerEl.textContent = '—';
  latestWinnerMetaEl.textContent = 'No winner selected yet.';
  renderWinnerHistory();
  updateCounts();
  setWinnerControls(false);
  drawWheel();
  hideWinnerModal();
  updateStatus(participants.length ? 'Ready to Spin' : 'Add participants first', 'ready');
}

function resetAll() {
  const ok = confirm('Reset the whole Sofia Winner Picker session?');
  if (!ok) return;
  namesInput.value = originalParticipants.length ? originalParticipants.join('\n') : namesInput.value;
  participants = cleanNames(namesInput.value);
  winners = [];
  selectedWinner = null;
  currentRotation = 0;
  latestWinnerEl.textContent = '—';
  latestWinnerMetaEl.textContent = 'No winner selected yet.';
  renderWinnerHistory();
  setWinnerControls(false);
  hideWinnerModal();
  updateStatus('Ready to Spin', 'ready');
  drawWheel();
  updateCounts();
}

function ensureAudioContext() {
  if (!window.audioCtx) {
    window.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (window.audioCtx.state === 'suspended') {
    window.audioCtx.resume();
  }
  return window.audioCtx;
}

function beep({ frequency = 440, duration = 0.15, type = 'sine', gain = 0.04, when = 0 }) {
  if (!audioEnabled) return;
  const ac = ensureAudioContext();
  const osc = ac.createOscillator();
  const vol = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, ac.currentTime + when);
  vol.gain.setValueAtTime(0.0001, ac.currentTime + when);
  vol.gain.exponentialRampToValueAtTime(gain, ac.currentTime + when + 0.02);
  vol.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + duration);
  osc.connect(vol).connect(ac.destination);
  osc.start(ac.currentTime + when);
  osc.stop(ac.currentTime + when + duration + 0.03);
}

function playSpinSound() {
  if (!audioEnabled) return;
  const ac = ensureAudioContext();
  stopSpinSound();

  const base = ac.createOscillator();
  const layer = ac.createOscillator();
  const gain = ac.createGain();
  const filter = ac.createBiquadFilter();

  base.type = 'triangle';
  layer.type = 'sine';
  base.frequency.value = 160;
  layer.frequency.value = 220;
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  gain.gain.value = 0.0001;

  base.connect(filter);
  layer.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);

  gain.gain.exponentialRampToValueAtTime(0.035, ac.currentTime + 0.08);
  base.start();
  layer.start();
  spinOscillators = [base, layer, gain];
}

function stopSpinSound() {
  if (!spinOscillators.length || !window.audioCtx) return;
  const ac = window.audioCtx;
  const [base, layer, gain] = spinOscillators;
  try {
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.2);
    base.stop(ac.currentTime + 0.22);
    layer.stop(ac.currentTime + 0.22);
  } catch (_) {}
  spinOscillators = [];
}

function playWinnerSound() {
  beep({ frequency: 523.25, duration: 0.18, type: 'triangle', gain: 0.06, when: 0 });
  beep({ frequency: 659.25, duration: 0.18, type: 'triangle', gain: 0.06, when: 0.12 });
  beep({ frequency: 783.99, duration: 0.22, type: 'triangle', gain: 0.06, when: 0.24 });
  beep({ frequency: 1046.5, duration: 0.35, type: 'sine', gain: 0.07, when: 0.38 });
}

function toggleMusic() {
  musicEnabled = !musicEnabled;
  musicToggle.textContent = `🎵 Music: ${musicEnabled ? 'On' : 'Off'}`;
  if (musicEnabled) startBackgroundMusic();
  else stopBackgroundMusic();
}

function startBackgroundMusic() {
  if (!audioEnabled) return;
  const notes = [392, 440, 523.25, 587.33, 523.25, 440];
  let i = 0;
  stopBackgroundMusic();
  musicInterval = setInterval(() => {
    if (!musicEnabled || !audioEnabled) return;
    beep({ frequency: notes[i % notes.length], duration: 0.32, type: 'sine', gain: 0.018 });
    i += 1;
  }, 520);
}

function stopBackgroundMusic() {
  clearInterval(musicInterval);
  musicInterval = null;
}

function toggleSound() {
  audioEnabled = !audioEnabled;
  soundToggle.textContent = `🔊 Sound: ${audioEnabled ? 'On' : 'Off'}`;
  if (!audioEnabled) {
    stopSpinSound();
    stopBackgroundMusic();
    musicEnabled = false;
    musicToggle.textContent = '🎵 Music: Off';
  }
}

loadBtn.addEventListener('click', loadParticipants);
spinBtn.addEventListener('click', spinWheel);
respinBtn.addEventListener('click', spinWheel);
resetBtn.addEventListener('click', resetAll);
removeWinnerBtn.addEventListener('click', removeLatestWinner);
keepWinnerBtn.addEventListener('click', keepLatestWinner);
modalRemoveBtn.addEventListener('click', removeLatestWinner);
modalKeepBtn.addEventListener('click', keepLatestWinner);
musicToggle.addEventListener('click', toggleMusic);
soundToggle.addEventListener('click', toggleSound);
winnerCountInput.addEventListener('input', updateCounts);

window.addEventListener('resize', drawWheel);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hideWinnerModal();
});

loadParticipants();
