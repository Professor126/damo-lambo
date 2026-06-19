// Global Variables & Configuration
const TOTAL_FRAMES = 270;
const INITIAL_PRELOAD_COUNT = 30; // Frames needed before landing page is shown
const canvas = document.getElementById('scrolly-canvas');
const ctx = canvas.getContext('2d');
const canvasContainer = document.getElementById('canvas-container');
const scrollBar = document.getElementById('scroll-bar');
const loader = document.getElementById('loader');
const loaderProgress = document.getElementById('loader-progress');
const loaderStatus = document.getElementById('loader-status');

// Preloading states
const images = [];
let loadedCount = 0;
let initialPreloadComplete = false;
let bgColors = [];

// Interpolated scroll variables
let targetFrame = 0;
let currentFrame = 0;
const lerpFactor = 0.12; // Controls inertia smoothness (lower is smoother/slower)

// Audio Synthesizer States
let audioCtx = null;
let engineSynth = null;
let lastScrollY = window.scrollY;
let lastScrollTime = Date.now();
let scrollVelocity = 0;
let isAudioActive = false;

// 1. Fetch Background Colors & Preload Initial Frames
async function init() {
  try {
    // Set Canvas initial size
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Fetch dynamic frame colors
    const response = await fetch('/lambo4k_colors.json');
    bgColors = await response.json();
  } catch (err) {
    console.warn('Failed to load colors JSON, using default dark backgrounds', err);
    // Fill with default dark theme color if color json fails
    bgColors = Array(TOTAL_FRAMES).fill('rgb(5,5,5)');
  }

  // Preload first batch of frames to render the hero immediately
  preloadFramesProgressively();
}

// 2. Dynamic Progressive Loader
function preloadFramesProgressively() {
  // We prioritize loading the first frames, then load the rest in sequence
  let loadedInitial = 0;

  for (let i = 0; i < TOTAL_FRAMES; i++) {
    const img = new Image();
    // Image source path served by Express
    img.src = `/lambo4k/lambo4k_${String(i).padStart(5, '0')}.jpg`;
    images[i] = { img, loaded: false };

    const handleFrameComplete = () => {
      images[i].loaded = true;
      loadedCount++;

      // Track initial preload frames
      if (i < INITIAL_PRELOAD_COUNT) {
        loadedInitial++;
        const percent = Math.round((loadedInitial / INITIAL_PRELOAD_COUNT) * 100);
        loaderProgress.style.width = `${percent}%`;
        loaderStatus.textContent = `IGNITING V10 ENGINE... [${percent}%]`;

        if (loadedInitial === INITIAL_PRELOAD_COUNT && !initialPreloadComplete) {
          revealPage();
        }
      }

      // Check if all images finished preloading in background
      if (loadedCount === TOTAL_FRAMES) {
        console.log('All 270 frames fully loaded in background.');
      }
    };

    img.onload = () => {
      handleFrameComplete();
    };

    img.onerror = () => {
      console.error(`Error preloading frame ${i}`);
      handleFrameComplete();
    };
  }
}

// 3. Reveal landing page once initial frames are ready
function revealPage() {
  initialPreloadComplete = true;
  
  // Fade out loader screen
  loader.classList.add('fade-out');
  
  // Draw the initial frame (frame 0)
  if (images[0] && images[0].loaded) {
    drawFrame(images[0].img);
  }
  
  // Start the animation loop
  requestAnimationFrame(animationLoop);
}

// 4. Center-Cover Canvas Drawing Engine
function drawFrame(img) {
  if (!img) return;

  // Clear previous frame
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const imgRatio = img.width / img.height;
  const canvasRatio = canvas.width / canvas.height;

  let drawWidth, drawHeight, x, y;

  if (canvasRatio > imgRatio) {
    // Canvas is wider than image (e.g. wide monitor) - fit width, center height
    drawWidth = canvas.width;
    drawHeight = canvas.width / imgRatio;
    x = 0;
    y = (canvas.height - drawHeight) / 2;
  } else {
    // Canvas is taller than image (e.g. mobile display) - fit height, center width
    drawHeight = canvas.height;
    drawWidth = canvas.height * imgRatio;
    x = (canvas.width - drawWidth) / 2;
    y = 0;
  }

  // Draw image
  ctx.drawImage(img, x, y, drawWidth, drawHeight);
}

