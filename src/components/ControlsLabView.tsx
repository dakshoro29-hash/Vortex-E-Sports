import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw} from 'lucide-react';
import {GAME_CATALOG, getGameGuide} from '../lib/gameCatalog';
import type {GameId} from '../shared/gameLogic';
import {sfx} from '../lib/audio';

export type DrillType =
  | 'reaction'
  | 'navigation'
  | 'combo'
  | 'tracking'
  | 'rapidtap'
  | 'precision'
  | 'dodge';

export const TOTAL_DRILLS = 7;

interface ControlsLabViewProps {
  initialGameId: GameId;
  initialDrill: DrillType;
  bestReactionMs: number | null;
  bestNavSeconds: number | null;
  bestComboStreak: number;
  bestTrackingPct: number;
  bestCps: number;
  bestPrecisionScore: number;
  bestDodgeSeconds: number;
  completedDrills: string[];
  onRecordReaction: (ms: number) => void;
  onRecordNav: (seconds: number) => void;
  onRecordCombo: (streak: number) => void;
  onRecordTracking: (pct: number) => void;
  onRecordCps: (cps: number) => void;
  onRecordPrecision: (score: number) => void;
  onRecordDodge: (seconds: number) => void;
  onPlayGame: (id: GameId) => void;
}

const COMBO_KEYS = [
  {code: 'KeyW', label: 'W'},
  {code: 'KeyA', label: 'A'},
  {code: 'KeyS', label: 'S'},
  {code: 'KeyD', label: 'D'},
  {code: 'Space', label: 'Space'},
  {code: 'Enter', label: 'Enter'},
];

const NAV_COLS = 7;
const NAV_ROWS = 5;

function randomNavGoal(exclude: {x: number; y: number}): {x: number; y: number} {
  let x = exclude.x;
  let y = exclude.y;
  while (x === exclude.x && y === exclude.y) {
    x = Math.floor(Math.random() * NAV_COLS);
    y = Math.floor(Math.random() * NAV_ROWS);
  }
  return {x, y};
}

