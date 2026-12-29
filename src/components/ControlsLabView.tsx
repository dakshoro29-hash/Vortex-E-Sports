import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw} from 'lucide-react';
import {GAME_CATALOG, getGameGuide} from '../lib/gameCatalog';
import type {GameId} from '../shared/gameLogic';
import {sfx} from '../lib/audio';

export type DrillType = 'reaction' | 'navigation' | 'combo';

interface ControlsLabViewProps {
  initialGameId: GameId;
  initialDrill: DrillType;
  bestReactionMs: number | null;
  bestNavSeconds: number | null;
  bestComboStreak: number;
  completedDrills: string[];
  onRecordReaction: (ms: number) => void;
  onRecordNav: (seconds: number) => void;
  onRecordCombo: (streak: number) => void;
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
  completedDrills,
  onRecordReaction,
  onRecordNav,
  onRecordCombo,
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

  const guide = getGameGuide(selectedGameId);
  const keyClass = (codes: string[], wide = false) => {
    const active = codes.some((c) => pressedCodes.has(c));
    return `keycap ${wide ? 'min-w-[4.5rem]' : 'min-w-[2.25rem]'} h-10 text-xs transition-all duration-75 ${
      active ? 'keycap-active' : ''
    }`;
  };

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-line">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-ink-muted mb-2">
            Control Lab · {completedDrills.length} of 3 drills practiced
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Practice controls until they feel natural
          </h1>
          <p className="text-base text-ink-muted mt-3 leading-relaxed">
            Test your keyboard in real time, build muscle memory for WASD and Arrow movement, and sharpen click accuracy before heading into a live match.
          </p>
        </div>
        <div className="flex items-center gap-6 text-xs text-ink-muted tabular-nums shrink-0">
          <div>
            <div className="text-ink-subtle">Best Reaction</div>
            <div className="font-mono text-base font-semibold text-ink mt-0.5">
              {bestReactionMs !== null ? `${bestReactionMs} ms` : '—'}
            </div>
          </div>
          <div>
            <div className="text-ink-subtle">Best Grid Run</div>
            <div className="font-mono text-base font-semibold text-ink mt-0.5">
              {bestNavSeconds !== null ? `${bestNavSeconds.toFixed(1)} s` : '—'}
            </div>
          </div>
          <div>
            <div className="text-ink-subtle">Best Streak</div>
            <div className="font-mono text-base font-semibold text-ink mt-0.5">
              {bestComboStreak > 0 ? bestComboStreak : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Drill Stage */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
            {(
              [
                {id: 'reaction', label: 'Reaction & Aim'},
                {id: 'navigation', label: 'WASD / Arrows'},
                {id: 'combo', label: 'Key Timing'},
              ] as {id: DrillType; label: string}[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDrill(tab.id)}
                className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  drill === tab.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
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
                    Builds pointer precision and reaction speed for Air Paddle, Checkers, and Gomoku.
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
                      <button
                        type="button"
                        onClick={() => moveNav(0, -1)}
                        aria-label="Move up"
                        className="w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center hover:bg-surface-muted cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <div />
                      <button
                        type="button"
                        onClick={() => moveNav(-1, 0)}
                        aria-label="Move left"
                        className="w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center hover:bg-surface-muted cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveNav(0, 1)}
                        aria-label="Move down"
                        className="w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center hover:bg-surface-muted cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveNav(1, 0)}
                        aria-label="Move right"
                        className="w-11 h-11 rounded-lg bg-surface border border-line flex items-center justify-center hover:bg-surface-muted cursor-pointer"
                      >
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
                <span>Best This Run: <strong className="text-ink">{comboMax}</strong></span>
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
                    <div
                      className="h-full bg-accent transition-all duration-75"
                      style={{width: `${comboProgress}%`}}
                    />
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
              {/* WASD Cluster */}
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs text-ink-subtle mb-1">Left Hand (WASD)</span>
                <div className={keyClass(['KeyW'])}>W</div>
                <div className="flex gap-1.5">
                  <div className={keyClass(['KeyA'])}>A</div>
                  <div className={keyClass(['KeyS'])}>S</div>
                  <div className={keyClass(['KeyD'])}>D</div>
                </div>
              </div>

              {/* Arrows Cluster */}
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
              <div className="w-full flex justify-center gap-1.5 mt-2">
                {[1, 2, 3, 4, 5, 6, 7].map((num) => (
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
