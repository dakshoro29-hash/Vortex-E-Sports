import {useCallback, useEffect, useRef, useState} from 'react';
import {
  CARROM_MAX_X,
  CARROM_MIN_X,
  CARROM_P1_Y,
  CARROM_P2_Y,
  CARROM_PAD,
  CARROM_POCKET_R,
  CARROM_POCKETS,
  CARROM_SIZE,
  CARROM_STRIKER_R,
  stepCarromPhysics,
  type CarromState,
  type Disc,
} from '../../shared/gameLogic';
import {sfx} from '../../lib/audio';

interface CarromCanvasProps {
  state: CarromState;
  canMove: boolean;
  onShoot: (angle: number, power: number, strikerX: number) => void;
}

export function CarromCanvas({state, canMove, onShoot}: CarromCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strikerX, setStrikerX] = useState(CARROM_SIZE / 2);
  const [aimAngle, setAimAngle] = useState(-Math.PI / 2);
  const [power, setPower] = useState(0.72);
  const [animating, setAnimating] = useState(false);

  const animDiscsRef = useRef<Disc[] | null>(null);
  const lastShotSeqRef = useRef<number>(state.shotSeq);
  const stateRef = useRef(state);
  const canMoveRef = useRef(canMove);
  const strikerXRef = useRef(strikerX);
  const aimAngleRef = useRef(aimAngle);
  const powerRef = useRef(power);
  const draggingRef = useRef(false);

  stateRef.current = state;
  canMoveRef.current = canMove;
  strikerXRef.current = strikerX;
  aimAngleRef.current = aimAngle;
  powerRef.current = power;

  // Trigger smooth 60fps replay whenever a new shot arrives (local, bot, or online!)
  useEffect(() => {
    if (state.shotSeq === lastShotSeqRef.current) return;
    lastShotSeqRef.current = state.shotSeq;

    if (state.lastShot && state.preShotDiscs) {
      const discs = state.preShotDiscs.map((d) => ({...d}));
      const striker = discs.find((d) => d.id === 0);
      if (striker) {
        const speed = 260 + state.lastShot.power * 760;
        striker.vx = Math.cos(state.lastShot.angle) * speed;
        striker.vy = Math.sin(state.lastShot.angle) * speed;
      }
      animDiscsRef.current = discs;
      setAnimating(true);
      sfx.cueStrike();
    } else {
      animDiscsRef.current = null;
      setAnimating(false);
    }
  }, [state.lastShot, state.preShotDiscs, state.shotSeq]);

  // Reset striker position when turn changes
  useEffect(() => {
    if (!animating) {
      setStrikerX(CARROM_SIZE / 2);
      setAimAngle(state.turn === 1 ? -Math.PI / 2 : Math.PI / 2);
    }
  }, [animating, state.turn]);

  const fireShot = useCallback(() => {
    if (!canMoveRef.current || animating || stateRef.current.winner) return;
    onShoot(aimAngleRef.current, powerRef.current, strikerXRef.current);
  }, [animating, onShoot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawBoard = (discs: Disc[], showAim: boolean) => {
      const st = stateRef.current;

      // Rosewood frame
      ctx.fillStyle = '#42231a';
      ctx.fillRect(0, 0, CARROM_SIZE, CARROM_SIZE);

      // Polished pale birch surface
      ctx.fillStyle = '#eedcb8';
      ctx.beginPath();
      ctx.roundRect(CARROM_PAD, CARROM_PAD, CARROM_SIZE - CARROM_PAD * 2, CARROM_SIZE - CARROM_PAD * 2, 16);
      ctx.fill();

      // Subtle inner border
      ctx.strokeStyle = 'rgba(66,35,26,0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(CARROM_PAD + 14, CARROM_PAD + 14, CARROM_SIZE - (CARROM_PAD + 14) * 2, CARROM_SIZE - (CARROM_PAD + 14) * 2);

      // Center mandala rings
      const cx = CARROM_SIZE / 2;
      const cy = CARROM_SIZE / 2;
      ctx.strokeStyle = '#6c4230';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(185, 56, 32, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8b2919';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Baselines for P1 & P2
      const drawBaseline = (y: number, active: boolean) => {
        ctx.strokeStyle = active ? '#c9411b' : 'rgba(66,35,26,0.45)';
        ctx.lineWidth = active ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(CARROM_MIN_X, y - 14);
        ctx.lineTo(CARROM_MAX_X, y - 14);
        ctx.moveTo(CARROM_MIN_X, y + 14);
        ctx.lineTo(CARROM_MAX_X, y + 14);
        ctx.stroke();

        for (const bx of [CARROM_MIN_X, CARROM_MAX_X]) {
          ctx.fillStyle = '#c9411b';
          ctx.beginPath();
          ctx.arc(bx, y, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#42231a';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      };
      drawBaseline(CARROM_P1_Y, st.turn === 1 && !st.winner);
      drawBaseline(CARROM_P2_Y, st.turn === 2 && !st.winner);

      // Diagonal corner lines
      ctx.strokeStyle = 'rgba(66,35,26,0.35)';
      ctx.lineWidth = 1.5;
      const diagPairs = [
        [72, 72, 195, 195],
        [CARROM_SIZE - 72, 72, CARROM_SIZE - 195, 195],
        [72, CARROM_SIZE - 72, 195, CARROM_SIZE - 195],
        [CARROM_SIZE - 72, CARROM_SIZE - 72, CARROM_SIZE - 195, CARROM_SIZE - 195],
      ];
      for (const [x1, y1, x2, y2] of diagPairs) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Corner pockets
      for (const p of CARROM_POCKETS) {
        ctx.fillStyle = '#18100d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, CARROM_POCKET_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2d1c15';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Aim guide line from striker
      if (showAim) {
        const sy = st.turn === 1 ? CARROM_P1_Y : CARROM_P2_Y;
        const sx = strikerXRef.current;
        const len = 70 + powerRef.current * 145;
        const ang = aimAngleRef.current;
        ctx.save();
        ctx.strokeStyle = 'rgba(201, 65, 27, 0.78)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Draw discs & striker
      for (const d of discs) {
        if (d.potted) continue;
        const drawX = showAim && d.id === 0 ? strikerXRef.current : d.x;
        const drawY = showAim && d.id === 0 ? (st.turn === 1 ? CARROM_P1_Y : CARROM_P2_Y) : d.y;

        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.arc(drawX + 1.5, drawY + 2.5, d.r, 0, Math.PI * 2);
        ctx.fill();

        if (d.kind === 'white') {
          ctx.fillStyle = '#f6f1e4';
          ctx.strokeStyle = '#b9ad97';
        } else if (d.kind === 'black') {
          ctx.fillStyle = '#1f2328';
          ctx.strokeStyle = '#474f59';
        } else if (d.kind === 'queen') {
          ctx.fillStyle = '#c9411b';
          ctx.strokeStyle = '#7c240c';
        } else {
          ctx.fillStyle = '#fffcf5';
          ctx.strokeStyle = '#c9411b';
        }

        ctx.lineWidth = d.kind === 'striker' ? 2.8 : 1.8;
        ctx.beginPath();
        ctx.arc(drawX, drawY, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner concentric ring for craft detail
        ctx.strokeStyle =
          d.kind === 'black' ? 'rgba(255,255,255,0.2)' : 'rgba(66,35,26,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(drawX, drawY, d.r * 0.56, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      if (animDiscsRef.current) {
        const subSteps = 3;
        const subDt = dt / subSteps;
        let pottedAny = false;
        let collidedAny = false;
        for (let i = 0; i < subSteps; i++) {
          const res = stepCarromPhysics(animDiscsRef.current, subDt);
          if (res.potted.length > 0) pottedAny = true;
          if (res.collided) collidedAny = true;
        }
        if (pottedAny) sfx.pocket();
        else if (collidedAny) sfx.clack();

        const moving = animDiscsRef.current.some(
          (d) => !d.potted && Math.hypot(d.vx, d.vy) > 4,
        );
        drawBoard(animDiscsRef.current, false);
        if (!moving) {
          animDiscsRef.current = null;
          setAnimating(false);
        }
      } else {
        const showAim = canMoveRef.current && !stateRef.current.winner;
        drawBoard(stateRef.current.discs, showAim);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CARROM_SIZE,
      y: ((clientY - rect.top) / rect.height) * CARROM_SIZE,
    };
  };

  const updateAimFromPointer = (clientX: number, clientY: number) => {
    if (!canMove || animating || state.winner) return;
    const pt = toCanvasCoords(clientX, clientY);
    if (!pt) return;
    const sy = state.turn === 1 ? CARROM_P1_Y : CARROM_P2_Y;
    const dx = pt.x - strikerXRef.current;
    const dy = pt.y - sy;
    if (Math.hypot(dx, dy) > 10) {
      setAimAngle(Math.atan2(dy, dx));
      setPower(Math.max(0.25, Math.min(1, Math.hypot(dx, dy) / 220)));
    }
  };

  return (
    <div className="w-full max-w-[540px] mx-auto select-none space-y-4">
      <div className="rounded-xl overflow-hidden shadow-md border border-[#3a1f16]">
        <canvas
          ref={canvasRef}
          width={CARROM_SIZE}
          height={CARROM_SIZE}
          onMouseDown={(e) => {
            draggingRef.current = true;
            updateAimFromPointer(e.clientX, e.clientY);
          }}
          onMouseMove={(e) => {
            if (canMove && !animating && !state.winner) {
              updateAimFromPointer(e.clientX, e.clientY);
            }
          }}
          onMouseUp={() => {
            if (draggingRef.current) {
              draggingRef.current = false;
              fireShot();
            }
          }}
          onTouchStart={(e) => {
            draggingRef.current = true;
            if (e.touches[0]) updateAimFromPointer(e.touches[0].clientX, e.touches[0].clientY);
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) updateAimFromPointer(e.touches[0].clientX, e.touches[0].clientY);
          }}
          onTouchEnd={() => {
            if (draggingRef.current) {
              draggingRef.current = false;
              fireShot();
            }
          }}
          className="w-full h-auto block touch-none cursor-crosshair"
          aria-label="Carrom board"
        />
      </div>

      {/* Striker baseline & power controls */}
      {canMove && !animating && !state.winner && (
        <div className="bg-surface-muted/70 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <label className="block text-xs text-ink-muted">
              <span className="flex justify-between mb-1">
                <span>Striker Position</span>
                <span className="font-mono tabular-nums">
                  {Math.round(((strikerX - CARROM_MIN_X) / (CARROM_MAX_X - CARROM_MIN_X)) * 100)}%
                </span>
              </span>
              <input
                type="range"
                min={CARROM_MIN_X + CARROM_STRIKER_R * 0.1}
                max={CARROM_MAX_X - CARROM_STRIKER_R * 0.1}
                value={strikerX}
                onChange={(e) => setStrikerX(Number(e.target.value))}
                className="w-full accent-accent cursor-pointer"
              />
            </label>
            <label className="block text-xs text-ink-muted">
              <span className="flex justify-between mb-1">
                <span>Shot Power</span>
                <span className="font-mono tabular-nums">{Math.round(power * 100)}%</span>
              </span>
              <input
                type="range"
                min={0.25}
                max={1}
                step={0.02}
                value={power}
                onChange={(e) => setPower(Number(e.target.value))}
                className="w-full accent-accent cursor-pointer"
              />
            </label>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-ink-subtle">Aim on the board and click to strike</span>
            <button
              type="button"
              onClick={fireShot}
              className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium cursor-pointer shrink-0"
            >
              Strike
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted tabular-nums">
        <span>White: {state.p1Potted}/9 · Black: {state.p2Potted}/9 · Queen: {state.queenState === 'p1' ? 'White' : state.queenState === 'p2' ? 'Black' : state.queenState.startsWith('pending') ? 'Needs cover' : 'Center'}</span>
        <span>{state.lastShotNote}</span>
      </div>
    </div>
  );
}
