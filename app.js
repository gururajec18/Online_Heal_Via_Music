/* 
  Heal Yourself - Premium Sound Visualizer & Synthesizer
  Developed by Gururaj Surampalli
*/

// --- Audio Context & Analysis States ---
let audioCtx = null;
let analyserNode = null;
let gainNode = null; // Master playback volume node
let visualizerGainNode = null; // Node for inputs we don't want to hear through speakers (mic/screen audio)
let currentSourceType = 'synth'; // 'synth' | 'file' | 'mic' | 'system'
let isPlaying = false;
let isMuted = false;
let isLooping = true;

// File Playback nodes
let fileBuffer = null;
let fileSourceNode = null;
let fileStartTime = 0;
let filePauseTime = 0;
let fileDuration = 0;

// Mic and System audio stream nodes
let activeMicStream = null;
let activeSystemStream = null;
let micSourceNode = null;
let systemSourceNode = null;

// Built-in Synthesizer State & Nodes
let synthNodes = {
  pad1: null,
  pad2: null,
  lfo: null,
  rainFilter: null,
  rainGain: null,
  oceanGain: null,
  oceanLfo: null,
  masterGain: null,
  noiseNode: null
};

// --- Beat Detection Settings ---
let beatThreshold = 1.18; // Overridden by slider
let beatHistory = [];
const BEAT_HISTORY_MAX = 50;
let beatCooldown = 0;
let instantBeatIntensity = 0; // 0 to 1 decay factor
let beatScale = 1.0;
let beatRotation = 0;

// --- Canvas & Rendering State ---
let canvas = null;
let ctx = null;
let currentVisualizerMode = 'vortex'; // 'vortex' | 'waves' | 'bars' | 'grid'
let currentTheme = 'ambient'; // 'ambient' | 'lofi' | 'electronic' | 'rock'
let isAutoTheme = true;
let animationFrameId = null;

// Particle System
let particles = [];
const PARTICLE_COUNT = 180;
let mouse = { x: null, y: null, active: false };

// --- Theme Mapping Configuration ---
const THEME_STYLES = {
  ambient: {
    accentColor: '#a78bfa',
    accentRgb: '167, 139, 250',
    bgColor1: '#070913',
    bgColor2: '#0f152d',
    bgColor3: '#1a103c',
    displayName: 'Ambient',
    emoji: '🌿'
  },
  lofi: {
    accentColor: '#fb7185',
    accentRgb: '251, 113, 133',
    bgColor1: '#180f12',
    bgColor2: '#2d1822',
    bgColor3: '#181c3c',
    displayName: 'Lofi Chill',
    emoji: '☕'
  },
  electronic: {
    accentColor: '#f43f5e',
    accentRgb: '244, 63, 94',
    bgColor1: '#05050c',
    bgColor2: '#0f0822',
    bgColor3: '#220327',
    displayName: 'Electronic',
    emoji: '⚡'
  },
  rock: {
    accentColor: '#f97316',
    accentRgb: '249, 115, 22',
    bgColor1: '#0c0202',
    bgColor2: '#220b0b',
    bgColor3: '#3f1105',
    displayName: 'Rock & Beats',
    emoji: '🔥'
  },
  cosmic: {
    accentColor: '#f59e0b',
    accentRgb: '245, 158, 11',
    bgColor1: '#090314',
    bgColor2: '#1c093a',
    bgColor3: '#3c096c',
    displayName: 'Cosmic Nebula',
    emoji: '🌌'
  },
  ocean: {
    accentColor: '#06b6d4',
    accentRgb: '6, 182, 212',
    bgColor1: '#020f18',
    bgColor2: '#05263b',
    bgColor3: '#083b5c',
    displayName: 'Deep Ocean',
    emoji: '🌊'
  },
  forest: {
    accentColor: '#10b981',
    accentRgb: '16, 185, 129',
    bgColor1: '#040d0a',
    bgColor2: '#0b251a',
    bgColor3: '#123e2b',
    displayName: 'Mystical Forest',
    emoji: '🌳'
  },
  cyberpunk: {
    accentColor: '#eab308',
    accentRgb: '234, 179, 8',
    bgColor1: '#030712',
    bgColor2: '#111827',
    bgColor3: '#1f2937',
    displayName: 'Cyberpunk Neon',
    emoji: '👾'
  }
};

// Initialize UI elements when page loads
window.addEventListener('DOMContentLoaded', () => {
  setupUIHandlers();
  initCanvas();
  // Set default volume sliders
  document.getElementById('slider-synth-vol').value = 60;
  document.getElementById('slider-sensitivity').value = 18;
});

// --- Initialize HTML5 Canvas & Particles ---
function initCanvas() {
  canvas = document.getElementById('visualizer-canvas');
  ctx = canvas.getContext('2d');
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  // Canvas Mouse Interactions
  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.active = false;
  });

  // Create initial particles
  particles = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(createParticle(true));
  }
}

function resizeCanvas() {
  if (canvas) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
}

