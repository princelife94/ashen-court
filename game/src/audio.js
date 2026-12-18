/** 原生 WebAudio 合成器：无音频文件、联网依赖或外部媒体资源。 */

const SOUND_LIBRARY = Object.freeze({
  draw: { notes: [520], duration: 0.09, wave: 'sine', volume: 0.12 },
  play: { notes: [310, 470], duration: 0.14, wave: 'triangle', volume: 0.14 },
  summon: { notes: [180, 270, 390], duration: 0.25, wave: 'sawtooth', volume: 0.12 },
  attack: { notes: [150, 95], duration: 0.16, wave: 'triangle', volume: 0.18 },
  hit: { notes: [88], duration: 0.13, wave: 'square', volume: 0.15 },
  heroHit: { notes: [72, 54], duration: 0.28, wave: 'sawtooth', volume: 0.2 },
  death: { notes: [210, 140, 82], duration: 0.34, wave: 'sine', volume: 0.14 },
  heal: { notes: [480, 640, 810], duration: 0.25, wave: 'sine', volume: 0.11 },
  freeze: { notes: [980, 720, 520], duration: 0.28, wave: 'sine', volume: 0.1 },
  shield: { notes: [560, 740], duration: 0.18, wave: 'triangle', volume: 0.12 },
  skill: { notes: [330, 495, 660], duration: 0.24, wave: 'triangle', volume: 0.13 },
  click: { notes: [300], duration: 0.045, wave: 'sine', volume: 0.08 },
  hover: { notes: [620], duration: 0.035, wave: 'sine', volume: 0.045 },
  error: { notes: [150, 110], duration: 0.19, wave: 'square', volume: 0.12 },
  turn: { notes: [280, 370], duration: 0.24, wave: 'triangle', volume: 0.12 },
  combo: { notes: [520, 660, 790], duration: 0.23, wave: 'sawtooth', volume: 0.1 },
  victory: { notes: [392, 494, 587, 784], duration: 0.72, wave: 'sine', volume: 0.16 },
  defeat: { notes: [196, 146, 98], duration: 0.82, wave: 'triangle', volume: 0.15 },
});

const MUSIC_SEQUENCE = Object.freeze([
  110, 164.81, 146.83, 196, 130.81, 174.61, 146.83, 220,
  110, 164.81, 130.81, 196, 116.54, 174.61, 146.83, 196,
]);

const MAX_ACTIVE_VOICES = 24;
let audioContext = null;
let masterGain = null;
let musicGain = null;
let muted = false;
let musicTimer = 0;
let musicStep = 0;
let activeVoices = 0;
let lastGestureAt = 0;

function getAudioContextClass() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

function makeGain(context, destination, initialValue) {
  const gain = context.createGain();
  gain.gain.value = initialValue;
  gain.connect(destination);
  return gain;
}

function createAudioGraph() {
  const AudioContextClass = getAudioContextClass();
  if (!AudioContextClass) return false;
  audioContext = new AudioContextClass();
  masterGain = makeGain(audioContext, audioContext.destination, muted ? 0 : 0.72);
  musicGain = makeGain(audioContext, masterGain, 0.42);
  return true;
}

function resumeContext() {
  if (audioContext?.state === 'suspended') {
    audioContext.resume().catch(() => {});
  }
}

function ensureAudioGraph() {
  if (!audioContext && !createAudioGraph()) return false;
  resumeContext();
  return Boolean(audioContext);
}

function setParam(param, value, time) {
  param.cancelScheduledValues(time);
  param.setValueAtTime(Math.max(0.0001, value), time);
}

function scheduleEnvelope(gain, start, duration, peak) {
  const attack = Math.min(0.018, duration * 0.18);
  const releaseAt = start + Math.max(attack, duration * 0.7);
  setParam(gain.gain, 0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, releaseAt + duration * 0.3);
}

function oscillatorTone(frequency, waveform, start, duration, volume, options = {}) {
  if (!audioContext || activeVoices >= MAX_ACTIVE_VOICES) return;
  const oscillator = audioContext.createOscillator();
  const voiceGain = audioContext.createGain();
  const end = start + duration;
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(Math.max(20, frequency), start);
  if (options.endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFrequency), end);
  }
  if (options.detune) oscillator.detune.setValueAtTime(options.detune, start);
  scheduleEnvelope(voiceGain, start, duration, volume);
  oscillator.connect(voiceGain);
  voiceGain.connect(options.destination ?? masterGain);
  activeVoices += 1;
  oscillator.onended = () => {
    activeVoices = Math.max(0, activeVoices - 1);
    oscillator.disconnect();
    voiceGain.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(end + 0.02);
}