// Helper to find the nearest loaded image to prevent empty screen flickering
function getClosestLoadedImage(index) {
  if (images[index] && images[index].loaded) {
    return images[index].img;
  }

  // Search left and right for nearest loaded frame
  let left = index - 1;
  let right = index + 1;

  while (left >= 0 || right < TOTAL_FRAMES) {
    if (left >= 0 && images[left] && images[left].loaded) {
      return images[left].img;
    }
    if (right < TOTAL_FRAMES && images[right] && images[right].loaded) {
      return images[right].img;
    }
    left--;
    right++;
  }
  return null;
}

// 5. Canvas Resize Handler
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  
  // Redraw current frame immediately on resize
  const activeIndex = Math.round(currentFrame);
  const img = getClosestLoadedImage(activeIndex);
  if (img) {
    drawFrame(img);
  }
}

// 6. Inertial Rendering Animation Loop
function animationLoop() {
  // Smoothly interpolate current frame index toward target frame
  currentFrame += (targetFrame - currentFrame) * lerpFactor;

  // Clamp current frame inside array range
  const activeIndex = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(currentFrame)));

  // Render current frame
  const img = getClosestLoadedImage(activeIndex);
  if (img) {
    drawFrame(img);

    // Apply precalculated background colors for seamless edges
    if (bgColors && bgColors[activeIndex]) {
      const color = bgColors[activeIndex];
      canvasContainer.style.backgroundColor = color;
      document.body.style.backgroundColor = color;
    }
  }

  // Fade text sections based on scroll
  const scrollFraction = window.scrollY / getScrollableHeight();
  animateSections(scrollFraction);

  // Update navbar scroll background blur behavior
  const navbar = document.getElementById('navbar');
  if (window.scrollY > 50) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }

  // Calculate scroll velocity for the audio engine pitch
  calculateScrollVelocity();

  // Continue render loop
  requestAnimationFrame(animationLoop);
}

// 7. Scroll Target Calculation
window.addEventListener('scroll', () => {
  const scrollable = getScrollableHeight();
  if (scrollable <= 0) return;

  const scrollFraction = window.scrollY / scrollable;
  // Map scroll 0-1 to frame indices 0-269
  targetFrame = Math.max(0, Math.min(TOTAL_FRAMES - 1, scrollFraction * (TOTAL_FRAMES - 1)));
  
  // Update navbar progress bar indicator
  scrollBar.style.width = `${scrollFraction * 100}%`;
});

function getScrollableHeight() {
  return document.documentElement.scrollHeight - window.innerHeight;
}

// 8. Story Overlay Section Transition Manager
function animateSections(p) {
  // Normalized checkpoints for layout section triggers with plateaus (peakStart to peakEnd)
  const sections = [
    { id: 'sec-hero', start: 0.0, peakStart: 0.0, peakEnd: 0.22, end: 0.30 },
    { id: 'sec-engine', start: 0.30, peakStart: 0.38, peakEnd: 0.48, end: 0.54 },
    { id: 'sec-aero', start: 0.54, peakStart: 0.60, peakEnd: 0.70, end: 0.76 },
    { id: 'sec-exhaust', start: 0.76, peakStart: 0.82, peakEnd: 0.88, end: 0.92 },
    { id: 'sec-cta', start: 0.92, peakStart: 0.95, peakEnd: 1.0, end: 1.0 }
  ];

  sections.forEach(sec => {
    const wrapper = document.querySelector(`#${sec.id} .content-wrapper`);
    if (!wrapper) return;

    if (p >= sec.start && p <= sec.end) {
      let opacity = 0;

      if (p < sec.peakStart) {
        // Fade in
        opacity = (p - sec.start) / (sec.peakStart - sec.start);
      } else if (p > sec.peakEnd) {
        // Fade out
        opacity = 1 - (p - sec.peakEnd) / (sec.end - sec.peakEnd);
      } else {
        // Stays fully visible (plateau)
        opacity = 1.0;
      }

      // Keep opacity solid at 1.0 for the final CTA block once it reaches peak
      if (sec.id === 'sec-cta' && p >= sec.peakStart) {
        opacity = 1.0;
      }

      wrapper.style.opacity = opacity;
      wrapper.classList.add('active');

      // Subtle parallax slide-up effect
      const translateY = 40 * (1 - opacity);
      wrapper.style.transform = `translateY(${translateY}px)`;
    } else {
      wrapper.style.opacity = 0;
      wrapper.classList.remove('active');
    }
  });
}