function getThemeNeonColor(alpha = 1.0) {
  let baseHue = 180;
  switch(currentTheme) {
    case 'ambient': baseHue = 260; break;
    case 'lofi': baseHue = 345; break;
    case 'electronic': baseHue = 330; break;
    case 'rock': baseHue = 20; break;
    case 'cosmic': baseHue = 45; break;
    case 'ocean': baseHue = 195; break;
    case 'forest': baseHue = 145; break;
    case 'cyberpunk': baseHue = 55; break;
  }
  
  // Shift hue randomly for dynamic colorful look
  const hue = (baseHue + (Math.random() - 0.5) * 55 + 360) % 360;
  // Return vibrant high-saturation neon color
  return `hsla(${hue}, 100%, ${55 + Math.random() * 20}%, ${alpha})`;
}

function createParticle(randomStart = false) {
  const angle = Math.random() * Math.PI * 2;
  const distance = randomStart ? Math.random() * Math.min(window.innerWidth, window.innerHeight) * 0.45 : 10;
  const speed = 0.8 + Math.random() * 3.0;
  
  return {
    x: window.innerWidth / 2 + Math.cos(angle) * distance,
    y: window.innerHeight / 2 + Math.sin(angle) * distance,
    vx: (Math.random() - 0.5) * speed * 1.5,
    vy: (Math.random() - 0.5) * speed * 1.5,
    angle: angle,
    speed: speed,
    radius: 1.5 + Math.random() * 4.0, // Sizable particles
    color: getThemeNeonColor(0.25 + Math.random() * 0.55),
    distance: distance,
    orbitSpeed: (0.001 + Math.random() * 0.004) * (Math.random() > 0.5 ? 1 : -1),
    decay: 0.95 + Math.random() * 0.04
  };
}

// --- Setup User Interface & Control Bindings ---
function setupUIHandlers() {
  const btnStart = document.getElementById('btn-start');
  const modal = document.getElementById('interaction-modal');

  // Entrance button click triggers context initialization
  btnStart.addEventListener('click', () => {
    modal.classList.add('hidden');
    initAudioEngine();
  });

  // Source selection
  const btnSources = document.querySelectorAll('.btn-source');
  btnSources.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetSource = btn.getAttribute('data-source');
      setAudioSource(targetSource);
    });
  });

  // Mode Selection
  const btnModes = document.querySelectorAll('.btn-mode');
  btnModes.forEach(btn => {
    btn.addEventListener('click', () => {
      btnModes.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentVisualizerMode = btn.getAttribute('data-mode');
    });
  });

  // Theme Dropdown Selector
  const themeSelect = document.getElementById('theme-select');
  themeSelect.addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === 'auto') {
      isAutoTheme = true;
    } else {
      isAutoTheme = false;
      applyTheme(val);
    }
  });

  // Sensitivity Slider
  const sliderSensitivity = document.getElementById('slider-sensitivity');
  const valSensitivity = document.getElementById('val-sensitivity');
  sliderSensitivity.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    // Convert slider value to sensitivity threshold: slider range 10-30 -> threshold 1.10 to 1.30
    beatThreshold = val / 10;
    if (val < 14) valSensitivity.innerText = "High Sensitivity";
    else if (val > 22) valSensitivity.innerText = "Low Sensitivity";
    else valSensitivity.innerText = "Medium";
  });

  // Synthesizer Toggles & Master Volume
  const sliderSynthVol = document.getElementById('slider-synth-vol');
  const valSynthVol = document.getElementById('val-synth-vol');
  sliderSynthVol.addEventListener('input', (e) => {
    const val = parseInt(e.target.value);
    valSynthVol.innerText = `${val}%`;
    if (synthNodes.masterGain) {
      synthNodes.masterGain.gain.setTargetAtTime(val / 100, audioCtx.currentTime, 0.05);
    }
  });

  const checkPad = document.getElementById('synth-pad-toggle');
  const checkRain = document.getElementById('synth-rain-toggle');
  const checkOcean = document.getElementById('synth-ocean-toggle');

  checkPad.addEventListener('change', () => toggleSynthComponent('pad', checkPad.checked));
  checkRain.addEventListener('change', () => toggleSynthComponent('rain', checkRain.checked));
  checkOcean.addEventListener('change', () => toggleSynthComponent('ocean', checkOcean.checked));

  // Audio Playback Controls
  const btnPlay = document.getElementById('btn-player-play');
  const playIcon = document.getElementById('play-icon');
  btnPlay.addEventListener('click', () => {
    if (currentSourceType === 'file') {
      if (isPlaying) {
        pauseFilePlayback();
      } else {
        startFilePlayback();
      }
    } else if (currentSourceType === 'synth') {
      if (isPlaying) {
        stopSynth();
      } else {
        startSynth();
      }
    }
  });

  const btnMute = document.getElementById('btn-player-mute');
  const muteIcon = document.getElementById('mute-icon');
  btnMute.addEventListener('click', () => {
    isMuted = !isMuted;
    if (gainNode) {
      gainNode.gain.setValueAtTime(isMuted ? 0 : 1.0, audioCtx.currentTime);
    }
    muteIcon.className = isMuted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high';
  });

  const btnLoop = document.getElementById('btn-player-loop');
  btnLoop.addEventListener('click', () => {
    isLooping = !isLooping;
    btnLoop.style.color = isLooping ? 'var(--accent-color)' : 'var(--text-secondary)';
  });

  // Drag and drop for audio files
  const uploadZone = document.getElementById('upload-zone');
  const fileInput = document.getElementById('file-input');

  uploadZone.addEventListener('click', () => fileInput.click());
  uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('dragover');
  });
  uploadZone.addEventListener('dragleave', () => {
    uploadZone.classList.remove('dragover');
  });
  uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type.startsWith('audio/')) {
      handleAudioFile(files[0]);
    }
  });
  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleAudioFile(e.target.files[0]);
    }
  });

  // Track progress bar seeking
  const progressBg = document.getElementById('progress-bg');
  progressBg.addEventListener('click', (e) => {
    if (currentSourceType !== 'file' || !fileBuffer) return;
    const rect = progressBg.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    seekFilePlayback(percent * fileDuration);
  });

  // System Capture trigger button
  const btnSystemCapture = document.getElementById('btn-system-capture');
  btnSystemCapture.addEventListener('click', startSystemAudioCapture);
}

