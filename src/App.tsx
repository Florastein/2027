import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FireworksCanvas, type FireworksCanvasHandle } from './components/FireworksCanvas';
import { soundEngine } from './utils/sound';

type TimerMode = 'timer30' | 'midnight';

const THIRTY_MINUTES_MS = 30 * 60 * 1000;
const BACKDROP_SRC = '/src/assets/images/midnight_2027_backdrop_1798748999306.jpg';
const LOGO_SRC = 'https://pub-60530d3ac70a47209aeac2c11f3ae0da.r2.dev/2.png';
const TARGET_2027_MS = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();

const PRESETS = [
  { label: '30m', seconds: 30 * 60 },
  { label: '15m', seconds: 15 * 60 },
  { label: '5m', seconds: 5 * 60 },
  { label: '1m', seconds: 60 },
  { label: '10s', seconds: 10 },
] as const;

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function getMilestonePhrase(remainingSeconds: number, mode: TimerMode): string {
  if (remainingSeconds <= 0) return 'Welcome to 2027';
  if (remainingSeconds <= 10) return 'Crossing over into 2027';
  if (remainingSeconds <= 60) return 'The final minute of 2026';
  if (remainingSeconds <= 3 * 60) return 'Moments away from the new year';
  if (remainingSeconds <= 5 * 60) return 'Five minutes to step into 2027';
  if (remainingSeconds <= 10 * 60) return 'Ten minutes to crossover';
  if (remainingSeconds <= 15 * 60) return 'The final quarter hour of 2026';
  if (remainingSeconds <= 20 * 60) return 'Twenty minutes left in the evening';
  if (mode === 'midnight' && remainingSeconds > 30 * 60) {
    return 'Gathering together for crossover night';
  }
  return 'Thirty minutes to cross over into 2027';
}