// 9. V10 Sound Synthesizer Engine (Web Audio API)
// Creates a mechanical engine roar dynamically by combining harmonics and frequency modulation
class V10EngineSound {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Create base gain node
    this.mainGain = this.ctx.createGain();
    this.mainGain.gain.value = 0.0; // Started at mute
    
    // Low pass filter to create deep, muffled car-body chamber growl
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 180; // deep base
    this.filter.Q.value = 3.5;

    // Connect nodes
    this.mainGain.connect(this.filter);
    this.filter.connect(this.ctx.destination);

    // Setup 5 detuned oscillators to simulate multiple cylinders/firing pulses of V10
    this.oscillators = [];
    this.gains = [];
    
    // V10 firing frequencies
    const harmonics = [1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0];
    
    harmonics.forEach((harmonic, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = 28 * harmonic; // Fundamental idle 28Hz
      
      const gain = this.ctx.createGain();
      gain.gain.value = 0.08 / harmonic; // Muted higher harmonics

      osc.connect(gain);
      gain.connect(this.mainGain);
      osc.start();
      
      this.oscillators.push({ osc, baseFreq: 28 * harmonic });
      this.gains.push(gain);
    });

    // Create a noise node to add cylinder exhaust breath/friction noise
    this.createNoiseGenerator();
  }

  createNoiseGenerator() {
    const bufferSize = 2 * this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    this.noiseFilter = this.ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 220;
    this.noiseFilter.Q.value = 1.0;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.008; // very subtle friction rumble

    whiteNoise.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.mainGain);
    
    whiteNoise.start();
    this.whiteNoise = whiteNoise;
  }

  // Update engine pitch/volume based on scroll velocity and scroll position (exhaust zone)
  updateEngineState(rpmMultiplier, velocity) {
    if (this.ctx.state === 'suspended') return;

    // Smoothly interpolate the values to avoid sudden frequency audio clicks
    const now = this.ctx.currentTime;

    // Fundamental multiplier based on scroll speed (revs engine) and current scroll position
    const fundamentalFreq = 28 * rpmMultiplier;

    // Pitch sweep
    this.oscillators.forEach((oscObj, idx) => {
      const harmonic = oscObj.baseFreq / 28;
      const targetFreq = fundamentalFreq * harmonic;
      oscObj.osc.frequency.setTargetAtTime(targetFreq, now, 0.15);
    });

    // Dynamically adjust low-pass filter to let more high-pitched engine sound out during revs
    const filterFreq = 180 + (rpmMultiplier * 150) + (velocity * 200);
    this.filter.frequency.setTargetAtTime(Math.min(2200, filterFreq), now, 0.1);

    // Dynamic Volume: volume scales up with velocity and increases specifically in the exhaust reveal segment (frame index 170-230)
    let volumeTarget = 0.12; // base volume when sound is enabled
    
    // Add velocity volume increase
    volumeTarget += Math.min(0.2, velocity * 0.15);

    // Increase volume specifically when zooming in/out of the exhaust (around 65% to 85% scroll)
    const frameIndex = Math.round(currentFrame);
    if (frameIndex >= 160 && frameIndex <= 230) {
      // Peak exhaust audio level
      const factor = 1 - Math.abs(frameIndex - 195) / 35; // 1.0 at frame 195, 0.0 at edges
      volumeTarget += factor * 0.25;
      
      // Open the filter wide for aggressive direct exhaust sounds
      this.filter.frequency.setTargetAtTime(1400 + (factor * 800), now, 0.05);
    }

    this.mainGain.gain.setTargetAtTime(volumeTarget, now, 0.1);
  }

  start() {
    this.ctx.resume();
    // Fade volume in
    this.mainGain.gain.setTargetAtTime(0.12, this.ctx.currentTime, 0.5);
  }

  stop() {
    // Fade volume out
    this.mainGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.3);
  }
}