// --- Initialize Audio Context ---
function initAudioEngine() {
  if (audioCtx) return;
  
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
    
    // Create primary nodes
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 512;
    
    gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(1.0, audioCtx.currentTime);
    
    visualizerGainNode = audioCtx.createGain();
    visualizerGainNode.gain.setValueAtTime(0.0, audioCtx.currentTime); // Do not play mic/system through speakers

    // Routing
    // File/Synth -> gainNode -> audioCtx.destination
    // Mic/System -> visualizerGainNode -> audioCtx.destination (unheard)
    gainNode.connect(audioCtx.destination);
    visualizerGainNode.connect(audioCtx.destination);

    // Standard start with Synthesizer
    setAudioSource('synth');
    
    // Kick off animation loop
    runVisualizerLoop();
  } catch (e) {
    alert("Audio Context could not be initialized. Please check browser settings.");
    console.error(e);
  }
}

// --- Dynamic Source Controller ---
function setAudioSource(source) {
  if (!audioCtx) return;
  
  // Stop existing playback/streams
  stopAllSources();
  
  currentSourceType = source;
  
  // Update Source selector buttons active states
  const btnSources = document.querySelectorAll('.btn-source');
  btnSources.forEach(btn => {
    if (btn.getAttribute('data-source') === source) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Toggle visible config areas
  const configs = ['file', 'synth', 'mic', 'system'];
  configs.forEach(c => {
    const el = document.getElementById(`config-${c}`);
    if (c === source) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  });

  // Setup specific source behavior
  const vinyl = document.getElementById('track-vinyl');
  const titleDisplay = document.getElementById('display-track-name');
  const artistDisplay = document.getElementById('display-artist-name');
  const genreBadge = document.getElementById('display-genre');
  const playIcon = document.getElementById('play-icon');

  if (source === 'synth') {
    titleDisplay.innerText = "Healing Vibrations";
    artistDisplay.innerText = "Synthesizer Pad (432Hz)";
    genreBadge.innerText = "Ambient";
    vinyl.classList.remove('playing');
    playIcon.className = 'fa-solid fa-play';
    startSynth();
  } else if (source === 'file') {
    if (fileBuffer) {
      titleDisplay.innerText = fileInputName || "Uploaded Song";
      artistDisplay.innerText = "Local File Audio";
      genreBadge.innerText = "Music File";
      playIcon.className = 'fa-solid fa-play';
      vinyl.classList.remove('playing');
    } else {
      titleDisplay.innerText = "No File Uploaded";
      artistDisplay.innerText = "Please drop an audio file";
      genreBadge.innerText = "Waiting";
    }
  } else if (source === 'mic') {
    titleDisplay.innerText = "Microphone Source";
    artistDisplay.innerText = "Real-time Ambient Sound";
    genreBadge.innerText = "Live Mic";
    startMicCapture();
  } else if (source === 'system') {
    titleDisplay.innerText = "System Audio Capture";
    artistDisplay.innerText = "Waiting for Screen Share...";
    genreBadge.innerText = "System";
  }
}

function stopAllSources() {
  // Stop Synth
  stopSynth();
  
  // Stop File source
  if (fileSourceNode) {
    try { fileSourceNode.stop(); } catch(e){}
    fileSourceNode = null;
  }
  isPlaying = false;
  document.getElementById('track-vinyl').classList.remove('playing');
  document.getElementById('play-icon').className = 'fa-solid fa-play';

  // Stop Mic Stream
  if (activeMicStream) {
    activeMicStream.getTracks().forEach(track => track.stop());
    activeMicStream = null;
  }
  if (micSourceNode) {
    micSourceNode.disconnect();
    micSourceNode = null;
  }

  // Stop System Share Stream
  if (activeSystemStream) {
    activeSystemStream.getTracks().forEach(track => track.stop());
    activeSystemStream = null;
  }
  if (systemSourceNode) {
    systemSourceNode.disconnect();
    systemSourceNode = null;
  }
}

// --- Input: Microphone Capture ---
function startMicCapture() {
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      .then(stream => {
        activeMicStream = stream;
        micSourceNode = audioCtx.createMediaStreamSource(stream);
        
        // Microphone goes ONLY to the Analyser, not master gain, so user doesn't hear feedback howling
        micSourceNode.connect(analyserNode);
        
        isPlaying = true;
        document.getElementById('track-vinyl').classList.add('playing');
      })
      .catch(err => {
        console.error("Mic access denied:", err);
        alert("Microphone access was denied or is unavailable on this protocol. Try uploading a file instead!");
        setAudioSource('synth');
      });
  } else {
    alert("Microphone API not supported in this browser.");
  }
}

// --- Input: System/Screen Audio Capture ---
function startSystemAudioCapture() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    alert("Screen/Tab Audio capture is not supported in this browser.");
    return;
  }

  // Request screen sharing with audio
  navigator.mediaDevices.getDisplayMedia({
    video: { width: 1, height: 1 }, // Minimizes processor strain
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false
    }
  })
  .then(stream => {
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      alert("No audio track was shared. Make sure to tick the 'Share system/tab audio' checkbox in the popup!");
      stream.getTracks().forEach(t => t.stop());
      return;
    }
    
    // Stop video tracks since we only need the audio
    stream.getVideoTracks().forEach(t => t.stop());

    activeSystemStream = stream;
    systemSourceNode = audioCtx.createMediaStreamSource(stream);
    
    // Connect to analyser
    systemSourceNode.connect(analyserNode);

    document.getElementById('display-artist-name').innerText = "System Audio Live";
    document.getElementById('display-genre').innerText = "System Audio";
    document.getElementById('track-vinyl').classList.add('playing');
    isPlaying = true;

    // Handle stream end (user clicked "Stop Sharing")
    audioTracks[0].addEventListener('ended', () => {
      stopAllSources();
      setAudioSource('synth');
    });
  })
  .catch(err => {
    console.error("System audio capture denied:", err);
  });
}