export function ControlsLabView({
  initialGameId,
  initialDrill,
  bestReactionMs,
  bestNavSeconds,
  bestComboStreak,
  bestTrackingPct,
  bestCps,
  bestPrecisionScore,
  bestDodgeSeconds,
  completedDrills,
  onRecordReaction,
  onRecordNav,
  onRecordCombo,
  onRecordTracking,
  onRecordCps,
  onRecordPrecision,
  onRecordDodge,
  onPlayGame,
}: ControlsLabViewProps) {
  const [selectedGameId, setSelectedGameId] = useState<GameId>(initialGameId);
  const [drill, setDrill] = useState<DrillType>(initialDrill);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const [lastKeyLabel, setLastKeyLabel] = useState<string>('Press any key');

  useEffect(() => {
    setSelectedGameId(initialGameId);
    setDrill(initialDrill);
  }, [initialGameId, initialDrill]);

  // Global keyboard tracker for live visualizer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });
      setLastKeyLabel(e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };
    const onBlur = () => setPressedCodes(new Set());

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  /* ---------------- DRILL 1: REACTION & AIM ---------------- */
  const TOTAL_TARGETS = 10;
  const [rxStatus, setRxStatus] = useState<'idle' | 'active' | 'done'>('idle');
  const [rxHits, setRxHits] = useState(0);
  const [rxMisses, setRxMisses] = useState(0);
  const [rxTarget, setRxTarget] = useState({x: 50, y: 50});
  const [rxTimes, setRxTimes] = useState<number[]>([]);
  const rxSpawnedAtRef = useRef(0);

  const spawnTarget = useCallback(() => {
    setRxTarget({
      x: 12 + Math.random() * 76,
      y: 16 + Math.random() * 68,
    });
    rxSpawnedAtRef.current = performance.now();
  }, []);

  const startReaction = () => {
    setRxHits(0);
    setRxMisses(0);
    setRxTimes([]);
    setRxStatus('active');
    spawnTarget();
  };

  const handleTargetHit = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (rxStatus !== 'active') return;
    const elapsed = Math.round(performance.now() - rxSpawnedAtRef.current);
    const nextTimes = [...rxTimes, elapsed];
    const nextHits = rxHits + 1;
    setRxTimes(nextTimes);
    setRxHits(nextHits);
    sfx.drillHit();

    if (nextHits >= TOTAL_TARGETS) {
      setRxStatus('done');
      const avg = Math.round(nextTimes.reduce((a, b) => a + b, 0) / nextTimes.length);
      onRecordReaction(avg);
      sfx.win();
    } else {
      spawnTarget();
    }
  };

  const avgReaction =
    rxTimes.length > 0 ? Math.round(rxTimes.reduce((a, b) => a + b, 0) / rxTimes.length) : null;

  /* ---------------- DRILL 2: WASD / ARROW NAVIGATION ---------------- */
  const NAV_TOTAL = 8;
  const [navStatus, setNavStatus] = useState<'idle' | 'active' | 'done'>('idle');
  const [navPos, setNavPos] = useState({x: 3, y: 2});
  const [navGoal, setNavGoal] = useState({x: 5, y: 1});
  const [navCollected, setNavCollected] = useState(0);
  const [navElapsed, setNavElapsed] = useState(0);
  const navStartRef = useRef(0);

  const startNav = () => {
    const start = {x: 3, y: 2};
    setNavPos(start);
    setNavGoal(randomNavGoal(start));
    setNavCollected(0);
    setNavElapsed(0);
    navStartRef.current = performance.now();
    setNavStatus('active');
  };

  const moveNav = useCallback(
    (dx: number, dy: number) => {
      if (navStatus !== 'active') return;
      setNavPos((prev) => {
        const nx = Math.max(0, Math.min(NAV_COLS - 1, prev.x + dx));
        const ny = Math.max(0, Math.min(NAV_ROWS - 1, prev.y + dy));
        if (nx === navGoal.x && ny === navGoal.y) {
          sfx.drillHit();
          setNavCollected((c) => {
            const nextCount = c + 1;
            if (nextCount >= NAV_TOTAL) {
              const sec = Number(((performance.now() - navStartRef.current) / 1000).toFixed(1));
              setNavElapsed(sec);
              setNavStatus('done');
              onRecordNav(sec);
              sfx.win();
            } else {
              setNavGoal(randomNavGoal({x: nx, y: ny}));
            }
            return nextCount;
          });
        }
        return {x: nx, y: ny};
      });
    },
    [navGoal.x, navGoal.y, navStatus, onRecordNav],
  );

  useEffect(() => {
    if (drill !== 'navigation' || navStatus !== 'active') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') moveNav(0, -1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') moveNav(0, 1);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveNav(-1, 0);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveNav(1, 0);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drill, moveNav, navStatus]);

  useEffect(() => {
    if (navStatus !== 'active') return;
    const id = window.setInterval(() => {
      setNavElapsed(Number(((performance.now() - navStartRef.current) / 1000).toFixed(1)));
    }, 100);
    return () => window.clearInterval(id);
  }, [navStatus]);

  /* ---------------- DRILL 3: KEY TIMING & COMBO ---------------- */
  const [comboStatus, setComboStatus] = useState<'idle' | 'active' | 'done'>('idle');
  const [comboPrompt, setComboPrompt] = useState(COMBO_KEYS[0]);
  const [comboStreak, setComboStreak] = useState(0);
  const [comboMax, setComboMax] = useState(0);
  const [comboMistakes, setComboMistakes] = useState(0);
  const [comboProgress, setComboProgress] = useState(100);
  const comboDeadlineRef = useRef(0);
  const comboWindowRef = useRef(1800);

  const pickNextPrompt = useCallback((excludeCode?: string) => {
    const pool = COMBO_KEYS.filter((k) => k.code !== excludeCode);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setComboPrompt(chosen);
    comboDeadlineRef.current = performance.now() + comboWindowRef.current;
    setComboProgress(100);
  }, []);

  const startCombo = () => {
    setComboStreak(0);
    setComboMax(0);
    setComboMistakes(0);
    comboWindowRef.current = 1800;
    setComboStatus('active');
    pickNextPrompt();
  };

  useEffect(() => {
    if (drill !== 'combo' || comboStatus !== 'active') return;
    const timer = window.setInterval(() => {
      const remaining = comboDeadlineRef.current - performance.now();
      const pct = Math.max(0, (remaining / comboWindowRef.current) * 100);
      setComboProgress(pct);
      if (remaining <= 0) {
        sfx.drillMiss();
        setComboMistakes((m) => {
          const nextM = m + 1;
          if (nextM >= 3) {
            setComboStatus('done');
            setComboMax((best) => {
              onRecordCombo(best);
              return best;
            });
          } else {
            setComboStreak(0);
            pickNextPrompt(comboPrompt.code);
          }
          return nextM;
        });
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [comboPrompt.code, comboStatus, drill, onRecordCombo, pickNextPrompt]);

  useEffect(() => {
    if (drill !== 'combo' || comboStatus !== 'active') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.repeat) return;
      const valid = COMBO_KEYS.some((k) => k.code === e.code);
      if (!valid) return;
      e.preventDefault();

      if (e.code === comboPrompt.code) {
        sfx.drillHit();
        setComboStreak((s) => {
          const ns = s + 1;
          setComboMax((mx) => Math.max(mx, ns));
          comboWindowRef.current = Math.max(900, 1800 - ns * 60);
          return ns;
        });
        pickNextPrompt(comboPrompt.code);
      } else {
        sfx.drillMiss();
        setComboMistakes((m) => {
          const nm = m + 1;
          if (nm >= 3) {
            setComboStatus('done');
            setComboMax((best) => {
              onRecordCombo(best);
              return best;
            });
          } else {
            setComboStreak(0);
            pickNextPrompt(comboPrompt.code);
          }
          return nm;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [comboPrompt.code, comboStatus, drill, onRecordCombo, pickNextPrompt]);

  /* ---------------- DRILL 4: POINTER TRACKING ---------------- */
  const TRACK_DURATION = 12;
  const trackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [trkStatus, setTrkStatus] = useState<'idle' | 'active' | 'done'>('idle');
  const [trkTimeLeft, setTrkTimeLeft] = useState(TRACK_DURATION);
  const [trkPct, setTrkPct] = useState(0);
  const trkRef = useRef({
    orbX: 280,
    orbY: 160,
    vx: 155,
    vy: 118,
    px: 280,
    py: 160,
    pointerInside: false,
    onTargetTime: 0,
    elapsed: 0,
    dirTimer: 2,
    active: false,
  });

  const startTracking = () => {
    trkRef.current = {
      orbX: 280,
      orbY: 160,
      vx: 155,
      vy: 118,
      px: 280,
      py: 160,
      pointerInside: false,
      onTargetTime: 0,
      elapsed: 0,
      dirTimer: 1.8,
      active: true,
    };
    setTrkTimeLeft(TRACK_DURATION);
    setTrkPct(0);
    setTrkStatus('active');
  };

  useEffect(() => {
    if (drill !== 'tracking') return;
    const canvas = trackCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    let lastUi = 0;
    const W = 560;
    const H = 320;
    const R = 32;

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const st = trkRef.current;

      ctx.fillStyle = '#182b33';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      if (st.active) {
        st.elapsed += dt;
        st.dirTimer -= dt;
        if (st.dirTimer <= 0) {
          const speed = 150 + st.elapsed * 10 + Math.random() * 60;
          const angle = Math.random() * Math.PI * 2;
          st.vx = Math.cos(angle) * speed;
          st.vy = Math.sin(angle) * speed;
          st.dirTimer = 1.2 + Math.random() * 1.1;
        }
        st.orbX += st.vx * dt;
        st.orbY += st.vy * dt;
        if (st.orbX < R + 8) {
          st.orbX = R + 8;
          st.vx = Math.abs(st.vx);
        } else if (st.orbX > W - R - 8) {
          st.orbX = W - R - 8;
          st.vx = -Math.abs(st.vx);
        }
        if (st.orbY < R + 8) {
          st.orbY = R + 8;
          st.vy = Math.abs(st.vy);
        } else if (st.orbY > H - R - 8) {
          st.orbY = H - R - 8;
          st.vy = -Math.abs(st.vy);
        }

        const locked = st.pointerInside && Math.hypot(st.px - st.orbX, st.py - st.orbY) <= R;
        if (locked) st.onTargetTime += dt;

        // Draw orb
        ctx.fillStyle = locked ? '#22c55e' : '#e15538';
        ctx.beginPath();
        ctx.arc(st.orbX, st.orbY, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = locked ? '#dcfce7' : '#fde68a';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(st.orbX, st.orbY, 6, 0, Math.PI * 2);
        ctx.fill();

        if (st.elapsed >= TRACK_DURATION) {
          st.active = false;
          const finalPct = Math.min(100, Math.round((st.onTargetTime / TRACK_DURATION) * 100));
          setTrkPct(finalPct);
          setTrkTimeLeft(0);
          setTrkStatus('done');
          onRecordTracking(finalPct);
          sfx.win();
        } else if (now - lastUi > 100) {
          lastUi = now;
          setTrkTimeLeft(Math.max(0, Number((TRACK_DURATION - st.elapsed).toFixed(1))));
          setTrkPct(Math.round((st.onTargetTime / Math.max(0.05, st.elapsed)) * 100));
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [drill, onRecordTracking]);

  /* ---------------- DRILL 5: RAPID TAP SPEED (CPS) ---------------- */
  const TAP_DURATION = 5;
  const [tapStatus, setTapStatus] = useState<'idle' | 'active' | 'done'>('idle');
  const [tapCount, setTapCount] = useState(0);
  const [tapTimeLeft, setTapTimeLeft] = useState(TAP_DURATION);
  const [tapCps, setTapCps] = useState(0);
  const tapStartRef = useRef(0);
  const tapCountRef = useRef(0);

  const registerTap = useCallback(() => {
    if (tapStatus === 'done') return;
    if (tapStatus === 'idle') {
      tapStartRef.current = performance.now();
      tapCountRef.current = 1;
      setTapCount(1);
      setTapTimeLeft(TAP_DURATION);
      setTapStatus('active');
      sfx.drillHit();
    } else if (tapStatus === 'active') {
      tapCountRef.current += 1;
      setTapCount(tapCountRef.current);
      if (tapCountRef.current % 3 === 0) sfx.stone();
    }
  }, [tapStatus]);

  useEffect(() => {
    if (drill !== 'rapidtap' || tapStatus !== 'active') return;
    const id = window.setInterval(() => {
      const elapsed = (performance.now() - tapStartRef.current) / 1000;
      if (elapsed >= TAP_DURATION) {
        const finalCps = Number((tapCountRef.current / TAP_DURATION).toFixed(1));
        setTapCps(finalCps);
        setTapTimeLeft(0);
        setTapStatus('done');
        onRecordCps(finalCps);
        sfx.win();
      } else {
        setTapTimeLeft(Number((TAP_DURATION - elapsed).toFixed(1)));
        setTapCps(Number((tapCountRef.current / Math.max(0.1, elapsed)).toFixed(1)));
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [drill, onRecordCps, tapStatus]);

  useEffect(() => {
    if (drill !== 'rapidtap') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        registerTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drill, registerTap]);

  /* ---------------- DRILL 6: FLICK PRECISION ---------------- */
  const PREC_DURATION = 15;
  const [precStatus, setPrecStatus] = useState<'idle' | 'active' | 'done'>('idle');
  const [precScore, setPrecScore] = useState(0);
  const [precHits, setPrecHits] = useState(0);
  const [precTimeLeft, setPrecTimeLeft] = useState(PREC_DURATION);
  const [precTarget, setPrecTarget] = useState({x: 50, y: 50, size: 42});
  const precStartRef = useRef(0);
  const precScoreRef = useRef(0);

  const spawnPrecTarget = (hitsSoFar: number) => {
    const size = Math.max(20, 44 - Math.floor(hitsSoFar / 3) * 3);
    setPrecTarget({
      x: 10 + Math.random() * 80,
      y: 14 + Math.random() * 72,
      size,
    });
  };

  const startPrecision = () => {
    precScoreRef.current = 0;
    setPrecScore(0);
    setPrecHits(0);
    setPrecTimeLeft(PREC_DURATION);
    precStartRef.current = performance.now();
    spawnPrecTarget(0);
    setPrecStatus('active');
  };

  useEffect(() => {
    if (drill !== 'precision' || precStatus !== 'active') return;
    const id = window.setInterval(() => {
      const elapsed = (performance.now() - precStartRef.current) / 1000;
      if (elapsed >= PREC_DURATION) {
        setPrecTimeLeft(0);
        setPrecStatus('done');
        onRecordPrecision(Math.max(0, precScoreRef.current));
        sfx.win();
      } else {
        setPrecTimeLeft(Number((PREC_DURATION - elapsed).toFixed(1)));
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [drill, onRecordPrecision, precStatus]);

  /* ---------------- DRILL 7: ARENA DODGE ---------------- */
  const dodgeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dodgeStatus, setDodgeStatus] = useState<'idle' | 'active' | 'done'>('idle');
  const [dodgeTime, setDodgeTime] = useState(0);
  const dodgeKeysRef = useRef({up: false, down: false, left: false, right: false});
  const dodgeRef = useRef({
    px: 280,
    py: 160,
    elapsed: 0,
    spawnTimer: 1.5,
    active: false,
    orbs: [] as {x: number; y: number; vx: number; vy: number; r: number}[],
  });

  const startDodge = () => {
    dodgeRef.current = {
      px: 280,
      py: 160,
      elapsed: 0,
      spawnTimer: 1.6,
      active: true,
      orbs: [
        {x: 60, y: 60, vx: 130, vy: 115, r: 12},
        {x: 500, y: 260, vx: -125, vy: -110, r: 12},
      ],
    };
    setDodgeTime(0);
    setDodgeStatus('active');
  };

  useEffect(() => {
    if (drill !== 'dodge') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') dodgeKeysRef.current.up = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') dodgeKeysRef.current.down = true;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') dodgeKeysRef.current.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') dodgeKeysRef.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') dodgeKeysRef.current.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') dodgeKeysRef.current.down = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') dodgeKeysRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') dodgeKeysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [drill]);

  useEffect(() => {
    if (drill !== 'dodge') return;
    const canvas = dodgeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 560;
    const H = 320;
    let raf = 0;
    let last = performance.now();
    let lastUi = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const st = dodgeRef.current;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      if (st.active) {
        st.elapsed += dt;
        const speed = 250;
        let dx = 0;
        let dy = 0;
        if (dodgeKeysRef.current.left) dx -= 1;
        if (dodgeKeysRef.current.right) dx += 1;
        if (dodgeKeysRef.current.up) dy -= 1;
        if (dodgeKeysRef.current.down) dy += 1;
        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          st.px = Math.max(16, Math.min(W - 16, st.px + (dx / len) * speed * dt));
          st.py = Math.max(16, Math.min(H - 16, st.py + (dy / len) * speed * dt));
        }

        // Spawn extra orbs over time
        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0 && st.orbs.length < 12) {
          const edge = Math.floor(Math.random() * 4);
          let ox = 20;
          let oy = 20;
          if (edge === 0) {
            ox = Math.random() * W;
            oy = 16;
          } else if (edge === 1) {
            ox = Math.random() * W;
            oy = H - 16;
          } else if (edge === 2) {
            ox = 16;
            oy = Math.random() * H;
          } else {
            ox = W - 16;
            oy = Math.random() * H;
          }
          const angle = Math.atan2(st.py - oy, st.px - ox);
          const spd = 120 + st.elapsed * 5 + Math.random() * 40;
          st.orbs.push({x: ox, y: oy, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, r: 10 + Math.random() * 5});
          st.spawnTimer = Math.max(1.2, 2.4 - st.elapsed * 0.05);
        }

        let crashed = false;
        for (const o of st.orbs) {
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          if (o.x < o.r || o.x > W - o.r) o.vx *= -1;
          if (o.y < o.r || o.y > H - o.r) o.vy *= -1;
          if (Math.hypot(o.x - st.px, o.y - st.py) < o.r + 10) crashed = true;
        }

        if (crashed) {
          st.active = false;
          const finalSec = Number(st.elapsed.toFixed(1));
          setDodgeTime(finalSec);
          setDodgeStatus('done');
          onRecordDodge(finalSec);
          sfx.hurt();
        } else if (now - lastUi > 100) {
          lastUi = now;
          setDodgeTime(Number(st.elapsed.toFixed(1)));
        }
      }

      // Draw hazard orbs
      for (const o of st.orbs) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Draw player diamond
      ctx.save();
      ctx.translate(st.px, st.py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.restore();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [drill, onRecordDodge]);

  const guide = getGameGuide(selectedGameId);
  const keyClass = (codes: string[], wide = false) => {
    const active = codes.some((c) => pressedCodes.has(c));
    return `keycap ${wide ? 'min-w-[4.5rem]' : 'min-w-[2.25rem]'} h-10 text-xs transition-all duration-75 ${
      active ? 'keycap-active' : ''
    }`;
  };

  const drillTabs: {id: DrillType; label: string}[] = [
    {id: 'reaction', label: 'Reaction'},
    {id: 'navigation', label: 'WASD / Arrows'},
    {id: 'combo', label: 'Key Timing'},
    {id: 'tracking', label: 'Tracking'},
    {id: 'rapidtap', label: 'Rapid Tap'},
    {id: 'precision', label: 'Flick Precision'},
    {id: 'dodge', label: 'Arena Dodge'},
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-line">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-ink-muted mb-2">
            Control Lab · {completedDrills.length} of {TOTAL_DRILLS} drills practiced
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Practice controls until they feel natural
          </h1>
          <p className="text-base text-ink-muted mt-3 leading-relaxed">
            Run seven targeted drills for aim, smooth tracking, tap speed, precision flicks, evasion, and keyboard rhythm before heading into a live match.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs text-ink-muted tabular-nums shrink-0">
          <div>
            <div className="text-ink-subtle">Reaction</div>
            <div className="font-mono text-sm font-semibold text-ink mt-0.5">
              {bestReactionMs !== null ? `${bestReactionMs} ms` : '—'}
            </div>
          </div>
          <div>
            <div className="text-ink-subtle">Tracking</div>
            <div className="font-mono text-sm font-semibold text-ink mt-0.5">
              {bestTrackingPct > 0 ? `${bestTrackingPct}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-ink-subtle">Tap CPS</div>
            <div className="font-mono text-sm font-semibold text-ink mt-0.5">
              {bestCps > 0 ? bestCps.toFixed(1) : '—'}
            </div>
          </div>
          <div>
            <div className="text-ink-subtle">Precision</div>
            <div className="font-mono text-sm font-semibold text-ink mt-0.5">
              {bestPrecisionScore > 0 ? bestPrecisionScore : '—'}
            </div>
          </div>
          <div>
            <div className="text-ink-subtle">Dodge</div>
            <div className="font-mono text-sm font-semibold text-ink mt-0.5">
              {bestDodgeSeconds > 0 ? `${bestDodgeSeconds.toFixed(1)} s` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Drill Stage */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto max-w-full">
            {drillTabs.map((tab) => {
              const done = completedDrills.includes(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDrill(tab.id)}
                  className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    drill === tab.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{tab.label}</span>
                  {done && <span className="w-1.5 h-1.5 rounded-full bg-emerald-brand" aria-label="Completed" />}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-ink-muted font-mono tabular-nums">
            Last key: <span className="text-ink font-medium">{lastKeyLabel}</span>
          </p>
        </div>

        {/* Reaction Drill */}
        {drill === 'reaction' && (
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-line text-sm">
              <div className="flex items-center gap-4 text-ink-muted tabular-nums">
                <span>Targets: <strong className="text-ink">{rxHits}/{TOTAL_TARGETS}</strong></span>
                <span>Misses: <strong className="text-ink">{rxMisses}</strong></span>
                <span>Avg: <strong className="text-ink">{avgReaction ? `${avgReaction} ms` : '—'}</strong></span>
              </div>
              <button
                type="button"
                onClick={startReaction}
                className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{rxStatus === 'idle' ? 'Start Drill' : 'Restart'}</span>
              </button>
            </div>

            <div
              onClick={() => rxStatus === 'active' && setRxMisses((m) => m + 1)}
              className="relative h-[340px] w-full select-none cursor-crosshair"
              style={{backgroundColor: '#1f3942'}}
            >
              {rxStatus === 'idle' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-white">
                  <h3 className="font-display text-2xl font-semibold">Click 10 targets as fast as you can</h3>
                  <p className="text-sm text-white/75 mt-2 max-w-md">
                    Builds pointer precision and reaction speed for Whack-a-Mole, Air Paddle, and Checkers.
                  </p>
                  <button
                    type="button"
                    onClick={startReaction}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Start Reaction Drill
                  </button>
                </div>
              )}

              {rxStatus === 'active' && (
                <button
                  type="button"
                  onClick={handleTargetHit}
                  aria-label="Target button"
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-accent border-3 border-[#f4efe4] shadow-md transition-transform duration-100 hover:scale-105 active:scale-90 cursor-pointer flex items-center justify-center"
                  style={{left: `${rxTarget.x}%`, top: `${rxTarget.y}%`}}
                >
                  <span className="w-3 h-3 rounded-full bg-[#f4efe4]" />
                </button>
              )}

              {rxStatus === 'done' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-white">
                  <p className="text-xs font-mono text-[#f4efe4]/75">Drill Complete</p>
                  <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
                    {avgReaction} ms average
                  </h3>
                  <p className="text-sm text-white/75 mt-2 tabular-nums">
                    Accuracy: {Math.round((rxHits / Math.max(1, rxHits + rxMisses)) * 100)}% · {rxMisses} misses
                  </p>
                  <button
                    type="button"
                    onClick={startReaction}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Drill */}
        {drill === 'navigation' && (
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-line text-sm">
              <div className="flex items-center gap-4 text-ink-muted tabular-nums">
                <span>Checkpoints: <strong className="text-ink">{navCollected}/{NAV_TOTAL}</strong></span>
                <span>Time: <strong className="text-ink">{navElapsed.toFixed(1)} s</strong></span>
                <span>Best: <strong className="text-ink">{bestNavSeconds !== null ? `${bestNavSeconds.toFixed(1)} s` : '—'}</strong></span>
              </div>
              <button
                type="button"
                onClick={startNav}
                className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{navStatus === 'idle' ? 'Start Drill' : 'Restart'}</span>
              </button>
            </div>

            <div className="p-6 flex flex-col lg:flex-row items-center justify-center gap-8 bg-surface-muted/50">
              <div
                className="grid gap-1.5 p-3 rounded-xl border border-line bg-surface w-full max-w-[460px]"
                style={{gridTemplateColumns: `repeat(${NAV_COLS}, minmax(0, 1fr))`}}
              >
                {Array.from({length: NAV_ROWS}, (_, y) =>
                  Array.from({length: NAV_COLS}, (_, x) => {
                    const isPlayer = navPos.x === x && navPos.y === y;
                    const isGoal = navStatus === 'active' && navGoal.x === x && navGoal.y === y;
                    return (
                      <div
                        key={`${x}-${y}`}
                        className="aspect-square rounded-lg bg-surface-muted flex items-center justify-center"
                      >
                        {isGoal && (
                          <span className="w-7 h-7 rounded-full border-2 border-emerald-brand bg-emerald-brand/15 flex items-center justify-center">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-brand" />
                          </span>
                        )}
                        {isPlayer && (
                          <span className="w-8 h-8 rounded-full bg-accent shadow-sm transition-transform duration-100" />
                        )}
                      </div>
                    );
                  }),
                )}
              </div>

              <div className="flex flex-col items-center gap-4 text-center max-w-xs">
                {navStatus === 'idle' ? (
                  <>
                    <p className="text-sm text-ink-muted">
                      Steer the vermilion token into <strong>{NAV_TOTAL}</strong> emerald markers using <span className="font-mono text-ink">WASD</span> or <span className="font-mono text-ink">Arrow Keys</span>.
                    </p>
                    <button
                      type="button"
                      onClick={startNav}
                      className="px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                    >
                      Start Navigation Drill
                    </button>
                  </>
                ) : navStatus === 'done' ? (
                  <>
                    <p className="text-xs font-mono text-emerald-brand">Complete</p>
                    <h3 className="font-display text-2xl font-semibold text-ink tabular-nums">
                      Finished in {navElapsed.toFixed(1)} s
                    </h3>
                    <button
                      type="button"
                      onClick={startNav}
                      className="px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                    >
                      Run Again
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-ink-muted">Use keyboard or tap directional pads:</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div />
                      <button type="button" onClick={() => moveNav(0, -1)} aria-label="Move up" className="w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center hover:bg-surface-muted cursor-pointer">
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <div />
                      <button type="button" onClick={() => moveNav(-1, 0)} aria-label="Move left" className="w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center hover:bg-surface-muted cursor-pointer">
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => moveNav(0, 1)} aria-label="Move down" className="w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center hover:bg-surface-muted cursor-pointer">
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => moveNav(1, 0)} aria-label="Move right" className="w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center hover:bg-surface-muted cursor-pointer">
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Key Timing Drill */}
        {drill === 'combo' && (
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-line text-sm">
              <div className="flex items-center gap-4 text-ink-muted tabular-nums">
                <span>Streak: <strong className="text-ink">{comboStreak}</strong></span>
                <span>Best Ever: <strong className="text-ink">{bestComboStreak || '—'}</strong></span>
                <span>Lives Left: <strong className="text-ink">{Math.max(0, 3 - comboMistakes)}/3</strong></span>
              </div>
              <button
                type="button"
                onClick={startCombo}
                className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{comboStatus === 'idle' ? 'Start Drill' : 'Restart'}</span>
              </button>
            </div>

            <div className="h-[340px] flex flex-col items-center justify-center p-6 text-center bg-surface-muted/40">
              {comboStatus === 'idle' && (
                <>
                  <h3 className="font-display text-2xl font-semibold text-ink">
                    Hit each prompted key before the bar empties
                  </h3>
                  <p className="text-sm text-ink-muted mt-2 max-w-md">
                    Uses W, A, S, D, Space, and Enter—speed ramps up slightly with every consecutive hit.
                  </p>
                  <button
                    type="button"
                    onClick={startCombo}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Start Key Timing Drill
                  </button>
                </>
              )}

              {comboStatus === 'active' && (
                <div className="flex flex-col items-center gap-6 w-full max-w-sm">
                  <p className="text-xs font-medium text-ink-muted">Press now</p>
                  <div className="keycap min-w-[7rem] h-20 text-2xl font-semibold text-ink border-b-4">
                    {comboPrompt.label}
                  </div>
                  <div className="w-full h-2 rounded-full bg-line overflow-hidden">
                    <div className="h-full bg-accent transition-all duration-75" style={{width: `${comboProgress}%`}} />
                  </div>
                </div>
              )}

              {comboStatus === 'done' && (
                <>
                  <p className="text-xs font-mono text-ink-muted">Run Finished</p>
                  <h3 className="font-display text-3xl font-semibold text-ink mt-1 tabular-nums">
                    Best streak: {comboMax}
                  </h3>
                  <button
                    type="button"
                    onClick={startCombo}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Play Again
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Pointer Tracking Drill */}
        {drill === 'tracking' && (
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-line text-sm">
              <div className="flex items-center gap-4 text-ink-muted tabular-nums">
                <span>On Target: <strong className="text-ink">{trkPct}%</strong></span>
                <span>Time Left: <strong className="text-ink">{trkTimeLeft.toFixed(1)} s</strong></span>
                <span>Best: <strong className="text-ink">{bestTrackingPct > 0 ? `${bestTrackingPct}%` : '—'}</strong></span>
              </div>
              <button
                type="button"
                onClick={startTracking}
                className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{trkStatus === 'idle' ? 'Start Drill' : 'Restart'}</span>
              </button>
            </div>

            <div className="relative h-[320px] w-full flex items-center justify-center bg-[#182b33]">
              <canvas
                ref={trackCanvasRef}
                width={560}
                height={320}
                onPointerEnter={() => {
                  trkRef.current.pointerInside = true;
                }}
                onPointerLeave={() => {
                  trkRef.current.pointerInside = false;
                }}
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  trkRef.current.px = ((e.clientX - rect.left) / rect.width) * 560;
                  trkRef.current.py = ((e.clientY - rect.top) / rect.height) * 320;
                  trkRef.current.pointerInside = true;
                }}
                className="w-full h-full max-w-[560px] block cursor-crosshair touch-none"
              />

              {trkStatus === 'idle' && (
                <div className="absolute inset-0 bg-black/38 flex flex-col items-center justify-center text-center p-6 text-white">
                  <h3 className="font-display text-2xl font-semibold">Keep your pointer locked on the moving orb</h3>
                  <p className="text-sm text-white/80 mt-2 max-w-md">
                    Builds smooth continuous aim for Air Paddle, 8 Ball Pool, Carrom, Breakout, and Fruit Ninja.
                  </p>
                  <button
                    type="button"
                    onClick={startTracking}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Start Tracking Drill
                  </button>
                </div>
              )}

              {trkStatus === 'done' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center p-6 text-white">
                  <p className="text-xs font-mono text-emerald-300">Tracking Complete</p>
                  <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">{trkPct}% accuracy</h3>
                  <button
                    type="button"
                    onClick={startTracking}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Track Again
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Rapid Tap Speed Drill */}
        {drill === 'rapidtap' && (
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-line text-sm">
              <div className="flex items-center gap-4 text-ink-muted tabular-nums">
                <span>Taps: <strong className="text-ink">{tapCount}</strong></span>
                <span>Speed: <strong className="text-ink">{tapCps.toFixed(1)} CPS</strong></span>
                <span>Time: <strong className="text-ink">{tapTimeLeft.toFixed(1)} s</strong></span>
              </div>
              <button
                type="button"
                onClick={() => {
                  tapCountRef.current = 0;
                  setTapCount(0);
                  setTapCps(0);
                  setTapTimeLeft(TAP_DURATION);
                  setTapStatus('idle');
                }}
                className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div className="h-[340px] flex flex-col items-center justify-center p-6 text-center bg-surface-muted/40 gap-5">
              {tapStatus === 'done' ? (
                <>
                  <p className="text-xs font-mono text-emerald-brand">5-Second Sprint Done</p>
                  <h3 className="font-display text-3xl font-semibold text-ink tabular-nums">
                    {tapCps.toFixed(1)} clicks / sec
                  </h3>
                  <p className="text-sm text-ink-muted tabular-nums">
                    {tapCount} total taps · Personal best: {bestCps.toFixed(1)} CPS
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      tapCountRef.current = 0;
                      setTapCount(0);
                      setTapCps(0);
                      setTapTimeLeft(TAP_DURATION);
                      setTapStatus('idle');
                    }}
                    className="px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Sprint Again
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onPointerDown={registerTap}
                    className="w-48 h-48 rounded-full bg-accent hover:bg-accent-hover active:scale-95 text-white shadow-lg transition-transform flex flex-col items-center justify-center gap-1 cursor-pointer select-none"
                  >
                    <span className="font-display text-3xl font-semibold tabular-nums">
                      {tapStatus === 'idle' ? 'TAP!' : tapCount}
                    </span>
                    <span className="text-xs text-white/85">
                      {tapStatus === 'idle' ? 'Click or press Space' : `${tapTimeLeft.toFixed(1)}s left`}
                    </span>
                  </button>
                  <p className="text-xs text-ink-muted max-w-sm">
                    Sharpens trigger speed for Space Invaders, Flappy Bird, Pinball, and 2D Minecraft mining bursts.
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Flick Precision Drill */}
        {drill === 'precision' && (
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-line text-sm">
              <div className="flex items-center gap-4 text-ink-muted tabular-nums">
                <span>Score: <strong className="text-ink">{precScore}</strong></span>
                <span>Hits: <strong className="text-ink">{precHits}</strong></span>
                <span>Time: <strong className="text-ink">{precTimeLeft.toFixed(1)} s</strong></span>
              </div>
              <button
                type="button"
                onClick={startPrecision}
                className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{precStatus === 'idle' ? 'Start Drill' : 'Restart'}</span>
              </button>
            </div>

            <div
              onClick={() => {
                if (precStatus !== 'active') return;
                precScoreRef.current = Math.max(0, precScoreRef.current - 5);
                setPrecScore(precScoreRef.current);
                sfx.drillMiss();
              }}
              className="relative h-[340px] w-full select-none cursor-crosshair bg-[#1c2536]"
            >
              {precStatus === 'idle' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-white">
                  <h3 className="font-display text-2xl font-semibold">Hit shrinking precision dots in 15 seconds</h3>
                  <p className="text-sm text-white/75 mt-2 max-w-md">
                    Every hit adds +10 points and shrinks the next dot; misses subtract −5 points.
                  </p>
                  <button
                    type="button"
                    onClick={startPrecision}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Start Precision Drill
                  </button>
                </div>
              )}

              {precStatus === 'active' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    precScoreRef.current += 10;
                    setPrecScore(precScoreRef.current);
                    const nextHits = precHits + 1;
                    setPrecHits(nextHits);
                    spawnPrecTarget(nextHits);
                    sfx.drillHit();
                  }}
                  aria-label="Precision dot"
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-brand border-2 border-white shadow-md hover:scale-105 active:scale-90 transition-transform cursor-pointer"
                  style={{
                    left: `${precTarget.x}%`,
                    top: `${precTarget.y}%`,
                    width: `${precTarget.size}px`,
                    height: `${precTarget.size}px`,
                  }}
                />
              )}

              {precStatus === 'done' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-white">
                  <p className="text-xs font-mono text-emerald-300">Blitz Complete</p>
                  <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
                    {precScore} points
                  </h3>
                  <p className="text-sm text-white/80 mt-2 tabular-nums">
                    {precHits} hits · Best: {bestPrecisionScore}
                  </p>
                  <button
                    type="button"
                    onClick={startPrecision}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Play Again
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Arena Dodge Drill */}
        {drill === 'dodge' && (
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-line text-sm">
              <div className="flex items-center gap-4 text-ink-muted tabular-nums">
                <span>Survived: <strong className="text-ink">{dodgeTime.toFixed(1)} s</strong></span>
                <span>Best: <strong className="text-ink">{bestDodgeSeconds > 0 ? `${bestDodgeSeconds.toFixed(1)} s` : '—'}</strong></span>
              </div>
              <button
                type="button"
                onClick={startDodge}
                className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{dodgeStatus === 'idle' ? 'Start Drill' : 'Restart'}</span>
              </button>
            </div>

            <div className="relative h-[320px] w-full flex items-center justify-center bg-[#0f172a]">
              <canvas
                ref={dodgeCanvasRef}
                width={560}
                height={320}
                className="w-full h-full max-w-[560px] block touch-none"
              />

              {dodgeStatus === 'idle' && (
                <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center text-center p-6 text-white">
                  <h3 className="font-display text-2xl font-semibold">Weave around incoming hazard orbs</h3>
                  <p className="text-sm text-white/80 mt-2 max-w-md">
                    Use <span className="font-mono text-white">WASD</span> or <span className="font-mono text-white">Arrow Keys</span> to dodge—trains spatial evasion for Pac-Man, Frogger, Asteroids, and Need for Speed.
                  </p>
                  <button
                    type="button"
                    onClick={startDodge}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Start Dodge Drill
                  </button>
                </div>
              )}

              {dodgeStatus === 'done' && (
                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-center p-6 text-white">
                  <p className="text-xs font-mono text-amber-300">Hit!</p>
                  <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
                    {dodgeTime.toFixed(1)} s survived
                  </h3>
                  <button
                    type="button"
                    onClick={startDodge}
                    className="mt-5 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                  >
                    Dodge Again
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Live Keyboard Tester + Per-Game Map */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8 border-t border-line items-start">
        <div className="lg:col-span-6 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-ink">Live Keyboard Tester</h2>
            <p className="text-sm text-ink-muted mt-1">
              Press any key below to see it register immediately on screen.
            </p>
          </div>

          <div className="bg-surface border border-line rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-center gap-8">
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs text-ink-subtle mb-1">Left Hand (WASD)</span>
                <div className={keyClass(['KeyW'])}>W</div>
                <div className="flex gap-1.5">
                  <div className={keyClass(['KeyA'])}>A</div>
                  <div className={keyClass(['KeyS'])}>S</div>
                  <div className={keyClass(['KeyD'])}>D</div>
                </div>
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs text-ink-subtle mb-1">Right Hand (Arrows)</span>
                <div className={keyClass(['ArrowUp'])}>↑</div>
                <div className="flex gap-1.5">
                  <div className={keyClass(['ArrowLeft'])}>←</div>
                  <div className={keyClass(['ArrowDown'])}>↓</div>
                  <div className={keyClass(['ArrowRight'])}>→</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-4 border-t border-line">
              <div className={keyClass(['Space'], true)}>Space</div>
              <div className={keyClass(['Enter'], true)}>Enter</div>
              <div className={keyClass(['Escape'])}>Esc</div>
              <div className={keyClass(['KeyM'])}>M</div>
              <div className="w-full flex justify-center gap-1.5 mt-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <div key={num} className={keyClass([`Digit${num}`])}>{num}</div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-ink">Control Sheet by Game</h2>
            <select
              value={selectedGameId}
              onChange={(e) => setSelectedGameId(e.target.value as GameId)}
              aria-label="Select game control sheet"
              className="text-sm font-medium bg-surface border border-line rounded-lg px-3 py-1.5 text-ink cursor-pointer"
            >
              {GAME_CATALOG.map((g) => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          </div>

          <div className="bg-surface border border-line rounded-xl p-6">
            <div className="divide-y divide-line/80">
              {guide.controls.map((c) => (
                <div key={c.action} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm font-semibold text-ink">{c.action}</span>
                    <span className="font-mono text-xs text-ink bg-surface-muted px-2 py-0.5 rounded">
                      {c.keyboard}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted mt-1">
                    Mouse / Touch: {c.mouseTouch} · {c.tip}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5 pt-4 border-t border-line flex justify-end">
              <button
                type="button"
                onClick={() => onPlayGame(guide.id)}
                className="px-4 py-2 rounded-lg bg-ink hover:bg-ink/90 text-white text-xs font-medium cursor-pointer"
              >
                Open {guide.title}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
