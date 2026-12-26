export interface IntroAudioSession {
  ctx: AudioContext | null;
  masterGain: GainNode | null;
  voiceGain: GainNode | null;
  voiceSource: MediaElementAudioSourceNode | null;
  voiceEl: HTMLAudioElement | null;
  activeNodes: AudioNode[];
  segmentRafId: number | null;
  segmentToken: number;
  segmentCleanup: (() => void) | null;
}

export const VOICE_PART_A_START = 1.05;
export const VOICE_PART_A_END = 4.15;
export const VOICE_PART_B_START = 4.55;
export const VOICE_FADE_SEC = 0.03;

export function createEmptyAudioSession(): IntroAudioSession {
  return {
    ctx: null,
    masterGain: null,
    voiceGain: null,
    voiceSource: null,
    voiceEl: null,
    activeNodes: [],
    segmentRafId: null,
    segmentToken: 0,
    segmentCleanup: null,
  };
}

function ensureVoiceGraph(session: IntroAudioSession, muted: boolean): void {
  if (typeof window === 'undefined') return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      if (!session.ctx || session.ctx.state === 'closed') {
        session.ctx = new AudioCtx();
        session.masterGain = session.ctx.createGain();
        session.masterGain.gain.value = muted ? 0 : 1;
        session.masterGain.connect(session.ctx.destination);
        session.voiceGain = session.ctx.createGain();
        session.voiceGain.gain.value = 0;
        session.voiceGain.connect(session.masterGain);
        session.voiceSource = null;
      } else if (!session.voiceGain && session.masterGain) {
        session.voiceGain = session.ctx.createGain();
        session.voiceGain.gain.value = 0;
        session.voiceGain.connect(session.masterGain);
      }
    }
  } catch {
    // Web Audio unavailable
  }

  try {
    if (!session.voiceEl) {
      const audio = new Audio('/audio/voice.wav');
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      session.voiceEl = audio;
    }

    if (session.ctx && session.voiceGain && session.voiceEl && !session.voiceSource) {
      try {
        session.voiceSource = session.ctx.createMediaElementSource(session.voiceEl);
        session.voiceSource.connect(session.voiceGain);
      } catch {
        // Fallback to direct element output if MediaElementSource cannot attach
      }
    }
  } catch {
    // HTMLAudio unavailable
  }
}

function setVoiceEnvelopeGain(session: IntroAudioSession, value: number): void {
  const clamped = Math.max(0, Math.min(1, value));
  if (session.voiceGain && session.ctx && session.ctx.state !== 'closed' && session.voiceSource) {
    try {
      session.voiceGain.gain.setTargetAtTime(clamped, session.ctx.currentTime, 0.004);
      return;
    } catch {
      session.voiceGain.gain.value = clamped;
      return;
    }
  }
  if (session.voiceEl) {
    try {
      session.voiceEl.volume = clamped;
    } catch {
      // iOS volume is read-only; handled by Web Audio gain when attached
    }
  }
}

/**
 * Preloads /audio/voice.wav metadata/buffer before enabling the Enter button so Part A starts
 * smoothly at 1.4s without decode stalls. Includes a 2.5s safety fallback for slow/blocked networks.
 */
export function preloadIntroAudio(session: IntroAudioSession): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();

  try {
    if (!session.voiceEl) {
      const audio = new Audio('/audio/voice.wav');
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      session.voiceEl = audio;
    }

    const audio = session.voiceEl;
    if (audio.readyState >= 3) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        audio.removeEventListener('canplaythrough', done);
        audio.removeEventListener('loadeddata', done);
        audio.removeEventListener('error', done);
        resolve();
      };

      const timer = window.setTimeout(done, 2500);
      audio.addEventListener('canplaythrough', done, { once: true });
      audio.addEventListener('loadeddata', done, { once: true });
      audio.addEventListener('error', done, { once: true });
      try {
        audio.load();
      } catch {
        done();
      }
    });
  } catch {
    return Promise.resolve();
  }
}