// --- Input: Local File Upload & Decoder ---
let fileInputName = "";
function handleAudioFile(file) {
  if (!audioCtx) return;
  
  // Show decoding loading status
  const titleDisplay = document.getElementById('display-track-name');
  const artistDisplay = document.getElementById('display-artist-name');
  titleDisplay.innerText = "Loading and Decoding...";
  artistDisplay.innerText = file.name;

  fileInputName = file.name.replace(/\.[^/.]+$/, ""); // Strip extension

  const reader = new FileReader();
  reader.onload = function(e) {
    audioCtx.decodeAudioData(e.target.result)
      .then(decodedBuffer => {
        fileBuffer = decodedBuffer;
        fileDuration = decodedBuffer.duration;
        
        // Update total duration indicator
        document.getElementById('time-total').innerText = formatTime(fileDuration);
        document.getElementById('time-current').innerText = "0:00";
        document.getElementById('progress-fill').style.width = "0%";
        
        // Pause timer
        filePauseTime = 0;
        
        // Automatically switch source view to file and play
        setAudioSource('file');
        startFilePlayback();
      })
      .catch(err => {
        console.error("Decoder error:", err);
        titleDisplay.innerText = "Error decoding audio";
        artistDisplay.innerText = "Please try another file format";
      });
  };
  reader.readAsArrayBuffer(file);
}

function startFilePlayback() {
  if (!fileBuffer || !audioCtx) return;
  
  if (fileSourceNode) {
    try { fileSourceNode.stop(); } catch(e){}
    fileSourceNode = null;
  }

  fileSourceNode = audioCtx.createBufferSource();
  fileSourceNode.buffer = fileBuffer;
  fileSourceNode.loop = isLooping;
  
  // Route: Source -> Analyser -> Master Gain
  fileSourceNode.connect(analyserNode);
  analyserNode.connect(gainNode);

  // Resume context if suspended
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  // Start from pause position or beginning
  fileStartTime = audioCtx.currentTime - filePauseTime;
  fileSourceNode.start(0, filePauseTime % fileDuration);
  isPlaying = true;

  document.getElementById('track-vinyl').classList.add('playing');
  document.getElementById('play-icon').className = 'fa-solid fa-pause';

  // Monitor loop re-triggers
  fileSourceNode.onended = () => {
    // End of playback (if not looping)
    if (!isLooping && isPlaying) {
      pauseFilePlayback();
      filePauseTime = 0;
      document.getElementById('progress-fill').style.width = "0%";
      document.getElementById('time-current').innerText = "0:00";
    }
  };
}

function pauseFilePlayback() {
  if (!fileSourceNode) return;
  
  filePauseTime = audioCtx.currentTime - fileStartTime;
  try {
    fileSourceNode.stop();
  } catch(e){}
  fileSourceNode = null;
  isPlaying = false;
  
  document.getElementById('track-vinyl').classList.remove('playing');
  document.getElementById('play-icon').className = 'fa-solid fa-play';
}