function playDefinition(definition, volumeScale = 1) {
  if (!ensureAudioGraph() || muted) return false;
  const now = audioContext.currentTime + 0.004;
  const noteDuration = definition.duration / definition.notes.length;
  definition.notes.forEach((frequency, index) => {
    const start = now + index * noteDuration * 0.84;
    oscillatorTone(frequency, definition.wave, start, noteDuration, definition.volume * volumeScale, {
      endFrequency: frequency * (definition.wave === 'sawtooth' ? 0.7 : 1.02),
      detune: index % 2 ? -7 : 6,
    });
  });
  return true;
}

function playMusicNote(frequency, time, duration) {
  if (!audioContext || muted) return;
  oscillatorTone(frequency, 'sine', time, duration, 0.045, {
    destination: musicGain,
    endFrequency: frequency * 0.985,
  });
  oscillatorTone(frequency * 1.5, 'sine', time + 0.035, duration * 0.76, 0.012, {
    destination: musicGain,
  });
}

function scheduleMusicPulse() {
  if (!audioContext || muted) return;
  const interval = 0.68;
  const when = audioContext.currentTime + 0.025;
  const note = MUSIC_SEQUENCE[musicStep % MUSIC_SEQUENCE.length];
  playMusicNote(note, when, interval * 0.88);
  if (musicStep % 4 === 0) playMusicNote(note / 2, when, interval * 1.65);
  musicStep += 1;
}

function stopMusicTimer() {
  if (!musicTimer) return;
  window.clearInterval(musicTimer);
  musicTimer = 0;
}

/** 首次鼠标或键盘手势时创建 AudioContext 并恢复挂起状态。 */
export function initializeAudio() {
  lastGestureAt = Date.now();
  return ensureAudioGraph();
}

/** 页面首次真实交互前不创建音频设备，符合浏览器自动播放策略。 */
export function audioReady() {
  return Boolean(audioContext);
}

/** 合成一个语义音效；未知事件安全退化为轻点击声。 */
export function playSound(name, volume = 1) {
  const definition = SOUND_LIBRARY[name] ?? SOUND_LIBRARY.click;
  return playDefinition(definition, Math.max(0, Math.min(1.5, volume)));
}

/** 立即设置静音，并将总线音量平滑到目标值。 */
export function setMuted(value) {
  muted = Boolean(value);
  if (masterGain && audioContext) {
    const now = audioContext.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, now, 0.035);
  }
  return muted;
}

/** 切换 M 键控制的静音状态并返回当前值。 */
export function toggleMuted() {
  return setMuted(!muted);
}

/** 查询当前静音状态。 */
export function isMuted() {
  return muted;
}

/** 启动低音量的无缝合成环境循环；多次调用不会重复计时。 */
export function startMusic() {
  if (!ensureAudioGraph() || musicTimer) return Boolean(audioContext);
  scheduleMusicPulse();
  musicTimer = window.setInterval(scheduleMusicPulse, 680);
  return true;
}

/** 暂停背景循环；已排程的短音符自然衰减。 */
export function stopMusic() {
  stopMusicTimer();
}

/** 设置环境音乐总线音量，范围限制在零到一之间。 */
export function setMusicVolume(value) {
  if (!musicGain || !audioContext) return false;
  const bounded = Math.max(0, Math.min(1, value));
  musicGain.gain.setTargetAtTime(bounded, audioContext.currentTime, 0.04);
  return true;
}

/** 提供安全关闭能力，便于离开页面时释放定时器与上下文。 */
export async function closeAudio() {
  stopMusicTimer();
  if (!audioContext) return;
  const closing = audioContext;
  audioContext = null;
  masterGain = null;
  musicGain = null;
  await closing.close().catch(() => {});
}

/** 返回诊断快照，测试不需要访问浏览器音频节点。 */
export function audioStatus() {
  return {
    ready: Boolean(audioContext),
    muted,
    musicPlaying: Boolean(musicTimer),
    activeVoices,
    lastGestureAt,
  };
}

/** 获取已注册音效名，供界面开发与无声模式校验。 */
export function soundNames() {
  return Object.keys(SOUND_LIBRARY);
}

/** 根据规则事件名映射播放类别，不依赖游戏引擎对象引用。 */
export function soundForEvent(eventName) {
  const mapping = {
    cardDrawn: 'draw',
    cardPlayed: 'play',
    unitSummoned: 'summon',
    unitAttacked: 'attack',
    unitDamaged: 'hit',
    heroDamaged: 'heroHit',
    unitDied: 'death',
    heroHealed: 'heal',
    unitFrozen: 'freeze',
    shieldGained: 'shield',
    skillUsed: 'skill',
    comboTriggered: 'combo',
    gameWon: 'victory',
    gameLost: 'defeat',
    turnStarted: 'turn',
  };
  return mapping[eventName] ?? null;
}