// 10. Scroll Velocity Tracker
function calculateScrollVelocity() {
  const now = Date.now();
  const timeDiff = now - lastScrollTime;
  
  if (timeDiff > 0) {
    const scrollDiff = Math.abs(window.scrollY - lastScrollY);
    
    // Velocity calculation: pixels per millisecond
    const instantVelocity = scrollDiff / timeDiff;
    
    // Inertial easing back to zero velocity
    scrollVelocity += (instantVelocity - scrollVelocity) * 0.08;
    
    lastScrollY = window.scrollY;
    lastScrollTime = now;
  }

  // Update V10 Engine pitches and volumes
  if (isAudioActive && engineSynth) {
    // Scroll velocity dictates the RPM scaling
    // Minimum engine multiplier is 1.0 (idle 800 RPM), max is 6.5 (idle ~5200 RPM)
    const rpmMultiplier = 1.0 + Math.min(5.5, scrollVelocity * 8.5);
    engineSynth.updateEngineState(rpmMultiplier, scrollVelocity);
  }
}

// 11. Audio Buttons Click Event Handler
const audioToggle = document.getElementById('audio-toggle');
const audioPrompt = document.getElementById('audio-prompt');

function enableAudio() {
  if (!engineSynth) {
    engineSynth = new V10EngineSound();
  }
  
  engineSynth.start();
  isAudioActive = true;
  audioToggle.classList.add('active');
  audioPrompt.classList.remove('active');
}

function disableAudio() {
  if (engineSynth) {
    engineSynth.stop();
  }
  isAudioActive = false;
  audioToggle.classList.remove('active');
}

audioToggle.addEventListener('click', () => {
  if (isAudioActive) {
    disableAudio();
  } else {
    enableAudio();
  }
});

document.getElementById('prompt-accept').addEventListener('click', enableAudio);
document.getElementById('prompt-decline').addEventListener('click', () => {
  audioPrompt.classList.remove('active');
});

// 12. Navbar Interactive Elements (Modals & Home Reset)
document.getElementById('home-nav-link').addEventListener('click', (e) => {
  e.preventDefault();
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
});

// Modals Setup
const modalMappings = [
  { linkId: 'engine-nav-link', modalId: 'engine-modal', closeId: 'close-engine' },
  { linkId: 'aero-nav-link', modalId: 'aero-modal', closeId: 'close-aero' },
  { linkId: 'exhaust-nav-link', modalId: 'exhaust-modal', closeId: 'close-exhaust' }
];

modalMappings.forEach(({ linkId, modalId, closeId }) => {
  const link = document.getElementById(linkId);
  const modal = document.getElementById(modalId);
  const closeBtn = document.getElementById(closeId);

  if (link && modal) {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      modal.classList.add('active');
    });
  }

  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('active');
    });
  }

  if (modal) {
    modal.querySelector('.modal-overlay').addEventListener('click', () => {
      modal.classList.remove('active');
    });
  }
});

// 13. Technical Specification Modal Dialog
const specsNavLink = document.getElementById('specs-nav-link');
const specsModal = document.getElementById('specs-modal');
const closeModalBtn = document.getElementById('close-modal');

specsNavLink.addEventListener('click', (e) => {
  e.preventDefault();
  specsModal.classList.add('active');
});