function seekFilePlayback(time) {
  if (!fileBuffer) return;
  
  filePauseTime = Math.max(0, Math.min(time, fileDuration));
  if (isPlaying) {
    startFilePlayback();
  } else {
    document.getElementById('progress-fill').style.width = `${(filePauseTime / fileDuration) * 100}%`;
    document.getElementById('time-current').innerText = formatTime(filePauseTime);
  }
}

// --- Input: Healing Sound Synthesizer ---
// Client-side noise and tone generators for meditative soundscapes
function startSynth() {
  if (!audioCtx) return;

  // Master Synth volume node
  synthNodes.masterGain = audioCtx.createGain();
  const synthVol = parseInt(document.getElementById('slider-synth-vol').value) / 100;
  synthNodes.masterGain.gain.setValueAtTime(synthVol, audioCtx.currentTime);

  // Connect Synth master to analyser -> speakers
  synthNodes.masterGain.connect(analyserNode);
  analyserNode.connect(gainNode);

  // 1. Binaural Soundscape (Oscillators)
  // Base chord frequency = 136.1 Hz (therapeutic frequency of OM / cosmic sound)
  const baseFreq = 136.1;

  // LFO to slowly sweep filter or volume
  synthNodes.lfo = audioCtx.createOscillator();
  synthNodes.lfo.frequency.setValueAtTime(0.05, audioCtx.currentTime); // 20s cycles
  const lfoGain = audioCtx.createGain();
  lfoGain.gain.setValueAtTime(0.3, audioCtx.currentTime);
  synthNodes.lfo.connect(lfoGain);
  synthNodes.lfo.start();

  // Root Oscillator
  synthNodes.pad1 = audioCtx.createOscillator();
  synthNodes.pad1.type = 'sine';
  synthNodes.pad1.frequency.setValueAtTime(baseFreq, audioCtx.currentTime);
  
  const pad1Gain = audioCtx.createGain();
  pad1Gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
  
  // Connect LFO to modulate volume slightly
  lfoGain.connect(pad1Gain.gain);
  synthNodes.pad1.connect(pad1Gain);
  synthNodes.pad1.start();

  // Fifth Harmony Oscillator, slightly detuned for binaural beating
  synthNodes.pad2 = audioCtx.createOscillator();
  synthNodes.pad2.type = 'triangle';
  synthNodes.pad2.frequency.setValueAtTime(baseFreq * 1.5 + 0.5, audioCtx.currentTime); // ~204.6 Hz
  
  const pad2Gain = audioCtx.createGain();
  pad2Gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  
  synthNodes.pad2.connect(pad2Gain);
  synthNodes.pad2.start();

  // Create Synth Master routing
  const synthVoiceMixer = audioCtx.createGain();
  synthVoiceMixer.gain.setValueAtTime(0.0, audioCtx.currentTime); // JS toggle sets this to 1.0 or 0
  pad1Gain.connect(synthVoiceMixer);
  pad2Gain.connect(synthVoiceMixer);
  synthVoiceMixer.connect(synthNodes.masterGain);
  synthNodes.padGainNode = synthVoiceMixer;

  // 2. Generate White & Pink Noise for Rain & Ocean
  // Generate random values for audio buffer
  const bufferSize = 2 * audioCtx.sampleRate;
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  
  // Pink Noise Filter variables
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < bufferSize; i++) {
    // Generate pink noise approximation using Paul Kellet's refined method
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    output[i] = pink * 0.11; // Normalize gain
  }

  synthNodes.noiseNode = audioCtx.createBufferSource();
  synthNodes.noiseNode.buffer = noiseBuffer;
  synthNodes.noiseNode.loop = true;
  synthNodes.noiseNode.start();

  // Route pink noise to Rain filter
  synthNodes.rainFilter = audioCtx.createBiquadFilter();
  synthNodes.rainFilter.type = 'lowpass';
  synthNodes.rainFilter.frequency.setValueAtTime(800, audioCtx.currentTime); // Rainy lowpass filter
  synthNodes.rainGain = audioCtx.createGain();
  synthNodes.rainGain.gain.setValueAtTime(0.0, audioCtx.currentTime); // Toggle determines actual volume

  synthNodes.noiseNode.connect(synthNodes.rainFilter);
  synthNodes.rainFilter.connect(synthNodes.rainGain);
  synthNodes.rainGain.connect(synthNodes.masterGain);

  // Route pink noise to Ocean swell modulator
  synthNodes.oceanFilter = audioCtx.createBiquadFilter();
  synthNodes.oceanFilter.type = 'bandpass';
  synthNodes.oceanFilter.frequency.setValueAtTime(450, audioCtx.currentTime);
  synthNodes.oceanFilter.Q.setValueAtTime(0.7, audioCtx.currentTime);

  synthNodes.oceanGain = audioCtx.createGain();
  synthNodes.oceanGain.gain.setValueAtTime(0.0, audioCtx.currentTime);

  // Create Ocean LFO swell at 0.08Hz (~12 sec swells)
  synthNodes.oceanLfo = audioCtx.createOscillator();
  synthNodes.oceanLfo.frequency.setValueAtTime(0.08, audioCtx.currentTime);
  synthNodes.oceanLfoGain = audioCtx.createGain();
  synthNodes.oceanLfoGain.gain.setValueAtTime(0.15, audioCtx.currentTime); // Ocean swell depth
  
  synthNodes.oceanLfo.connect(synthNodes.oceanLfoGain);
  synthNodes.oceanLfoGain.connect(synthNodes.oceanGain.gain);
  synthNodes.oceanLfo.start();

  synthNodes.noiseNode.connect(synthNodes.oceanFilter);
  synthNodes.oceanFilter.connect(synthNodes.oceanGain);
  synthNodes.oceanGain.connect(synthNodes.masterGain);

  // Set default active components based on checkboxes
  toggleSynthComponent('pad', document.getElementById('synth-pad-toggle').checked);
  toggleSynthComponent('rain', document.getElementById('synth-rain-toggle').checked);
  toggleSynthComponent('ocean', document.getElementById('synth-ocean-toggle').checked);

  isPlaying = true;
  document.getElementById('track-vinyl').classList.add('playing');
  document.getElementById('play-icon').className = 'fa-solid fa-pause';
}