/**
 * Synchronously unlocks both Web Audio (sting + fade gain) and HTMLAudioElement
 * (/audio/voice.wav) inside the user's "Enter" tap handler so mobile Safari/Chrome allow playback.
 * Always seeks past 0.00-1.05s ("Hey everyone") so that clip is never played.
 */
export function unlockIntroAudio(
  session: IntroAudioSession,
  initialMuted: boolean
): void {
  if (typeof window === 'undefined') return;
  ensureVoiceGraph(session, initialMuted);

  if (session.ctx && session.ctx.state !== 'closed') {
    try {
      if (session.ctx.state === 'suspended') {
        void session.ctx.resume().catch(() => {});
      }
      const silentBuf = session.ctx.createBuffer(1, 1, 22050);
      const silentSrc = session.ctx.createBufferSource();
      silentSrc.buffer = silentBuf;
      silentSrc.connect(session.ctx.destination);
      silentSrc.start(0);
    } catch {
      // Ignore
    }
  }

  const audio = session.voiceEl;
  if (!audio) return;

  try {
    setVoiceEnvelopeGain(session, 0);
    audio.muted = true;
    // Never park currentTime inside 0.00-1.05s
    try {
      audio.currentTime = VOICE_PART_A_START;
    } catch {
      // Will seek once metadata is loaded
    }

    const unlockToken = session.segmentToken;
    const playPromise = audio.play();
    const finishUnlock = () => {
      // Do not interrupt if playVoiceSegment has already taken ownership of this element
      if (session.segmentToken !== unlockToken) return;
      try {
        audio.pause();
        audio.currentTime = VOICE_PART_A_START;
        audio.muted = initialMuted;
      } catch {
        // Ignore
      }
    };

    if (playPromise) {
      playPromise.then(finishUnlock).catch(() => {
        if (session.segmentToken === unlockToken) {
          audio.muted = initialMuted;
        }
      });
    } else {
      finishUnlock();
    }
  } catch {
    // Graceful silence fallback
  }
}

export function setIntroAudioMuted(session: IntroAudioSession, muted: boolean): void {
  if (session.masterGain && session.ctx && session.ctx.state !== 'closed') {
    try {
      session.masterGain.gain.setTargetAtTime(muted ? 0 : 1, session.ctx.currentTime, 0.015);
    } catch {
      session.masterGain.gain.value = muted ? 0 : 1;
    }
  }
  if (session.voiceEl) {
    session.voiceEl.muted = muted;
  }
}

/**
 * Synthesizes an energetic ~1.34s sting (whoosh -> punchy impact -> bright chord tail)
 * timed cleanly to finish before Part A starts at 1.4s.
 */
