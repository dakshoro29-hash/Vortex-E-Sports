import {useCallback, useEffect, useRef, useState} from 'react';
import {
  BALL_R,
  POCKET_R,
  stepTablePhysics,
  TABLE_H,
  TABLE_PAD,
  TABLE_POCKETS,
  TABLE_W,
  type BilliardsState,
  type Disc,
  type Pool8State,
} from '../../shared/gameLogic';
import {sfx} from '../../lib/audio';

type CueTableState = Pool8State | BilliardsState;

interface PoolTableCanvasProps {
  state: CueTableState;
  canMove: boolean;
  onShoot: (angle: number, power: number) => void;
}

const POOL_COLORS: Record<number, string> = {
  1: '#e4b324',
  2: '#1d4ed8',
  3: '#c9411b',
  4: '#6d28d9',
  5: '#ea580c',
  6: '#15803d',
  7: '#7f1d1d',
  8: '#181b20',
  9: '#e4b324',
  10: '#1d4ed8',
  11: '#c9411b',
  12: '#6d28d9',
  13: '#ea580c',
  14: '#15803d',
  15: '#7f1d1d',
};

export function PoolTableCanvas({state, canMove, onShoot}: PoolTableCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [aimAngle, setAimAngle] = useState(0);
  const [power, setPower] = useState(0.7);
  const [animating, setAnimating] = useState(false);

  const animDiscsRef = useRef<Disc[] | null>(null);
  const lastShotSeqRef = useRef<number>(state.shotSeq);
  const stateRef = useRef(state);
  const canMoveRef = useRef(canMove);
  const aimAngleRef = useRef(aimAngle);
  const powerRef = useRef(power);

  stateRef.current = state;
  canMoveRef.current = canMove;
  aimAngleRef.current = aimAngle;
  powerRef.current = power;

  const isBilliards = state.kind === 'billiards';
  const activeCueId = isBilliards ? (state.turn === 1 ? 1 : 2) : 0;

  useEffect(() => {
    if (state.shotSeq === lastShotSeqRef.current) return;
    lastShotSeqRef.current = state.shotSeq;

    if (state.lastShot && state.preShotDiscs) {
      const discs = state.preShotDiscs.map((d) => ({...d}));
      const cueId = state.kind === 'billiards' ? (state.lastShot.player === 1 ? 1 : 2) : 0;
      const cue = discs.find((d) => d.id === cueId);
      if (cue) {
        const speed = (state.kind === 'billiards' ? 260 : 280) + state.lastShot.power * (state.kind === 'billiards' ? 760 : 780);
        cue.vx = Math.cos(state.lastShot.angle) * speed;
        cue.vy = Math.sin(state.lastShot.angle) * speed;
      }
      animDiscsRef.current = discs;
      setAnimating(true);
      sfx.cueStrike();
    } else {
      animDiscsRef.current = null;
      setAnimating(false);
    }
  }, [state.kind, state.lastShot, state.preShotDiscs, state.shotSeq]);

  const fireShot = useCallback(() => {
    if (!canMoveRef.current || animating || stateRef.current.winner) return;
    onShoot(aimAngleRef.current, powerRef.current);
  }, [animating, onShoot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawBall = (d: Disc, mode: 'pool8' | 'billiards') => {
      if (d.potted) return;

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(d.x + 2, d.y + 3, d.r, 0, Math.PI * 2);
      ctx.fill();

      if (mode === 'billiards') {
        ctx.fillStyle = d.kind === 'white' ? '#f8f5ee' : d.kind === 'yellow' ? '#eab308' : '#c9411b';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (d.id === 0) {
          ctx.fillStyle = '#f8f5ee';
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const color = POOL_COLORS[d.id] ?? '#222';
          const isStripe = d.id >= 9;
          ctx.fillStyle = isStripe ? '#f8f5ee' : color;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();

          if (isStripe) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
            ctx.clip();
            ctx.fillStyle = color;
            ctx.fillRect(d.x - d.r, d.y - d.r * 0.56, d.r * 2, d.r * 1.12);
            ctx.restore();
          }

          // Number badge
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(d.x, d.y, 4.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#14161a';
          ctx.font = '700 6.5px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(d.id), d.x, d.y + 0.4);
        }
      }

      // Gloss highlight
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.32, d.y - d.r * 0.32, d.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawTable = (discs: Disc[], showAim: boolean) => {
      const st = stateRef.current;
      const billiardsMode = st.kind === 'billiards';

      // Outer wood rails
      ctx.fillStyle = billiardsMode ? '#3b2418' : '#7b5a3a';
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);

      // Felt playing surface
      ctx.fillStyle = billiardsMode ? '#145238' : '#264b63';
      ctx.fillRect(TABLE_PAD, TABLE_PAD, TABLE_W - TABLE_PAD * 2, TABLE_H - TABLE_PAD * 2);

      // Cushion inner rim
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 4;
      ctx.strokeRect(TABLE_PAD, TABLE_PAD, TABLE_W - TABLE_PAD * 2, TABLE_H - TABLE_PAD * 2);

      // Baulk line & D (classic cue table markings)
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(205, TABLE_PAD);
      ctx.lineTo(205, TABLE_H - TABLE_PAD);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(205, TABLE_H / 2, 58, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.stroke();

      // Foot spot
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.arc(billiardsMode ? 585 : 560, TABLE_H / 2, 3, 0, Math.PI * 2);
      ctx.fill();

      // 6 pockets
      for (const p of TABLE_POCKETS) {
        ctx.fillStyle = '#0e1114';
        ctx.beginPath();
        ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = billiardsMode ? '#a87d43' : '#c09c64';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Draw balls
      for (const d of discs) {
        drawBall(d, st.kind);
      }

      // Draw aim line + cue stick
      if (showAim) {
        const cueId = billiardsMode ? (st.turn === 1 ? 1 : 2) : 0;
        const cue = discs.find((d) => d.id === cueId && !d.potted);
        if (cue) {
          const ang = aimAngleRef.current;
          const pwr = powerRef.current;
          // Dashed forward guide
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.68)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(cue.x + Math.cos(ang) * (BALL_R + 4), cue.y + Math.sin(ang) * (BALL_R + 4));
          ctx.lineTo(cue.x + Math.cos(ang) * (95 + pwr * 120), cue.y + Math.sin(ang) * (95 + pwr * 120));
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // Cue stick behind cue ball pulled back proportionally to power
          const pull = BALL_R + 12 + pwr * 38;
          const butt = pull + 150;
          ctx.strokeStyle = '#e2c391';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cue.x - Math.cos(ang) * pull, cue.y - Math.sin(ang) * pull);
          ctx.lineTo(cue.x - Math.cos(ang) * butt, cue.y - Math.sin(ang) * butt);
          ctx.stroke();

          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(cue.x - Math.cos(ang) * pull, cue.y - Math.sin(ang) * pull);
          ctx.lineTo(cue.x - Math.cos(ang) * (pull + 6), cue.y - Math.sin(ang) * (pull + 6));
          ctx.stroke();
        }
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
          const res = stepTablePhysics(animDiscsRef.current, subDt);
          if (res.potted.length > 0) pottedAny = true;
          if (res.collided) collidedAny = true;
        }
        if (pottedAny) sfx.pocket();
        else if (collidedAny) sfx.clack();

        const moving = animDiscsRef.current.some(
          (d) => !d.potted && Math.hypot(d.vx, d.vy) > 4,
        );
        drawTable(animDiscsRef.current, false);
        if (!moving) {
          animDiscsRef.current = null;
          setAnimating(false);
        }
      } else {
        drawTable(stateRef.current.discs, canMoveRef.current && !stateRef.current.winner);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const updateAim = (clientX: number, clientY: number) => {
    if (!canMove || animating || state.winner) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * TABLE_W;
    const y = ((clientY - rect.top) / rect.height) * TABLE_H;
    const cue = state.discs.find((d) => d.id === activeCueId);
    if (!cue) return;
    const dx = x - cue.x;
    const dy = y - cue.y;
    if (Math.hypot(dx, dy) > 8) {
      setAimAngle(Math.atan2(dy, dx));
    }
  };

  return (
    <div className="w-full max-w-[740px] mx-auto select-none space-y-4">
      <div className="rounded-xl overflow-hidden shadow-md border border-[#3b261b]/40">
        <canvas
          ref={canvasRef}
          width={TABLE_W}
          height={TABLE_H}
          onMouseMove={(e) => updateAim(e.clientX, e.clientY)}
          onClick={(e) => {
            updateAim(e.clientX, e.clientY);
            fireShot();
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) updateAim(e.touches[0].clientX, e.touches[0].clientY);
          }}
          onTouchStart={(e) => {
            if (e.touches[0]) updateAim(e.touches[0].clientX, e.touches[0].clientY);
          }}
          className="w-full h-auto block touch-none cursor-crosshair"
          aria-label={isBilliards ? 'English Billiards table' : '8 Ball Pool table'}
        />
      </div>

      {canMove && !animating && !state.winner && (
        <div className="bg-surface-muted/70 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <label className="flex-1 min-w-[200px] text-xs text-ink-muted">
            <span className="flex justify-between mb-1">
              <span>Cue Power</span>
              <span className="font-mono tabular-nums">{Math.round(power * 100)}%</span>
            </span>
            <input
              type="range"
              min={0.22}
              max={1}
              step={0.02}
              value={power}
              onChange={(e) => setPower(Number(e.target.value))}
              className="w-full accent-accent cursor-pointer"
            />
          </label>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-ink-subtle hidden sm:inline">
              Point cue to aim, click table or press Shoot
            </span>
            <button
              type="button"
              onClick={fireShot}
              className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium cursor-pointer"
            >
              Shoot
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted tabular-nums">
        {state.kind === 'pool8' ? (
          <span>
            P1: {state.p1Group ? `${state.p1Group} (${state.p1Remaining} left)` : 'Open'} · P2: {state.p2Group ? `${state.p2Group} (${state.p2Remaining} left)` : 'Open'}
          </span>
        ) : (
          <span>
            White: {state.p1Score} pts · Yellow: {state.p2Score} pts · Target: {state.targetScore}
          </span>
        )}
        <span>{state.lastShotNote}</span>
      </div>
    </div>
  );
}
