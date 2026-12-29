import {useEffect, useMemo, useState} from 'react';
import {
  getReversiFlips,
  getReversiValidMoves,
  REV_SIZE,
  type ReversiState,
} from '../../shared/gameLogic';

interface ReversiBoardProps {
  state: ReversiState;
  canMove: boolean;
  onPlace: (r: number, c: number) => void;
}

export function ReversiBoard({state, canMove, onPlace}: ReversiBoardProps) {
  const [cursor, setCursor] = useState({r: 2, c: 3});

  const validMoves = useMemo(
    () => (canMove && !state.winner ? getReversiValidMoves(state.board, state.turn) : []),
    [canMove, state.board, state.turn, state.winner],
  );
  const validSet = useMemo(
    () => new Set(validMoves.map((m) => `${m.r},${m.c}`)),
    [validMoves],
  );
  const flippedSet = useMemo(
    () => new Set(state.flippedCells.map((c) => `${c.r},${c.c}`)),
    [state.flippedCells],
  );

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
        setCursor((p) => ({r: Math.min(REV_SIZE - 1, p.r + 1), c: p.c}));
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setCursor((p) => ({r: p.r, c: Math.max(0, p.c - 1)}));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setCursor((p) => ({r: p.r, c: Math.min(REV_SIZE - 1, p.c + 1)}));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (validSet.has(`${cursor.r},${cursor.c}`)) {
          onPlace(cursor.r, cursor.c);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canMove, cursor, onPlace, state.winner, validSet]);

  return (
    <div className="w-full max-w-[520px] mx-auto select-none">
      <div className="rounded-xl p-2.5 sm:p-3 shadow-md" style={{backgroundColor: '#a68255'}}>
        <div
          className="grid grid-cols-8 aspect-square gap-px p-px rounded-sm"
          style={{backgroundColor: '#113024'}}
        >
          {Array.from({length: REV_SIZE}, (_, r) =>
            Array.from({length: REV_SIZE}, (_, c) => {
              const val = state.board[r][c];
              const isValid = validSet.has(`${r},${c}`);
              const isLast = state.lastMove?.r === r && state.lastMove?.c === c;
              const isFlipped = flippedSet.has(`${r},${c}`);
              const isHover = isValid && cursor.r === r && cursor.c === c;
              const previewCount = isHover
                ? getReversiFlips(state.board, r, c, state.turn).length
                : 0;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onMouseEnter={() => setCursor({r, c})}
                  onClick={() => isValid && onPlace(r, c)}
                  disabled={!isValid}
                  aria-label={`Row ${r + 1}, Column ${c + 1}${isValid ? ', valid move' : ''}`}
                  className="relative flex items-center justify-center w-full h-full cursor-pointer disabled:cursor-default transition-colors duration-100"
                  style={{backgroundColor: isHover ? '#215943' : '#194534'}}
                >
                  {val !== 0 ? (
                    <span
                      className={`w-[78%] h-[78%] rounded-full flex items-center justify-center transition-all duration-200 ${
                        val === 1
                          ? 'bg-[#191d21] shadow-[inset_0_-3px_0_rgba(255,255,255,0.08),0_2px_3px_rgba(0,0,0,0.4)]'
                          : 'bg-[#f4efe4] shadow-[inset_0_-3px_0_rgba(0,0,0,0.16),0_2px_3px_rgba(0,0,0,0.3)]'
                      } ${isFlipped ? 'scale-105 ring-2 ring-[#f5c542]/70' : ''}`}
                    >
                      {isLast && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            val === 1 ? 'bg-[#c9411b]' : 'bg-[#c9411b]'
                          }`}
                        />
                      )}
                    </span>
                  ) : isValid ? (
                    <span className="flex items-center justify-center">
                      {previewCount > 0 ? (
                        <span className="font-mono text-[11px] font-semibold text-white/90 tabular-nums">
                          +{previewCount}
                        </span>
                      ) : (
                        <span className="w-2.5 h-2.5 rounded-full bg-white/30" />
                      )}
                    </span>
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ink-muted mt-3 tabular-nums">
        <span>Obsidian: {state.p1Count}</span>
        <span aria-hidden="true">·</span>
        <span>Ivory: {state.p2Count}</span>
        {state.lastPassBy && !state.winner && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-accent">
              {state.lastPassBy === 1 ? 'Obsidian' : 'Ivory'} passed (no valid moves)
            </span>
          </>
        )}
      </div>
    </div>
  );
}