function toggleSynthComponent(type, active) {
  if (!audioCtx) return;
  const targetGain = active ? 0.7 : 0.0;
  
  if (type === 'pad' && synthNodes.padGainNode) {
    synthNodes.padGainNode.gain.setTargetAtTime(active ? 1.0 : 0.0, audioCtx.currentTime, 0.5);
  } else if (type === 'rain' && synthNodes.rainGain) {
    synthNodes.rainGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.4);
  } else if (type === 'ocean' && synthNodes.oceanGain) {
    // If ocean is toggled on, it uses LFO modulation so base gain can be set to allow LFO variations
    synthNodes.oceanGain.gain.setTargetAtTime(active ? 0.25 : 0.0, audioCtx.currentTime, 0.8);
  }
}

function stopSynth() {
  // Disconnect and stop all nodes to clean up memory
  for (const nodeKey in synthNodes) {
    if (synthNodes[nodeKey]) {
      try {
        synthNodes[nodeKey].stop();
      } catch(e){}
      try {
        synthNodes[nodeKey].disconnect();
      } catch(e){}
      synthNodes[nodeKey] = null;
    }
  }
  
  isPlaying = false;
  document.getElementById('track-vinyl').classList.remove('playing');
  document.getElementById('play-icon').className = 'fa-solid fa-play';
}

// --- Beat Detection & Genre Classifier ---
function analyzeAudio(freqData, waveData) {
  // 1. Calculate instant Bass energy (bins 0 to 10 - under ~170Hz)
  let bassEnergy = 0;
  const bassBinCount = 10;
  for (let i = 0; i < bassBinCount; i++) {
    bassEnergy += freqData[i];
  }
  bassEnergy /= bassBinCount;

  // 2. Add to history
  beatHistory.push(bassEnergy);
  if (beatHistory.length > BEAT_HISTORY_MAX) {
    beatHistory.shift();
  }

  // 3. Compute local average bass energy
  let avgBassEnergy = 0;
  for (let i = 0; i < beatHistory.length; i++) {
    avgBassEnergy += beatHistory[i];
  }
  avgBassEnergy /= Math.max(1, beatHistory.length);

  // 4. Check for Beat trigger
  if (beatCooldown > 0) {
    beatCooldown--;
  }

  // Beat is detected if instant energy is significantly above average and cooldown is over
  if (bassEnergy > avgBassEnergy * beatThreshold && bassEnergy > 30 && beatCooldown === 0) {
    triggerBeat(bassEnergy / 255);
    beatCooldown = 12; // Lower cooldown (~200ms) for more responsiveness
  }

  // Decaying visual beat factor for rendering
  instantBeatIntensity *= 0.90; // Slower decay for more visible holding pulses
  beatScale = 1.0 + instantBeatIntensity * 0.22; // Increased scale factor from 0.12 to 0.22 for massive visibility!

  // 5. Automate Genre Detection & Theme Matching
  if (isAutoTheme && freqData.length > 0) {
    classifyGenreAndTheme(freqData);
  }
}

function triggerBeat(strength) {
  instantBeatIntensity = Math.min(1.0, strength * 1.6);
  
  // Rotate the central disc on beat
  beatRotation += 20 + Math.random() * 25;

  // Spawn visual sparkles inside particles list on beat in ALL modes!
  const burstCount = Math.floor(10 + Math.random() * 15); // Spawn more particles!
  for (let i = 0; i < burstCount; i++) {
    particles.push(createBeatBurstParticle());
    if (particles.length > PARTICLE_COUNT + 100) {
      particles.shift(); // Keep count bounds
    }
  }
}

function createBeatBurstParticle() {
  const angle = Math.random() * Math.PI * 2;
  const orbRadius = 90 * beatScale;
  const speed = 5 + Math.random() * 10;
  return {
    x: window.innerWidth / 2 + Math.cos(angle) * orbRadius,
    y: window.innerHeight / 2 + Math.sin(angle) * orbRadius,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle: angle,
    speed: speed,
    radius: 2.5 + Math.random() * 5.0, // Sizable bursts
    color: getThemeNeonColor(0.75 + Math.random() * 0.25), // Bright glowing neon colors
    distance: orbRadius,
    orbitSpeed: (0.008 + Math.random() * 0.015) * (Math.random() > 0.5 ? 1 : -1),
    decay: 0.88 + Math.random() * 0.04
  };
}

