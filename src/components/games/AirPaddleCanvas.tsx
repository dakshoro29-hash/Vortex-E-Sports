import {useEffect, useRef} from 'react';
import {
  COURT_H,
  COURT_W,
  createAirPaddleState,
  PADDLE_H,
  PADDLE_MARGIN,
  PADDLE_W,
  PUCK_RADIUS,
  stepAirPaddle,
  type AirPaddleState,
  type Difficulty,
  type PlayerNum,
} from '../../shared/gameLogic';
import type {PaddleTickPayload} from '../../shared/protocol';
import {sfx} from '../../lib/audio';

interface AirPaddleCanvasProps {
  mode: 'bot' | 'local' | 'online';
  difficulty?: Difficulty;
  paused?: boolean;
  mySeat?: PlayerNum | 'spectator';
  resetKey?: number;
  onlineTickRef?: React.MutableRefObject<PaddleTickPayload | null>;
  initialOnlineState?: AirPaddleState;
  onOnlineInput?: (y: number) => void;
  onScoreChange?: (p1: number, p2: number, winner: PlayerNum | null, rally: number) => void;
}

export function AirPaddleCanvas({
  mode,
  difficulty = 'medium',
  paused = false,
  mySeat = 1,
  resetKey = 0,
  onlineTickRef,
  initialOnlineState,
  onOnlineInput,
  onScoreChange,
}: AirPaddleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<AirPaddleState>(initialOnlineState ?? createAirPaddleState());
  const keysRef = useRef<Set<string>>(new Set());
  const pointerYRef = useRef<number | null>(null);
  const lastReportedRef = useRef({p1: -1, p2: -1, winner: null as PlayerNum | null, rally: -1});
  const lastSentAtRef = useRef(0);

  const modeRef = useRef(mode);
  const diffRef = useRef(difficulty);
  const pausedRef = useRef(paused);
  const seatRef = useRef(mySeat);
  const onInputRef = useRef(onOnlineInput);
  const onScoreRef = useRef(onScoreChange);

  modeRef.current = mode;
  diffRef.current = difficulty;
  pausedRef.current = paused;
  seatRef.current = mySeat;
  onInputRef.current = onOnlineInput;
  onScoreRef.current = onScoreChange;

  useEffect(() => {
    stateRef.current = initialOnlineState ? {...initialOnlineState} : createAirPaddleState();
    lastReportedRef.current = {p1: -1, p2: -1, winner: null, rally: -1};
  }, [resetKey, mode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(e.key)) {
        e.preventDefault();
        keysRef.current.add(e.key.toLowerCase());
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => keysRef.current.clear();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastOnlineEvent: AirPaddleState['lastEvent'] = 'none';

    const drawCourt = (st: AirPaddleState) => {
      // Ash wood border
      ctx.fillStyle = '#d9cab0';
      ctx.fillRect(0, 0, COURT_W, COURT_H);

      // Slate-teal playing surface
      const pad = 8;
      ctx.fillStyle = '#1f3942';
      ctx.fillRect(pad, pad, COURT_W - pad * 2, COURT_H - pad * 2);

      // Court markings (cream)
      ctx.strokeStyle = 'rgba(244, 239, 228, 0.32)';
      ctx.lineWidth = 2;

      // Center line
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(COURT_W / 2, pad);
      ctx.lineTo(COURT_W / 2, COURT_H - pad);
      ctx.stroke();
      ctx.setLineDash([]);

      // Center circle
      ctx.beginPath();
      ctx.arc(COURT_W / 2, COURT_H / 2, 54, 0, Math.PI * 2);
      ctx.stroke();

      // Goal arcs
      ctx.beginPath();
      ctx.arc(pad, COURT_H / 2, 74, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(COURT_W - pad, COURT_H / 2, 74, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.stroke();

      // Subtle scoreboard on court
      ctx.fillStyle = 'rgba(244, 239, 228, 0.16)';
      ctx.font = '700 72px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(st.p1Score), COURT_W * 0.32, 92);
      ctx.fillText(String(st.p2Score), COURT_W * 0.68, 92);

      // Left paddle (Vermilion)
      const drawPaddle = (x: number, y: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y - PADDLE_H / 2, PADDLE_W, PADDLE_H, 6);
        ctx.fill();
      };
      drawPaddle(PADDLE_MARGIN, st.p1Y, '#c9411b');
      drawPaddle(COURT_W - PADDLE_MARGIN - PADDLE_W, st.p2Y, '#f4efe4');

      // Puck (Ivory with subtle shadow)
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.arc(st.puckX + 2, st.puckY + 3, PUCK_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8f5ee';
      ctx.beginPath();
      ctx.arc(st.puckX, st.puckY, PUCK_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      if (st.phase === 'serve') {
        ctx.fillStyle = 'rgba(244, 239, 228, 0.9)';
        ctx.font = '600 18px "IBM Plex Mono", monospace';
        ctx.fillText('SERVING', COURT_W / 2, COURT_H / 2 - 74);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;

      const keys = keysRef.current;
      const keySpeed = 520 * dt;

      if (modeRef.current === 'online') {
        // Apply latest authoritative server tick
        const tick = onlineTickRef?.current;
        if (tick) {
          stateRef.current = {
            ...stateRef.current,
            p1Y: tick.p1Y,
            p2Y: tick.p2Y,
            puckX: tick.puckX,
            puckY: tick.puckY,
            p1Score: tick.p1Score,
            p2Score: tick.p2Score,
            phase: tick.phase,
            serveTimer: tick.serveTimer,
            winner: tick.winner,
            rally: tick.rally,
            lastEvent: tick.lastEvent,
          };
          if (tick.lastEvent !== lastOnlineEvent) {
            if (tick.lastEvent === 'paddle') sfx.paddle();
            else if (tick.lastEvent === 'wall') sfx.wall();
            else if (tick.lastEvent === 'score') sfx.score();
            lastOnlineEvent = tick.lastEvent;
          }
        }

        // Send local player's desired paddle Y throttled to ~30Hz
        if (seatRef.current === 1 || seatRef.current === 2) {
          const currentY = seatRef.current === 1 ? stateRef.current.p1Y : stateRef.current.p2Y;
          let targetY: number | null = pointerYRef.current;
          const up = keys.has('w') || keys.has('arrowup');
          const down = keys.has('s') || keys.has('arrowdown');
          if (up || down) {
            pointerYRef.current = null;
            targetY = currentY + (down ? 1 : -1) * keySpeed * 2.2;
          }
          if (targetY !== null && now - lastSentAtRef.current > 28) {
            lastSentAtRef.current = now;
            onInputRef.current?.(targetY);
          }
        }
      } else if (!pausedRef.current) {
        const cur = stateRef.current;
        let p1Target: number | null = null;
        let p2Target: number | null = null;

        if (modeRef.current === 'bot') {
          if (pointerYRef.current !== null) {
            p1Target = pointerYRef.current;
          }
          const up = keys.has('w') || keys.has('arrowup');
          const down = keys.has('s') || keys.has('arrowdown');
          if (up || down) {
            pointerYRef.current = null;
            p1Target = cur.p1Y + (down ? 1 : -1) * keySpeed * 2.4;
          }
          // AI Bot tracking
          const reaction = diffRef.current === 'easy' ? 0.25 : diffRef.current === 'medium' ? 0.55 : 0.92;
          const aiSpeedCap =
            (diffRef.current === 'easy' ? 210 : diffRef.current === 'medium' ? 320 : 460) * dt;
          const desired = cur.puckVx > 0 ? cur.puckY : COURT_H / 2;
          const diff = (desired - cur.p2Y) * reaction;
          p2Target = cur.p2Y + Math.max(-aiSpeedCap, Math.min(aiSpeedCap, diff * 6));
        } else {
          // Local 2-Player: P1 uses W/S, P2 uses ArrowUp/ArrowDown
          if (keys.has('w') || keys.has('s')) {
            p1Target = cur.p1Y + (keys.has('s') ? 1 : -1) * keySpeed * 2.4;
          } else if (pointerYRef.current !== null) {
            p1Target = pointerYRef.current;
          }
          if (keys.has('arrowup') || keys.has('arrowdown')) {
            p2Target = cur.p2Y + (keys.has('arrowdown') ? 1 : -1) * keySpeed * 2.4;
          }
        }

        const next = stepAirPaddle(cur, dt, p1Target, p2Target);
        if (next.lastEvent === 'paddle') sfx.paddle();
        else if (next.lastEvent === 'wall') sfx.wall();
        else if (next.lastEvent === 'score') sfx.score();
        stateRef.current = next;
      }

      const st = stateRef.current;
      drawCourt(st);

      const rep = lastReportedRef.current;
      if (
        rep.p1 !== st.p1Score ||
        rep.p2 !== st.p2Score ||
        rep.winner !== st.winner ||
        rep.rally !== st.rally
      ) {
        lastReportedRef.current = {p1: st.p1Score, p2: st.p2Score, winner: st.winner, rally: st.rally};
        onScoreRef.current?.(st.p1Score, st.p2Score, st.winner, st.rally);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [onlineTickRef]);

  const updatePointer = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = ((clientY - rect.top) / rect.height) * COURT_H;
    pointerYRef.current = y;
  };

  return (
    <div className="w-full max-w-[740px] mx-auto select-none">
      <div className="rounded-xl overflow-hidden shadow-md border border-[#cbb796]">
        <canvas
          ref={canvasRef}
          width={COURT_W}
          height={COURT_H}
          onMouseMove={(e) => updatePointer(e.clientY)}
          onMouseLeave={() => {
            pointerYRef.current = null;
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) {
              updatePointer(e.touches[0].clientY);
            }
          }}
          onTouchStart={(e) => {
            if (e.touches[0]) {
              updatePointer(e.touches[0].clientY);
            }
          }}
          className="w-full h-auto block touch-none cursor-ns-resize"
          aria-label="Air Paddle Duel court"
        />
      </div>
      <p className="text-xs text-ink-muted text-center mt-3">
        {mode === 'local'
          ? 'Player 1: W / S (or pointer) · Player 2: ↑ / ↓'
          : mode === 'online'
            ? mySeat === 'spectator'
              ? 'Spectating live match'
              : `You control the ${mySeat === 1 ? 'left (Vermilion)' : 'right (Ivory)'} paddle · W / S, ↑ / ↓, or drag`
            : 'Move with W / S, ↑ / ↓, or drag pointer on the court · First to 7 wins'}
      </p>
    </div>
  );
}
