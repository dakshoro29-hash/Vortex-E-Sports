import {useEffect, useState} from 'react';
import type {TicTacToeState} from '../../shared/gameLogic';

interface TicTacToeBoardProps {
  state: TicTacToeState;
  canMove: boolean;
  onMove: (index: number) => void;
}

export function TicTacToeBoard({state, canMove, onMove}: TicTacToeBoardProps) {
  const [cursor, setCursor] = useState(4);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    if (!canMove) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;

      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (state.board[idx] === 0) {
          e.preventDefault();
          onMove(idx);
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setCursor((c) => (c % 3 === 0 ? c + 2 : c - 1));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setCursor((c) => (c % 3 === 2 ? c - 2 : c + 1));
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setCursor((c) => (c < 3 ? c + 6 : c - 3));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setCursor((c) => (c >= 6 ? c - 6 : c + 3));
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (state.board[cursor] === 0) {
          e.preventDefault();
          onMove(cursor);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canMove, cursor, onMove, state.board]);

  return (
    <div className="w-full max-w-[420px] mx-auto select-none space-y-4">
      <div
        className="rounded-2xl p-4 sm:p-5 shadow-md border border-[#3e2616]"
        style={{
          background: 'linear-gradient(145deg, #6b442a 0%, #4e301d 100%)',
        }}
      >
        <div className="grid grid-cols-3 gap-3 sm:gap-3.5" role="grid" aria-label="Tic Tac Toe board">
          {state.board.map((val, idx) => {
            const isWin = state.winLine.includes(idx);
            const isLast = state.lastMove === idx;
            const isPreview = canMove && val === 0 && (hovered === idx || cursor === idx);
            const row = Math.floor(idx / 3) + 1;
            const col = (idx % 3) + 1;

            return (
              <button
                key={idx}
                type="button"
                disabled={!canMove || val !== 0}
                onMouseEnter={() => {
                  setHovered(idx);
                  setCursor(idx);
                }}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onMove(idx)}
                aria-label={`Row ${row}, Column ${col}${val === 1 ? ' X' : val === 2 ? ' O' : ' empty'}`}
                className={`aspect-square rounded-xl flex items-center justify-center relative transition-all duration-150 ${
                  isWin
                    ? 'bg-[#214536] ring-2 ring-[#f5c542] shadow-inner'
                    : isLast
                      ? 'bg-[#3d2415] ring-1 ring-[#d4a359]/70 shadow-inner'
                      : 'bg-[#3c2314] shadow-inner'
                } ${canMove && val === 0 ? 'cursor-pointer hover:bg-[#492b19]' : 'cursor-default'}`}
              >
                {val === 1 && (
                  <svg viewBox="0 0 80 80" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
                    <path
                      d="M19 19 L61 61 M61 19 L19 61"
                      stroke="#d4af5f"
                      strokeWidth="11"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M19 19 L61 61 M61 19 L19 61"
                      stroke="#f6df98"
                      strokeWidth="4"
                      strokeLinecap="round"
                      fill="none"
                      opacity="0.55"
                    />
                  </svg>
                )}

                {val === 2 && (
                  <svg viewBox="0 0 80 80" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md">
                    <circle
                      cx="40"
                      cy="40"
                      r="23"
                      stroke="#f4efe4"
                      strokeWidth="11"
                      fill="none"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r="23"
                      stroke="#d6cbb8"
                      strokeWidth="2"
                      fill="none"
                      opacity="0.7"
                    />
                  </svg>
                )}

                {isPreview && (
                  <span className="opacity-25 pointer-events-none">
                    {state.turn === 1 ? (
                      <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16">
                        <path
                          d="M20 20 L60 60 M60 20 L20 60"
                          stroke="#f6df98"
                          strokeWidth="10"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16">
                        <circle
                          cx="40"
                          cy="40"
                          r="22"
                          stroke="#f4efe4"
                          strokeWidth="10"
                          fill="none"
                        />
                      </svg>
                    )}
                  </span>
                )}

                {val === 0 && (
                  <span className="absolute bottom-1.5 right-2 font-mono text-[10px] text-[#f4efe4]/25">
                    {idx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center">
        Click any square or press keys <span className="font-mono text-ink">1–9</span> / Arrow keys + Enter
      </p>
    </div>
  );
}