let lastThemeChangeTime = 0;
function classifyGenreAndTheme(freqData) {
  const now = Date.now();
  if (now - lastThemeChangeTime < 4500) return;

  // Compute energy bands
  let lowSum = 0;   // Bass
  let midSum = 0;   // Mids (vocals/guitars)
  let highSum = 0;  // Highs (treble/drums)
  
  const midStart = 12;
  const highStart = 60;
  const maxBin = 150;

  for (let i = 0; i < freqData.length; i++) {
    if (i < midStart) lowSum += freqData[i];
    else if (i < highStart) midSum += freqData[i];
    else if (i < maxBin) highSum += freqData[i];
  }

  const avgLow = lowSum / midStart;
  const avgMid = midSum / (highStart - midStart);
  const avgHigh = highSum / (maxBin - highStart);

  // Genre detection heuristics across 8 themes
  let detectedTheme = 'ambient';

  if (avgLow > 135 && avgHigh > 95) {
    detectedTheme = 'cyberpunk';
  } else if (avgLow > 105 && avgHigh > 75) {
    detectedTheme = 'electronic';
  } else if (avgLow > 85 && avgMid > 95) {
    detectedTheme = 'rock';
  } else if (avgLow > 60 && avgMid > 65 && avgHigh > 45) {
    detectedTheme = 'ocean';
  } else if (avgLow > 45 && avgMid > 50 && avgHigh < 30) {
    detectedTheme = 'lofi';
  } else if (avgLow > 30 && avgMid > 35 && avgHigh < 20) {
    detectedTheme = 'forest';
  } else if (avgLow < 25 && avgMid < 25) {
    detectedTheme = 'cosmic';
  } else {
    detectedTheme = 'ambient';
  }

  if (detectedTheme !== currentTheme) {
    applyTheme(detectedTheme);
    lastThemeChangeTime = now;
  }
}

function applyTheme(themeName) {
  if (!THEME_STYLES[themeName]) return;
  currentTheme = themeName;
  
  const style = THEME_STYLES[themeName];
  const root = document.documentElement;
  
  // Remove any theme classes (includes new themes)
  document.body.classList.remove(
    'theme-ambient', 'theme-lofi', 'theme-electronic', 'theme-rock',
    'theme-cosmic', 'theme-ocean', 'theme-forest', 'theme-cyberpunk'
  );
  
  // Add target theme class
  document.body.classList.add(`theme-${themeName}`);

  // Apply variables in JS styling to ensure canvas animations are in sync
  root.style.setProperty('--accent-color', style.accentColor);
  root.style.setProperty('--accent-rgb', style.accentRgb);
  
  // Set UI Display badge
  const genreBadge = document.getElementById('display-genre');
  if (currentSourceType === 'synth') {
    genreBadge.innerText = "Ambient";
  } else {
    genreBadge.innerText = style.displayName;
  }
}

// --- Animation Render Loop ---
function runVisualizerLoop() {
  animationFrameId = requestAnimationFrame(runVisualizerLoop);
  
  if (!analyserNode) return;

  const bufferLength = analyserNode.frequencyBinCount;
  const freqData = new Uint8Array(bufferLength);
  const waveData = new Uint8Array(bufferLength);
  
  analyserNode.getByteFrequencyData(freqData);
  analyserNode.getByteTimeDomainData(waveData);

  // Audio analysis & beat triggers
  analyzeAudio(freqData, waveData);

  // Update Dynamic CSS variables based on beat settings
  const root = document.documentElement;
  root.style.setProperty('--beat-scale', beatScale);
  root.style.setProperty('--beat-glow', `0px 0px ${10 + instantBeatIntensity * 30}px rgba(var(--accent-rgb), ${0.2 + instantBeatIntensity * 0.6})`);
  root.style.setProperty('--beat-rotation', `${beatRotation}deg`);
  root.style.setProperty('--beat-intensity', instantBeatIntensity);

  // Update HTML timeline progress slider if source is file
  if (currentSourceType === 'file' && isPlaying) {
    const elapsed = audioCtx.currentTime - fileStartTime;
    const progressPercent = Math.min(100, (elapsed / fileDuration) * 100);
    document.getElementById('progress-fill').style.width = `${progressPercent}%`;
    document.getElementById('time-current').innerText = formatTime(elapsed);
  }

  // Render Visuals
  renderVisuals(freqData, waveData);
}