export function playIntroSting(session: IntroAudioSession, muted: boolean): void {
  const ctx = session.ctx;
  const master = session.masterGain;
  if (!ctx || !master || ctx.state === 'closed') return;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    master.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime);

    const now = ctx.currentTime;
    const nodes: AudioNode[] = [];

    // 1. Rising noise whoosh (0.00s -> 0.32s)
    const noiseLen = Math.floor(ctx.sampleRate * 0.34);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const channelData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      channelData[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const whooshFilter = ctx.createBiquadFilter();
    whooshFilter.type = 'bandpass';
    whooshFilter.Q.setValueAtTime(1.8, now);
    whooshFilter.frequency.setValueAtTime(240, now);
    whooshFilter.frequency.exponentialRampToValueAtTime(3400, now + 0.28);

    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.0001, now);
    whooshGain.gain.exponentialRampToValueAtTime(0.28, now + 0.22);
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    noiseSrc.connect(whooshFilter);
    whooshFilter.connect(whooshGain);
    whooshGain.connect(master);
    noiseSrc.start(now);
    noiseSrc.stop(now + 0.33);
    nodes.push(noiseSrc, whooshFilter, whooshGain);

    // 2. Punchy sub-bass impact + crisp transient click (0.24s -> 0.68s)
    const hitTime = now + 0.24;
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(148, hitTime);
    subOsc.frequency.exponentialRampToValueAtTime(42, hitTime + 0.22);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, hitTime);
    subGain.gain.linearRampToValueAtTime(0.55, hitTime + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.42);

    subOsc.connect(subGain);
    subGain.connect(master);
    subOsc.start(hitTime);
    subOsc.stop(hitTime + 0.44);
    nodes.push(subOsc, subGain);

    const clickOsc = ctx.createOscillator();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(760, hitTime);
    clickOsc.frequency.exponentialRampToValueAtTime(140, hitTime + 0.055);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.26, hitTime);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.065);

    clickOsc.connect(clickGain);
    clickGain.connect(master);
    clickOsc.start(hitTime);
    clickOsc.stop(hitTime + 0.075);
    nodes.push(clickOsc, clickGain);

    // 3. Bright editorial chord tail (stops at 1.34s so Part A at 1.4s never overlaps)
    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(4200, hitTime);
    chordFilter.frequency.exponentialRampToValueAtTime(1000, now + 1.32);
    chordFilter.connect(master);
    nodes.push(chordFilter);

    const chordNotes = [220.0, 329.63, 440.0, 493.88, 554.37];
    chordNotes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, hitTime);

      const noteGain = ctx.createGain();
      const peak = idx === 0 ? 0.14 : 0.085;
      noteGain.gain.setValueAtTime(0.0001, hitTime);
      noteGain.gain.linearRampToValueAtTime(peak, hitTime + 0.032);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.33);

      osc.connect(noteGain);
      noteGain.connect(chordFilter);
      osc.start(hitTime);
      osc.stop(now + 1.34);
      nodes.push(osc, noteGain);
    });

    session.activeNodes.push(...nodes);
  } catch {
    // Graceful silence fallback
  }
}

export function stopVoiceSegment(session: IntroAudioSession, parkAtSec?: number): void {
  session.segmentToken += 1;
  if (session.segmentRafId !== null) {
    window.cancelAnimationFrame(session.segmentRafId);
    session.segmentRafId = null;
  }
  session.segmentCleanup?.();
  session.segmentCleanup = null;
  setVoiceEnvelopeGain(session, 0);
  if (session.voiceEl) {
    try {
      session.voiceEl.pause();
      if (typeof parkAtSec === 'number') {
        session.voiceEl.currentTime = parkAtSec;
      }
    } catch {
      // Ignore
    }
  }
}

/**
 * Plays a bounded slice of /audio/voice.wav using currentTime seek + rAF exact boundary pause
 * (with timeupdate fallback for background-throttled tabs) and 30ms fade envelopes at cut edges.
 */
