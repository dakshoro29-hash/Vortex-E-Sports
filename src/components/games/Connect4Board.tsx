import {useEffect, useState} from 'react';
import {C4_COLS, C4_ROWS, getConnect4DropRow, type Connect4State, type PlayerNum} from '../../shared/gameLogic';

interface Connect4BoardProps {
  state: Connect4State;
  canMove: boolean;
  mySeat: PlayerNum | 'both';
  onDrop: (col: number) => void;
}

export function Connect4Board({state, canMove, mySeat, onDrop}: Connect4BoardProps) {
  const [focusCol, setFocusCol] = useState(3);

  const isTyping = (target: EventTarget | null) => {
    const el = target as HTMLElement | null;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  };

  useEffect(() => {
    if (!canMove || state.winner) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setFocusCol((c) => Math.max(0, c - 1));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setFocusCol((c) => Math.min(C4_COLS - 1, c + 1));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (getConnect4DropRow(state.board, focusCol) !== -1) {
          onDrop(focusCol);
        }
      } else if (/^[1-7]$/.test(e.key)) {
        const col = Number(e.key) - 1;
        setFocusCol(col);
        if (getConnect4DropRow(state.board, col) !== -1) {
          onDrop(col);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canMove, focusCol, onDrop, state.board, state.winner]);

  const winSet = new Set(state.winCells.map((c) => `${c.r},${c.c}`));
  const activeColor = state.turn === 1 ? 'bg-[#c9411b]' : 'bg-[#f4efe4] border border-stone-300';
  const showGhost = canMove && !state.winner;
  const previewRow = showGhost ? getConnect4DropRow(state.board, focusCol) : -1;

  return (
    <div className="w-full max-w-[560px] mx-auto select-none">
      {/* Hover/Focus Drop Lane */}
      <div className="grid grid-cols-7 gap-2 px-3 pb-2">
        {Array.from({length: C4_COLS}, (_, col) => {
          const isFocused = showGhost && focusCol === col;
          const full = getConnect4DropRow(state.board, col) === -1;
          return (
            <button
              key={col}
              type="button"
              onMouseEnter={() => setFocusCol(col)}
              onClick={() => canMove && !state.winner && !full && onDrop(col)}
              disabled={!canMove || Boolean(state.winner) || full}
              aria-label={`Drop in column ${col + 1}`}
              className="flex flex-col items-center justify-end h-11 cursor-pointer disabled:cursor-default focus-visible:outline-2"
            >
              <div
                className={`w-8 h-8 rounded-full transition-all duration-150 ${
                  isFocused && !full ? `${activeColor} opacity-100 scale-100 shadow-sm` : 'opacity-0 scale-75'
                }`}
              />
              <span className="font-mono text-[11px] text-ink-subtle mt-0.5 tabular-nums">{col + 1}</span>
            </button>
          );
        })}
      </div>

      {/* Sculptural Walnut Board */}
      <div
        className="rounded-2xl p-3 sm:p-4 shadow-md"
        style={{backgroundColor: '#4a3123'}}
      >
        <div className="grid grid-cols-7 gap-2 sm:gap-2.5">
          {Array.from({length: C4_ROWS}, (_, r) =>
            Array.from({length: C4_COLS}, (_, c) => {
              const val = state.board[r][c];
              const isWin = winSet.has(`${r},${c}`);
              const isLast = state.lastMove?.r === r && state.lastMove?.c === c;
              const isPreview = previewRow === r && focusCol === c && val === 0;
              const full = getConnect4DropRow(state.board, c) === -1;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onMouseEnter={() => setFocusCol(c)}
                  onClick={() => canMove && !state.winner && !full && onDrop(c)}
                  disabled={!canMove || Boolean(state.winner) || full}
                  aria-label={`Column ${c + 1}, Row ${C4_ROWS - r}`}
                  className="aspect-square rounded-full flex items-center justify-center relative cursor-pointer disabled:cursor-default transition-transform duration-150 active:scale-95"
                  style={{backgroundColor: '#2c1c13'}}
                >
                  {val !== 0 ? (
                    <span
                      className={`w-[88%] h-[88%] rounded-full transition-transform duration-150 flex items-center justify-center ${
                        val === 1
                          ? 'bg-[#c9411b] shadow-[inset_0_-3px_0_rgba(0,0,0,0.22)]'
                          : 'bg-[#f4efe4] shadow-[inset_0_-3px_0_rgba(0,0,0,0.16)]'
                      } ${isWin ? 'ring-3 ring-[#f5c542] ring-offset-2 ring-offset-[#2c1c13]' : ''}`}
                    >
                      {isLast && !isWin && (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            val === 1 ? 'bg-white/70' : 'bg-[#4a3123]/45'
                          }`}
                        />
                      )}
                    </span>
                  ) : isPreview ? (
                    <span
                      className={`w-[84%] h-[84%] rounded-full opacity-35 ${
                        state.turn === 1 ? 'bg-[#c9411b]' : 'bg-[#f4efe4]'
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
        {state.winner
          ? state.winner === 'draw'
            ? 'Board full — Draw'
            : `Player ${state.winner} (${state.winner === 1 ? 'Vermilion' : 'Ivory'}) connected four`
          : mySeat === 'both'
            ? `Turn ${state.moveCount + 1} · Player ${state.turn} (${state.turn === 1 ? 'Vermilion' : 'Ivory'}) to drop`
            : canMove
              ? 'Your turn — click a lane or press keys 1–7'
              : 'Waiting for opponent move'}
      </p>
    </div>
  );
}