export default function App() {
  const [mode, setMode] = useState<TimerMode>('timer30');
  const [remainingMs, setRemainingMs] = useState<number>(THIRTY_MINUTES_MS);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [backdropFailed, setBackdropFailed] = useState<boolean>(false);
  const [logoFailed, setLogoFailed] = useState<boolean>(false);
  const [celebrating, setCelebrating] = useState<boolean>(false);

  const fireworksRef = useRef<FireworksCanvasHandle | null>(null);
  const endTimeRef = useRef<number>(Date.now() + THIRTY_MINUTES_MS);
  const lastWholeSecRef = useRef<number>(Math.ceil(THIRTY_MINUTES_MS / 1000));
  const hasCelebratedRef = useRef<boolean>(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Sync audio engine setting
  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      if (next) {
        soundEngine.playTick(true);
      }
      return next;
    });
  }, []);

  // Trigger grand celebration
  const triggerCelebration = useCallback(() => {
    if (hasCelebratedRef.current) return;
    hasCelebratedRef.current = true;
    setCelebrating(true);
    setRemainingMs(0);
    setIsRunning(false);
    soundEngine.playMidnightChime();
    fireworksRef.current?.launchVolley(6);
    window.setTimeout(() => {
      fireworksRef.current?.launchVolley(4);
    }, 1500);
  }, []);

  // Main drift-free clock tick loop
  useEffect(() => {
    const updateClock = () => {
      const now = Date.now();
      let nextRemaining = 0;

      if (mode === 'midnight') {
        nextRemaining = Math.max(0, TARGET_2027_MS - now);
      } else {
        if (!isRunning) return;
        nextRemaining = Math.max(0, endTimeRef.current - now);
      }

      const wholeSec = Math.ceil(nextRemaining / 1000);
      setRemainingMs(nextRemaining);

      if (wholeSec !== lastWholeSecRef.current) {
        lastWholeSecRef.current = wholeSec;

        if (wholeSec === 0) {
          triggerCelebration();
        } else if (wholeSec <= 10 && wholeSec > 0) {
          soundEngine.playCountdownPulse(wholeSec);
        } else if (wholeSec <= 60 && wholeSec > 10) {
          soundEngine.playTick(wholeSec % 10 === 0);
        }
      }

      if (nextRemaining === 0 && !hasCelebratedRef.current) {
        triggerCelebration();
      }
    };

    updateClock();
    const interval = window.setInterval(updateClock, 80);
    return () => window.clearInterval(interval);
  }, [mode, isRunning, triggerCelebration]);

  // Update browser tab title with live countdown
  useEffect(() => {
    if (celebrating) {
      document.title = 'Happy New Year 2027 · Crossover Night';
      return;
    }
    const totalSec = Math.ceil(remainingMs / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const formatted = hrs > 0 ? `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}` : `${pad2(mins)}:${pad2(secs)}`;
    document.title = `${formatted} · Crossover Night 2027`;
  }, [remainingMs, celebrating]);

  // Fullscreen change listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleTogglePlay = useCallback(() => {
    soundEngine.unlock();
    if (mode === 'midnight') return;

    if (celebrating || remainingMs <= 0) {
      hasCelebratedRef.current = false;
      setCelebrating(false);
      endTimeRef.current = Date.now() + THIRTY_MINUTES_MS;
      lastWholeSecRef.current = Math.ceil(THIRTY_MINUTES_MS / 1000);
      setRemainingMs(THIRTY_MINUTES_MS);
      setIsRunning(true);
      return;
    }

    setIsRunning((prev) => {
      if (!prev) {
        // Resuming: rebase target end time from current remainingMs
        endTimeRef.current = Date.now() + remainingMs;
      }
      return !prev;
    });
  }, [mode, celebrating, remainingMs]);

  const handleReset = useCallback(() => {
    soundEngine.unlock();
    hasCelebratedRef.current = false;
    setCelebrating(false);

    if (mode === 'midnight') {
      const nextRemaining = Math.max(0, TARGET_2027_MS - Date.now());
      lastWholeSecRef.current = Math.ceil(nextRemaining / 1000);
      setRemainingMs(nextRemaining);
      if (nextRemaining === 0) triggerCelebration();
      return;
    }

    endTimeRef.current = Date.now() + THIRTY_MINUTES_MS;
    lastWholeSecRef.current = Math.ceil(THIRTY_MINUTES_MS / 1000);
    setRemainingMs(THIRTY_MINUTES_MS);
    setIsRunning(true);
  }, [mode, triggerCelebration]);

  const handleJumpTo = useCallback(
    (seconds: number) => {
      soundEngine.unlock();
      hasCelebratedRef.current = false;
      setCelebrating(false);
      setMode('timer30');

      const ms = seconds * 1000;
      endTimeRef.current = Date.now() + ms;
      lastWholeSecRef.current = seconds;
      setRemainingMs(ms);
      setIsRunning(true);

      if (seconds <= 10) {
        soundEngine.playCountdownPulse(seconds);
      }
    },
    []
  );

  const handleSwitchMode = useCallback(
    (nextMode: TimerMode) => {
      soundEngine.unlock();
      if (nextMode === mode) return;
      hasCelebratedRef.current = false;
      setCelebrating(false);
      setMode(nextMode);

      if (nextMode === 'midnight') {
        const nextRemaining = Math.max(0, TARGET_2027_MS - Date.now());
        lastWholeSecRef.current = Math.ceil(nextRemaining / 1000);
        setRemainingMs(nextRemaining);
        setIsRunning(true);
        if (nextRemaining === 0) {
          triggerCelebration();
        }
      } else {
        endTimeRef.current = Date.now() + THIRTY_MINUTES_MS;
        lastWholeSecRef.current = Math.ceil(THIRTY_MINUTES_MS / 1000);
        setRemainingMs(THIRTY_MINUTES_MS);
        setIsRunning(true);
      }
    },
    [mode, triggerCelebration]
  );

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await stageRef.current?.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Gracefully ignore fullscreen denial inside restricted iframes
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      } else if (e.key === 'f' || e.key === 'F') {
        handleToggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleSound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleReset, handleToggleFullscreen, toggleSound]);

  // Click anywhere on background to launch a firework (especially joyful in celebration mode)
  const handleBackgroundClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    // Only launch if clicking empty stage area, not a button
    if ((e.target as HTMLElement).closest('button, a, nav')) return;
    soundEngine.unlock();
    fireworksRef.current?.launchAt(e.clientX, e.clientY);
  }, []);

  // Derived time parts
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const isFinalMinute = !celebrating && totalSeconds <= 60 && totalSeconds > 0;
  const isFinalTen = !celebrating && totalSeconds <= 10 && totalSeconds > 0;

  // Progress ratio (0..1) across 30 minutes
  const progress = useMemo(() => {
    if (celebrating) return 1;
    if (mode === 'midnight' && remainingMs > THIRTY_MINUTES_MS) {
      // Gentle seconds sweep progress when more than 30 minutes away
      return (60 - (remainingMs / 1000) % 60) / 60;
    }
    return Math.min(1, Math.max(0, 1 - remainingMs / THIRTY_MINUTES_MS));
  }, [celebrating, mode, remainingMs]);

  const urgencyIntensity = useMemo(() => {
    if (celebrating) return 1;
    if (totalSeconds <= 10) return 0.9;
    if (totalSeconds <= 60) return 0.35 + ((60 - totalSeconds) / 50) * 0.45;
    if (totalSeconds <= 300) return 0.15;
    return 0;
  }, [celebrating, totalSeconds]);

  const milestonePhrase = getMilestonePhrase(totalSeconds, mode);

  // SVG hairline ring geometry
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progress);

  return (
    <div
      ref={stageRef}
      onClick={handleBackgroundClick}
      className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden bg-[#07080B] text-[#F8F5EE] select-none"
    >
      {/* Layer 0: Atmospheric backdrop photo with graceful CSS fallback */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#07080B]">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 55% at 50% 72%, rgba(196, 157, 94, 0.20) 0%, rgba(15, 17, 23, 0.85) 55%, #07080B 100%)',
          }}
        />
        {!backdropFailed && (
          <img
            src={BACKDROP_SRC}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="h-full w-full object-cover object-center opacity-55 transition-opacity duration-1000"
            style={{
              opacity: celebrating ? 0.68 : isFinalTen ? 0.48 : 0.55,
            }}
          />
        )}
        {/* Measured scrim for crisp high-contrast numeral legibility */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(7, 8, 11, 0.42) 0%, rgba(7, 8, 11, 0.72) 62%, rgba(7, 8, 11, 0.94) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(7, 8, 11, 0.78) 0%, rgba(7, 8, 11, 0.14) 38%, rgba(7, 8, 11, 0.28) 72%, rgba(7, 8, 11, 0.92) 100%)',
          }}
        />

        {/* Ambient warm radial halo intensifying in final minute / celebration */}
        <div
          className="absolute left-1/2 top-1/2 h-[62vw] w-[62vw] max-h-[680px] max-w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-700 animate-glow-pulse"
          style={{
            background:
              'radial-gradient(circle, rgba(229, 198, 135, 0.22) 0%, rgba(229, 198, 135, 0.05) 45%, transparent 72%)',
            opacity: celebrating ? 0.92 : isFinalTen ? 0.8 : isFinalMinute ? 0.55 : 0.25,
          }}
        />
      </div>

      {/* Layer 1: Live high-DPI canvas for ambient embers and celebratory fireworks */}
      <FireworksCanvas ref={fireworksRef} celebrating={celebrating} intensity={urgencyIntensity} />

      {/* Layer 2: Minimal top edge */}
      <header className="relative z-20 flex w-full items-center justify-between gap-6 px-6 py-5 sm:px-10 sm:py-6">
        {!logoFailed ? (
          <img
            src={LOGO_SRC}
            alt="Crossover Night 2027"
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="h-10 w-auto max-w-[190px] shrink-0 object-contain object-left sm:h-12 sm:max-w-[230px]"
            style={{
              filter: 'drop-shadow(0 4px 18px rgba(229, 198, 135, 0.18))',
            }}
          />
        ) : (
          <span className="font-display text-lg font-medium tracking-[0.06em] text-[#F8F5EE] whitespace-nowrap shrink-0 sm:text-xl">
            Crossover Night 2027
          </span>
        )}
        <div className="flex items-center gap-2.5 text-xs tracking-[0.04em] text-[#989FAB] whitespace-nowrap shrink-0">
          <span>{celebrating ? 'January 1, 2027' : 'December 31, 2026'}</span>
          <span aria-hidden="true" className="text-[#E5C687]/50">
            ·
          </span>
          <span className="hidden sm:inline">Crossover Night</span>
          <span className="sm:hidden">Crossover</span>
        </div>
      </header>

      {/* Layer 3: Monumental countdown / celebration centerpiece */}
      <main className="relative z-20 flex flex-1 flex-col items-center justify-center px-6 py-6 text-center">
        {celebrating ? (
          <div className="flex flex-col items-center animate-celebration-reveal">
            <p className="mb-3 font-display text-2xl italic tracking-[0.04em] text-[#E5C687] sm:text-3xl md:text-4xl">
              Happy New Year
            </p>
            <h1
              className="numeral-clock text-[clamp(7.5rem,30vw,21rem)] leading-[0.86] font-medium tracking-[-0.02em] text-transparent bg-clip-text animate-subtle-float"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #FFFDF8 15%, #F2DFB3 58%, #C9A25C 100%)',
                filter: 'drop-shadow(0 18px 42px rgba(229, 198, 135, 0.24))',
              }}
            >
              2027
            </h1>
            <div className="my-7 h-px w-24 bg-gradient-to-r from-transparent via-[#E5C687]/65 to-transparent" />
            <p className="max-w-md text-sm leading-relaxed text-[#D8D3C7] sm:text-base">
              Welcome to a brand new year. May 2027 bring peace, joy, and bright new beginnings.
            </p>
          </div>
        ) : (
          <div className="relative flex flex-col items-center justify-center">
            {/* Delicate horological circular progress frame */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="pointer-events-none absolute h-[min(78vw,460px)] w-[min(78vw,460px)] sm:h-[min(68vw,540px)] sm:w-[min(68vw,540px)] -rotate-90"
            >
              {/* Base hairline track */}
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke="rgba(229, 198, 135, 0.13)"
                strokeWidth="0.28"
              />
              {/* 12 cardinal watch ticks */}
              {Array.from({ length: 12 }).map((_, i) => {
                const angle = (i * Math.PI) / 6;
                const isMajor = i % 3 === 0;
                const rInner = isMajor ? 43.2 : 44.3;
                const rOuter = 45.6;
                return (
                  <line
                    key={i}
                    x1={50 + Math.cos(angle) * rInner}
                    y1={50 + Math.sin(angle) * rInner}
                    x2={50 + Math.cos(angle) * rOuter}
                    y2={50 + Math.sin(angle) * rOuter}
                    stroke={isMajor ? 'rgba(229, 198, 135, 0.45)' : 'rgba(229, 198, 135, 0.2)'}
                    strokeWidth={isMajor ? '0.35' : '0.2'}
                  />
                );
              })}
              {/* Active elapsed progress arc */}
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                fill="none"
                stroke={isFinalTen ? '#F6DFAC' : '#E5C687'}
                strokeWidth={isFinalTen ? '0.62' : '0.45'}
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="transition-[stroke-dashoffset] duration-150 ease-linear"
              />
            </svg>

            {/* Quiet eyebrow above clock */}
            <p className="mb-3 text-xs font-medium tracking-[0.18em] text-[#E5C687]/90 sm:mb-4 sm:text-sm">
              {isFinalTen ? 'Final Countdown' : 'Crossover Night · Into 2027'}
            </p>

            {/* Active monumental digits */}
            {isFinalTen ? (
              <div
                key={totalSeconds}
                aria-live="assertive"
                aria-atomic="true"
                className="animate-tick-pulse numeral-clock text-[clamp(8.5rem,30vw,18rem)] leading-[0.86] font-medium text-transparent bg-clip-text"
                style={{
                  backgroundImage:
                    'linear-gradient(180deg, #FFFFFF 18%, #F2DFB3 65%, #D4A85C 100%)',
                  filter: 'drop-shadow(0 16px 40px rgba(229, 198, 135, 0.28))',
                }}
              >
                {totalSeconds}
              </div>
            ) : (
              <div
                aria-live="polite"
                className="flex flex-col items-center"
              >
                <h1
                  className={`numeral-clock leading-[0.9] font-normal tracking-[-0.02em] text-[#F8F5EE] transition-transform duration-300 ${
                    hours > 0
                      ? 'text-[clamp(3.4rem,11.5vw,8.4rem)]'
                      : 'text-[clamp(4.75rem,17.5vw,12rem)]'
                  }`}
                  style={{
                    textShadow: isFinalMinute
                      ? '0 10px 44px rgba(229, 198, 135, 0.3)'
                      : '0 8px 34px rgba(0, 0, 0, 0.55)',
                  }}
                >
                  {hours > 0 ? (
                    <span className="inline-flex items-baseline">
                      <span>{pad2(hours)}</span>
                      <span className="mx-[0.06em] text-[#E5C687]/70">:</span>
                      <span>{pad2(minutes)}</span>
                      <span className="mx-[0.06em] text-[#E5C687]/70">:</span>
                      <span className="text-[#F6DFAC]">{pad2(seconds)}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-baseline">
                      <span>{pad2(minutes)}</span>
                      <span className="mx-[0.08em] text-[#E5C687]/75">:</span>
                      <span className={isFinalMinute ? 'text-[#F6DFAC]' : 'text-[#F8F5EE]'}>
                        {pad2(seconds)}
                      </span>
                    </span>
                  )}
                </h1>

                {/* Subtle unboxed unit legend aligned beneath the clock */}
                <div
                  className={`mt-4 grid text-[11px] font-medium tracking-[0.16em] text-[#989FAB] sm:text-xs ${
                    hours > 0 ? 'w-[clamp(14rem,42vw,34rem)] grid-cols-3' : 'w-[clamp(13rem,36vw,26rem)] grid-cols-2'
                  }`}
                >
                  {hours > 0 && <span>Hours</span>}
                  <span>Minutes</span>
                  <span>Seconds</span>
                </div>
              </div>
            )}

            {/* Dynamic milestone line */}
            <p className="mt-8 font-display text-lg italic tracking-[0.02em] text-[#D8D3C7]/90 sm:mt-10 sm:text-xl">
              {!isRunning && mode === 'timer30' ? 'Paused — press Space to resume' : milestonePhrase}
            </p>
          </div>
        )}
      </main>

      {/* Layer 4: Quiet, single-row bottom control surface */}
      {!celebrating && (
        <footer className="relative z-20 flex w-full flex-col items-center gap-4 px-5 pb-6 pt-3 sm:px-10 sm:pb-7">
          {/* Main control cluster */}
          <div className="flex w-full max-w-4xl flex-wrap items-center justify-center gap-x-6 gap-y-3 border-t border-[#E5C687]/14 pt-5 sm:justify-between">
            {/* Segmented mode switcher */}
            <div
              role="group"
              aria-label="Countdown mode"
              className="inline-flex items-center rounded-full border border-[#E5C687]/18 bg-[#0C0E13]/75 p-1 backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => handleSwitchMode('timer30')}
                className={`min-h-[36px] rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C687] ${
                  mode === 'timer30'
                    ? 'bg-[#E5C687] text-[#0A0B0F]'
                    : 'text-[#C8C3B8] hover:text-[#F8F5EE]'
                }`}
              >
                30-Min Timer
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('midnight')}
                className={`min-h-[36px] rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C687] ${
                  mode === 'midnight'
                    ? 'bg-[#E5C687] text-[#0A0B0F]'
                    : 'text-[#C8C3B8] hover:text-[#F8F5EE]'
                }`}
              >
                Local Midnight
              </button>
            </div>

            {/* Primary playback controls */}
            <div className="flex items-center gap-2">
              {mode === 'timer30' && (
                <>
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isRunning ? 'Pause countdown' : 'Start countdown'}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E5C687]/35 bg-[#E5C687]/12 px-4 py-2 text-xs font-medium text-[#F8F5EE] transition-colors duration-150 hover:border-[#E5C687]/70 hover:bg-[#E5C687]/20 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C687]"
                  >
                    {isRunning ? (
                      <>
                        <Pause className="h-3.5 w-3.5 text-[#E5C687]" aria-hidden="true" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 text-[#E5C687]" aria-hidden="true" />
                        Resume
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Reset timer to 30 minutes"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-transparent px-3 py-2 text-xs font-medium text-[#C8C3B8] transition-colors duration-150 hover:border-[#E5C687]/25 hover:text-[#F8F5EE] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C687]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={toggleSound}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C687] ${
                  soundEnabled
                    ? 'border-[#E5C687]/45 bg-[#E5C687]/12 text-[#F6DFAC]'
                    : 'border-transparent text-[#C8C3B8] hover:border-[#E5C687]/25 hover:text-[#F8F5EE]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#E5C687]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-transparent px-3 py-2 text-xs font-medium text-[#C8C3B8] transition-colors duration-150 hover:border-[#E5C687]/25 hover:text-[#F8F5EE] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C687]"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
              </button>
            </div>
          </div>

          {/* Quiet preset jump strip + keyboard hints */}
          <div className="flex w-full max-w-4xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] tracking-[0.04em] text-[#989FAB] sm:justify-between">
            <div className="flex items-center gap-3 numeral-ui">
              <span className="text-[#989FAB]/75">Jump to</span>
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleJumpTo(preset.seconds)}
                  className="min-h-[28px] px-1 text-[#C8C3B8] underline-offset-4 transition-colors duration-150 hover:text-[#E5C687] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C687] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="hidden items-center gap-2.5 text-[#989FAB]/75 md:flex">
              <span>Space · Play/Pause</span>
              <span aria-hidden="true">·</span>
              <span>R · Reset</span>
              <span aria-hidden="true">·</span>
              <span>M · Sound</span>
              <span aria-hidden="true">·</span>
              <span>F · Fullscreen</span>
            </div>
          </div>
        </footer>
      )}

      {/* Edge-to-edge whisper-thin progress line along the very bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 h-[2px] bg-[#E5C687]/10"
      >
        <div
          className="h-full origin-left bg-gradient-to-r from-[#B89858] via-[#E5C687] to-[#FFF6DE] transition-transform duration-150 ease-linear"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
    </div>
  );
}
