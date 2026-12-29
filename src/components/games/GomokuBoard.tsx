import {useEffect, useState} from 'react';
import {GOM_SIZE, type GomokuState} from '../../shared/gameLogic';

interface GomokuBoardProps {
  state: GomokuState;
  canMove: boolean;
  onPlace: (r: number, c: number) => void;
}

const STAR_POINTS = new Set(['3,3', '3,9', '6,6', '9,3', '9,9']);

export function GomokuBoard({state, canMove, onPlace}: GomokuBoardProps) {
  const [cursor, setCursor] = useState({r: 6, c: 6});

  useEffect(() => {
    if (!canMove || state.winner) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setCursor((p) => ({r: Math.max(0, p.r - 1), c: p.c}));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setCursor((p) => ({r: Math.min(GOM_SIZE - 1, p.r + 1), c: p.c}));
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setCursor((p) => ({r: p.r, c: Math.max(0, p.c - 1)}));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setCursor((p) => ({r: p.r, c: Math.min(GOM_SIZE - 1, p.c + 1)}));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (state.board[cursor.r][cursor.c] === 0) {
          onPlace(cursor.r, cursor.c);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canMove, cursor, onPlace, state.board, state.winner]);

  const winSet = new Set(state.winCells.map((cell) => `${cell.r},${cell.c}`));

  return (
    <div className="w-full max-w-[540px] mx-auto select-none">
      <div
        className="rounded-xl p-3 sm:p-4 shadow-md border border-[#c7a872]"
        style={{backgroundColor: '#e5c997'}}
      >
        <div
          className="grid aspect-square w-full"
          style={{gridTemplateColumns: `repeat(${GOM_SIZE}, minmax(0, 1fr))`}}
        >
          {Array.from({length: GOM_SIZE}, (_, r) =>
            Array.from({length: GOM_SIZE}, (_, c) => {
              const val = state.board[r][c];
              const isWin = winSet.has(`${r},${c}`);
              const isLast = state.lastMove?.r === r && state.lastMove?.c === c;
              const isStar = STAR_POINTS.has(`${r},${c}`);
              const isHover = canMove && !state.winner && cursor.r === r && cursor.c === c && val === 0;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onMouseEnter={() => setCursor({r, c})}
                  onClick={() => canMove && !state.winner && val === 0 && onPlace(r, c)}
                  disabled={!canMove || Boolean(state.winner) || val !== 0}
                  aria-label={`Intersection row ${r + 1}, column ${c + 1}`}
                  className="relative flex items-center justify-center w-full h-full cursor-pointer disabled:cursor-default"
                >
                  {/* Grid crosshair lines */}
                  <span
                    aria-hidden="true"
                    className="absolute bg-[#5c4828]/65 pointer-events-none"
                    style={{
                      height: '1px',
                      left: c === 0 ? '50%' : '0',
                      right: c === GOM_SIZE - 1 ? '50%' : '0',
                      top: '50%',
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bg-[#5c4828]/65 pointer-events-none"
                    style={{
                      width: '1px',
                      top: r === 0 ? '50%' : '0',
                      bottom: r === GOM_SIZE - 1 ? '50%' : '0',
                      left: '50%',
                    }}
                  />
                  {isStar && val === 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute w-1.5 h-1.5 rounded-full bg-[#4a391e]"
                    />
                  )}
                  {val !== 0 ? (
                    <span
                      className={`relative z-10 w-[82%] h-[82%] rounded-full flex items-center justify-center transition-transform duration-100 ${
                        val === 1
                          ? 'bg-[#1a1d21] shadow-[0_2px_3px_rgba(0,0,0,0.35)]'
                          : 'bg-[#f8f5ee] border border-[#c6baa4] shadow-[0_2px_3px_rgba(0,0,0,0.2)]'
                      } ${isWin ? 'ring-2 ring-[#c9411b] scale-105' : ''}`}
                    >
                      {isLast && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isWin ? 'bg-[#c9411b]' : val === 1 ? 'bg-white/80' : 'bg-[#c9411b]'
                          }`}
                        />
                      )}
                    </span>
                  ) : isHover ? (
                    <span
                      className={`relative z-10 w-[76%] h-[76%] rounded-full opacity-40 ${
                        state.turn === 1 ? 'bg-[#1a1d21]' : 'bg-[#f8f5ee] border border-[#9e917a]'
                      }`}
                    />
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center mt-3 tabular-nums">
        Moves played: {state.moveCount} · {state.winner
          ? state.winner === 'draw'
            ? 'Draw'
            : `${state.winner === 1 ? 'Slate' : 'Shell'} aligned five`
          : `Turn: ${state.turn === 1 ? 'Slate (Black)' : 'Shell (White)'}`}
      </p>
    </div>
  );
}