closeModalBtn.addEventListener('click', () => {
  specsModal.classList.remove('active');
});

specsModal.querySelector('.modal-overlay').addEventListener('click', () => {
  specsModal.classList.remove('active');
});

// 14. Birthday Wish Panel
const wishPanel = document.getElementById('wish-panel');
const btnWish = document.getElementById('cta-wish');
const closeWishBtn = document.getElementById('close-wish');

btnWish.addEventListener('click', () => {
  wishPanel.classList.add('active');
  triggerConfettiExplosion();
});

closeWishBtn.addEventListener('click', () => {
  wishPanel.classList.remove('active');
});

wishPanel.querySelector('.modal-overlay').addEventListener('click', () => {
  wishPanel.classList.remove('active');
});

// Final CTA trigger Engine Sound Enablement & Confetti Celebration
const experienceBtn = document.getElementById('cta-experience');

experienceBtn.addEventListener('click', () => {
  // Trigger ignition sounds and shake canvas
  enableAudio();
  triggerConfettiExplosion();
  
  // Quick canvas vibrating shake effect
  canvasContainer.style.transition = 'transform 0.05s alternate infinite';
  let shakes = 0;
  const shakeInterval = setInterval(() => {
    const dx = (Math.random() - 0.5) * 15;
    const dy = (Math.random() - 0.5) * 15;
    canvas.style.transform = `translate(${dx}px, ${dy}px) scale(1.02)`;
    shakes++;
    if (shakes > 16) {
      clearInterval(shakeInterval);
      canvas.style.transform = 'none';
    }
  }, 50);
});

// 15. Confetti Engine System for Birthday Celebration
const confettiCanvas = document.getElementById('confetti-canvas');
const confettiCtx = confettiCanvas.getContext('2d');

let confettiParticles = [];
let isConfettiLoopActive = false;

function resizeConfettiCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeConfettiCanvas);
resizeConfettiCanvas();

class ConfettiParticle {
  constructor() {
    this.x = Math.random() * confettiCanvas.width;
    this.y = Math.random() * -100 - 20;
    this.size = Math.random() * 8 + 6;
    
    // Apple luxury gradients / Sony blues & cyans / Birthday gold
    const colors = [
      '#0050FF', // Sony Blue
      '#00D6FF', // Cyan
      '#FFD700', // Gold
      '#FF3366', // Rose
      '#FFFFFF', // White
      '#555555'  // Charcoal
    ];
    this.color = colors[Math.floor(Math.random() * colors.length)];
    
    this.speedX = Math.random() * 4 - 2;
    this.speedY = Math.random() * 5 + 4;
    this.rotation = Math.random() * 360;
    this.rotationSpeed = Math.random() * 4 - 2;
  }

  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.rotation += this.rotationSpeed;
  }

  draw() {
    confettiCtx.save();
    confettiCtx.translate(this.x, this.y);
    confettiCtx.rotate((this.rotation * Math.PI) / 180);
    confettiCtx.fillStyle = this.color;
    confettiCtx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    confettiCtx.restore();
  }
}

function triggerConfettiExplosion() {
  // Generate 120 particles
  for (let i = 0; i < 120; i++) {
    confettiParticles.push(new ConfettiParticle());
  }

  // Ignite physics update loop if not active
  if (!isConfettiLoopActive) {
    isConfettiLoopActive = true;
    requestAnimationFrame(confettiLoop);
  }
}

function confettiLoop() {
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

  for (let i = confettiParticles.length - 1; i >= 0; i--) {
    const p = confettiParticles[i];
    p.update();
    p.draw();

    // Remove particles off-screen
    if (p.y > confettiCanvas.height) {
      confettiParticles.splice(i, 1);
    }
  }

  if (confettiParticles.length > 0) {
    requestAnimationFrame(confettiLoop);
  } else {
    isConfettiLoopActive = false;
  }
}

document.getElementById('trigger-confetti').addEventListener('click', triggerConfettiExplosion);

// Run initialization
init();
