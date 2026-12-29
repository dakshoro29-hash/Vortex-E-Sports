import {useEffect, useMemo, useState} from 'react';
import {Crown} from 'lucide-react';
import {
  CHK_SIZE,
  checkersPieceOwner,
  getCheckersLegalMoves,
  isCheckersKing,
  type CellCoord,
  type CheckersState,
  type PlayerNum,
} from '../../shared/gameLogic';

interface CheckersBoardProps {
  state: CheckersState;
  canMove: boolean;
  onMove: (from: CellCoord, to: CellCoord) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function CheckersBoard({state, canMove, onMove}: CheckersBoardProps) {
  const [selected, setSelected] = useState<CellCoord | null>(null);
  const [cursor, setCursor] = useState<CellCoord>({r: 5, c: 2});

  const legalMoves = useMemo(
    () => (canMove ? getCheckersLegalMoves(state, state.turn) : []),
    [canMove, state],
  );

  const hasForcedCapture = legalMoves.some((m) => Boolean(m.capture));

  useEffect(() => {
    if (state.mustContinueFrom && canMove) {
      setSelected(state.mustContinueFrom);
      setCursor(state.mustContinueFrom);
    } else if (!canMove || state.winner) {
      setSelected(null);
    } else if (selected) {
      const stillValid = legalMoves.some(
        (m) => m.from.r === selected.r && m.from.c === selected.c,
      );
      if (!stillValid) setSelected(null);
    }
  }, [canMove, legalMoves, selected, state.mustContinueFrom, state.winner]);

  const targetsForSelected = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter((m) => m.from.r === selected.r && m.from.c === selected.c);
  }, [legalMoves, selected]);

  const movableFromSet = useMemo(
    () => new Set(legalMoves.map((m) => `${m.from.r},${m.from.c}`)),
    [legalMoves],
  );

  const handleCellClick = (r: number, c: number) => {
    if (!canMove || state.winner) return;
    setCursor({r, c});

    if (selected) {
      const moveMatch = targetsForSelected.find((m) => m.to.r === r && m.to.c === c);
      if (moveMatch) {
        onMove(moveMatch.from, moveMatch.to);
        setSelected(null);
        return;
      }
    }

    if (movableFromSet.has(`${r},${c}`)) {
      setSelected({r, c});
    } else if (!state.mustContinueFrom) {
      setSelected(null);
    }
  };

  useEffect(() => {
    if (!canMove || state.winner) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setCursor((cur) => ({r: Math.max(0, cur.r - 1), c: cur.c}));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setCursor((cur) => ({r: Math.min(CHK_SIZE - 1, cur.r + 1), c: cur.c}));
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setCursor((cur) => ({r: cur.r, c: Math.max(0, cur.c - 1)}));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setCursor((cur) => ({r: cur.r, c: Math.min(CHK_SIZE - 1, cur.c + 1)}));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleCellClick(cursor.r, cursor.c);
      } else if (e.key === 'Escape' && !state.mustContinueFrom) {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const targetMap = new Map<string, boolean>();
  for (const t of targetsForSelected) {
    targetMap.set(`${t.to.r},${t.to.c}`, Boolean(t.capture));
  }

  const labelOwner = (p: PlayerNum) => (p === 1 ? 'Charcoal' : 'Ivory');

  return (
    <div className="w-full max-w-[520px] mx-auto select-none">
      <div className="rounded-xl p-2.5 sm:p-3 shadow-md" style={{backgroundColor: '#3b261b'}}>
        <div className="grid grid-cols-8 aspect-square rounded-md overflow-hidden border border-[#2a1b13]">
          {Array.from({length: CHK_SIZE}, (_, r) =>
            Array.from({length: CHK_SIZE}, (_, c) => {
              const isDark = (r + c) % 2 === 1;
              const val = state.board[r][c];
              const owner = checkersPieceOwner(val);
              const king = isCheckersKing(val);
              const isSelected = selected?.r === r && selected?.c === c;
              const isMovable = movableFromSet.has(`${r},${c}`);
              const isTarget = targetMap.has(`${r},${c}`);
              const isCaptureTarget = targetMap.get(`${r},${c}`) === true;
              const isLastFrom = state.lastMove?.from.r === r && state.lastMove?.from.c === c;
              const isLastTo = state.lastMove?.to.r === r && state.lastMove?.to.c === c;
              const isCursor = canMove && !state.winner && cursor.r === r && cursor.c === c;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  disabled={!canMove || Boolean(state.winner) || !isDark}
                  aria-label={`${FILES[c]}${8 - r}${owner ? ` ${labelOwner(owner)} ${king ? 'king' : 'piece'}` : ''}`}
                  className="relative flex items-center justify-center w-full h-full cursor-pointer disabled:cursor-default"
                  style={{
                    backgroundColor: isDark
                      ? isLastFrom || isLastTo
                        ? '#6f4b32'
                        : '#5a3d29'
                      : '#e8d7bc',
                  }}
                >
                  {r === CHK_SIZE - 1 && (
                    <span
                      className={`absolute bottom-0.5 right-1 font-mono text-[9px] leading-none ${
                        isDark ? 'text-[#e8d7bc]/55' : 'text-[#5a3d29]/55'
                      }`}
                    >
                      {FILES[c]}
                    </span>
                  )}
                  {c === 0 && (
                    <span
                      className={`absolute top-0.5 left-1 font-mono text-[9px] leading-none ${
                        isDark ? 'text-[#e8d7bc]/55' : 'text-[#5a3d29]/55'
                      }`}
                    >
                      {8 - r}
                    </span>
                  )}

                  {isTarget && (
                    <span
                      className={`absolute rounded-full pointer-events-none ${
                        isCaptureTarget
                          ? 'w-7 h-7 sm:w-8 sm:h-8 border-2 border-[#f5c542] bg-[#f5c542]/25'
                          : 'w-3.5 h-3.5 bg-[#f5c542]/80'
                      }`}
                    />
                  )}

                  {owner && (
                    <span
                      className={`w-[76%] h-[76%] rounded-full flex items-center justify-center transition-transform duration-150 ${
                        owner === 1
                          ? 'bg-[#21252c] border-2 border-[#3c424d] text-[#f5c542] shadow-[inset_0_-3px_0_rgba(0,0,0,0.45)]'
                          : 'bg-[#f4efe4] border-2 border-[#cfc5b2] text-[#7c5319] shadow-[inset_0_-3px_0_rgba(0,0,0,0.16)]'
                      } ${isSelected ? 'scale-108 ring-2 ring-[#f5c542]' : isMovable && hasForcedCapture ? 'ring-2 ring-[#f59e0b]/90' : ''}`}
                    >
                      {king && <Crown className="w-4 h-4 sm:w-5 sm:h-5" />}
                    </span>
                  )}

                  {isCursor && (
                    <span className="absolute inset-0.5 border border-white/50 pointer-events-none" />
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ink-muted mt-3 tabular-nums">
        <span>Charcoal: {state.p1Count}</span>
        <span aria-hidden="true">·</span>
        <span>Ivory: {state.p2Count}</span>
        {hasForcedCapture && canMove && !state.winner && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-accent">Capture required</span>
          </>
        )}
      </div>
    </div>
  );
}