function renderVisuals(freqData, waveData) {
  const style = THEME_STYLES[currentTheme];
  
  // Clear Canvas with a transparent fade to create glowing trails
  ctx.fillStyle = `${style.bgColor1}28`; // Hex color + opacity (28 = ~15% alpha)
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Background Beat Flash - makes beats highly visible and beautiful
  if (instantBeatIntensity > 0.05) {
    ctx.fillStyle = `rgba(var(--accent-rgb), ${instantBeatIntensity * 0.15})`; // Saturated flash
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const baseRadius = 90 * beatScale;

  // Calculate frequency averages
  let bass = 0, mid = 0, high = 0;
  
  // Bass: bins 0 to 12 (~150Hz)
  for (let i = 0; i <= 12; i++) bass += freqData[i] || 0;
  bass /= 13;

  // Mids: bins 13 to 60 (150Hz - ~1000Hz)
  for (let i = 13; i <= 60; i++) mid += freqData[i] || 0;
  mid /= 48;

  // Highs: bins 61 to 160 (1000Hz - ~2500Hz)
  for (let i = 61; i <= 160; i++) high += freqData[i] || 0;
  high /= 100;

  // Render unified particles (it is now the ONLY visualizer overlay!)
  // We use screen composite blending to make overlapping particles look extremely bright & glowing
  ctx.globalCompositeOperation = 'screen';
  updateAndDrawParticles(centerX, centerY, baseRadius, bass, mid, high);
  ctx.globalCompositeOperation = 'source-over';
}

// --- Unified Particle System Engine ---
function updateAndDrawParticles(centerX, centerY, baseRadius, bass, mid, high) {
  particles.forEach((p) => {
    // 1. Move particles differently depending on visualizer style
    if (currentVisualizerMode === 'vortex') {
      // Orbit around center
      p.angle += p.orbitSpeed * (1 + (bass / 255) * 5.0);
      p.distance += p.speed * ((bass / 255) * 4.0 - 0.2); // expand on beats, contract slightly
      
      // Reset if out of screen bounds or decay is low
      if (p.distance > Math.max(canvas.width, canvas.height) * 0.85 || p.decay < 0.85) {
        Object.assign(p, createParticle(false));
      }
      p.x = centerX + Math.cos(p.angle) * p.distance;
      p.y = centerY + Math.sin(p.angle) * p.distance;
    } 
    else if (currentVisualizerMode === 'chaos') {
      // Brownian random walk steered by mids
      const wanderForce = 0.2 + (mid / 255) * 2.2;
      p.vx += (Math.random() - 0.5) * wanderForce;
      p.vy += (Math.random() - 0.5) * wanderForce;
      
      // Drag/friction to keep stable
      p.vx *= 0.96;
      p.vy *= 0.96;
      
      // Move speed scales with bass
      const speedMult = 1.0 + (bass / 255) * 4.0;
      p.x += p.vx * speedMult;
      p.y += p.vy * speedMult;

      // Wrap around bounds or bounce
      if (p.x < 0) { p.x = canvas.width; }
      else if (p.x > canvas.width) { p.x = 0; }
      if (p.y < 0) { p.y = canvas.height; }
      else if (p.y > canvas.height) { p.y = 0; }
    } 
    else if (currentVisualizerMode === 'flow') {
      // Drifts upwards like bubbles
      const riseSpeed = p.speed * (0.8 + (bass / 255) * 5.0);
      p.y -= riseSpeed;
      p.x += Math.sin(p.y / 35) * 0.7 + (Math.random() - 0.5) * (mid / 255) * 4.0; // snake movement + mid turbulence

      // Reset when off-screen top
      if (p.y < -20) {
        p.y = canvas.height + 20;
        p.x = Math.random() * canvas.width;
        p.vx = (Math.random() - 0.5) * 2;
      }
    } 
    else if (currentVisualizerMode === 'burst') {
      // Explode radially from center
      const speedMult = 1.0 + (bass / 255) * 10.0;
      p.x += Math.cos(p.angle) * p.speed * speedMult;
      p.y += Math.sin(p.angle) * p.speed * speedMult;
      
      // Reset if out of screen bounds
      const distFromCenter = Math.hypot(p.x - centerX, p.y - centerY);
      if (distFromCenter > Math.max(canvas.width, canvas.height) * 0.75) {
        Object.assign(p, createParticle(false));
        p.distance = 10;
      }
    }

    // 2. Mouse gravity attract/repel field
    if (mouse.active) {
      const dx = mouse.x - p.x;
      const dy = mouse.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 220) {
        // Attract under low energy, repel on strong beats
        const factor = (instantBeatIntensity > 0.4) ? -5.0 : 2.5;
        p.x += (dx / dist) * factor;
        p.y += (dy / dist) * factor;
      }
    }

    // 3. Draw Particle on Canvas (Glow shadow depth scales with high frequency energy!)
    ctx.shadowBlur = 4 + (high / 255) * 20 + instantBeatIntensity * 12;
    ctx.shadowColor = p.color;

    // Radius sparkles with high frequency notes
    const radiusScale = beatScale + (high / 255) * 0.6;
    const particleRadius = Math.max(0.5, p.radius * radiusScale);

    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particleRadius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.shadowBlur = 0; // Reset shadow

    // Handle beatburst decays
    if (p.decay < 0.98) {
      if (currentVisualizerMode === 'vortex') {
        p.distance += p.speed * 1.5;
      }
      p.radius *= p.decay;
    }
  });
}

// --- Helper Functions ---
function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}