export function playVoiceSegment(
  session: IntroAudioSession,
  opts: {
    start: number;
    end: number | null;
    parkAfterSec?: number;
    muted: boolean;
    onEnded?: () => void;
    onError?: () => void;
  }
): void {
  if (typeof window === 'undefined') {
    opts.onError?.();
    return;
  }

  ensureVoiceGraph(session, opts.muted);
  const audio = session.voiceEl;
  if (!audio) {
    opts.onError?.();
    return;
  }

  if (session.segmentRafId !== null) {
    window.cancelAnimationFrame(session.segmentRafId);
    session.segmentRafId = null;
  }
  session.segmentCleanup?.();
  session.segmentCleanup = null;

  const token = ++session.segmentToken;
  const { start, end, parkAfterSec, muted, onEnded, onError } = opts;

  if (session.ctx && session.ctx.state === 'suspended') {
    void session.ctx.resume().catch(() => {});
  }

  setVoiceEnvelopeGain(session, 0);
  audio.muted = muted;

  try {
    audio.pause();
    audio.currentTime = start;
  } catch {
    // Retry seek cleanly below if needed
  }

  let endedHandled = false;
  const detach = () => {
    audio.removeEventListener('ended', handleNativeEnded);
    audio.removeEventListener('error', handleNativeError);
    audio.removeEventListener('timeupdate', handleTimeUpdate);
  };

  const finish = (viaError: boolean) => {
    if (endedHandled || session.segmentToken !== token) return;
    endedHandled = true;
    if (session.segmentRafId !== null) {
      window.cancelAnimationFrame(session.segmentRafId);
      session.segmentRafId = null;
    }
    detach();
    if (session.segmentCleanup === detach) {
      session.segmentCleanup = null;
    }
    setVoiceEnvelopeGain(session, 0);
    try {
      audio.pause();
      if (typeof parkAfterSec === 'number') {
        audio.currentTime = parkAfterSec;
      }
    } catch {
      // Ignore
    }
    if (viaError) {
      onError?.();
    } else {
      onEnded?.();
    }
  };

  const checkProgress = (): boolean => {
    if (endedHandled || session.segmentToken !== token) return true;

    const current = audio.currentTime;
    const duration =
      Number.isFinite(audio.duration) && audio.duration > start + 0.1
        ? audio.duration
        : 8.016;
    const effectiveEnd = end ?? duration;

    // Keep gain at 0 if browser hasn't finished seeking to `start` yet (never leak 0.00-1.05s)
    if (current < start - 0.08) {
      setVoiceEnvelopeGain(session, 0);
    } else {
      const fadeIn = Math.min(1, Math.max(0, (current - start) / VOICE_FADE_SEC));
      const fadeOut = Math.min(1, Math.max(0, (effectiveEnd - current) / VOICE_FADE_SEC));
      setVoiceEnvelopeGain(session, Math.min(fadeIn, fadeOut));
    }

    if (audio.ended || current >= effectiveEnd - 0.008) {
      finish(false);
      return true;
    }
    return false;
  };

  const handleNativeEnded = () => finish(false);
  const handleNativeError = () => finish(true);
  const handleTimeUpdate = () => {
    checkProgress();
  };

  session.segmentCleanup = detach;
  audio.addEventListener('ended', handleNativeEnded);
  audio.addEventListener('error', handleNativeError);
  audio.addEventListener('timeupdate', handleTimeUpdate);

  const watch = () => {
    if (checkProgress()) return;
    session.segmentRafId = window.requestAnimationFrame(watch);
  };

  try {
    const playPromise = audio.play();
    if (playPromise) {
      playPromise
        .then(() => {
          if (session.segmentToken !== token) return;
          if (Math.abs(audio.currentTime - start) > 0.25) {
            try {
              audio.currentTime = start;
            } catch {
              // Ignore
            }
          }
          session.segmentRafId = window.requestAnimationFrame(watch);
        })
        .catch(() => {
          finish(true);
        });
    } else {
      session.segmentRafId = window.requestAnimationFrame(watch);
    }
  } catch {
    finish(true);
  }
}

export function stopAllIntroAudio(session: IntroAudioSession): void {
  session.segmentToken += 1;
  if (session.segmentRafId !== null) {
    window.cancelAnimationFrame(session.segmentRafId);
    session.segmentRafId = null;
  }
  session.segmentCleanup?.();
  session.segmentCleanup = null;

  if (session.masterGain && session.ctx && session.ctx.state !== 'closed') {
    try {
      session.masterGain.gain.setValueAtTime(0, session.ctx.currentTime);
    } catch {
      // Ignore
    }
  }
  setVoiceEnvelopeGain(session, 0);

  for (const node of session.activeNodes) {
    try {
      if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
        (node as AudioScheduledSourceNode).stop();
      }
      node.disconnect();
    } catch {
      // Node may already be stopped
    }
  }
  session.activeNodes = [];

  if (session.voiceEl) {
    try {
      session.voiceEl.pause();
      session.voiceEl.currentTime = VOICE_PART_A_START;
    } catch {
      // Ignore
    }
  }
}
