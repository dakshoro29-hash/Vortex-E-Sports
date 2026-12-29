import {useEffect, useMemo, useState} from 'react';
import {
  CHESS_SIZE,
  chessOwner,
  getChessLegalMoves,
  type ChessCoord,
  type ChessState,
} from '../../shared/gameLogic';

interface ChessBoardProps {
  state: ChessState;
  canMove: boolean;
  onMove: (from: ChessCoord, to: ChessCoord, promotion?: 'Q' | 'R' | 'B' | 'N') => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const PIECE_GLYPH: Record<string, string> = {
  K: '♔',
  Q: '♕',
  R: '♖',
  B: '♗',
  N: '♘',
  P: '♙',
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

export function ChessBoard({state, canMove, onMove}: ChessBoardProps) {
  const [selected, setSelected] = useState<ChessCoord | null>(null);
  const [cursor, setCursor] = useState<ChessCoord>({r: 6, c: 4});
  const [pendingPromo, setPendingPromo] = useState<{from: ChessCoord; to: ChessCoord} | null>(null);

  const legalMoves = useMemo(
    () => (canMove ? getChessLegalMoves(state, state.turn) : []),
    [canMove, state],
  );

  useEffect(() => {
    if (!canMove || state.winner) {
      setSelected(null);
      setPendingPromo(null);
    }
  }, [canMove, state.winner, state.turn]);

  const targetsForSelected = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter((m) => m.from.r === selected.r && m.from.c === selected.c);
  }, [legalMoves, selected]);

  const movableFromSet = useMemo(
    () => new Set(legalMoves.map((m) => `${m.from.r},${m.from.c}`)),
    [legalMoves],
  );

  const handleCellClick = (r: number, c: number) => {
    if (!canMove || state.winner || pendingPromo) return;
    setCursor({r, c});

    if (selected) {
      const matching = targetsForSelected.filter((m) => m.to.r === r && m.to.c === c);
      if (matching.length > 0) {
        if (matching.some((m) => Boolean(m.promotion))) {
          setPendingPromo({from: selected, to: {r, c}});
          return;
        }
        onMove(matching[0].from, matching[0].to);
        setSelected(null);
        return;
      }
    }

    if (movableFromSet.has(`${r},${c}`)) {
      setSelected({r, c});
    } else {
      setSelected(null);
    }
  };

  useEffect(() => {
    if (!canMove || state.winner || pendingPromo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setCursor((p) => ({r: Math.max(0, p.r - 1), c: p.c}));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setCursor((p) => ({r: Math.min(7, p.r + 1), c: p.c}));
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setCursor((p) => ({r: p.r, c: Math.max(0, p.c - 1)}));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setCursor((p) => ({r: p.r, c: Math.min(7, p.c + 1)}));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleCellClick(cursor.r, cursor.c);
      } else if (e.key === 'Escape') {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const targetSet = new Set(targetsForSelected.map((m) => `${m.to.r},${m.to.c}`));
  const checkedKing = state.inCheck ? (state.turn === 1 ? 'K' : 'k') : null;

  return (
    <div className="w-full max-w-[540px] mx-auto select-none space-y-3">
      {/* Top captured strip */}
      <div className="flex items-center justify-between text-xs text-ink-muted min-h-[20px]">
        <span className="truncate">
          {state.capturedByP2.length > 0
            ? `Black captured: ${state.capturedByP2.map((p) => PIECE_GLYPH[p]).join(' ')}`
            : 'Black captured: —'}
        </span>
        {state.lastMove && (
          <span className="font-mono text-ink shrink-0 ml-2">
            Last: {state.lastMove.san}
          </span>
        )}
      </div>

      <div className="relative rounded-xl p-2.5 sm:p-3 shadow-md" style={{backgroundColor: '#3b261b'}}>
        <div className="grid grid-cols-8 aspect-square rounded-md overflow-hidden border border-[#24160f]">
          {Array.from({length: CHESS_SIZE}, (_, r) =>
            Array.from({length: CHESS_SIZE}, (_, c) => {
              const isDark = (r + c) % 2 === 1;
              const piece = state.board[r][c];
              const own = chessOwner(piece);
              const isSelected = selected?.r === r && selected?.c === c;
              const isTarget = targetSet.has(`${r},${c}`);
              const isLast =
                (state.lastMove?.from.r === r && state.lastMove?.from.c === c) ||
                (state.lastMove?.to.r === r && state.lastMove?.to.c === c);
              const isChecked = checkedKing !== null && piece === checkedKing;
              const isCursor = canMove && !state.winner && cursor.r === r && cursor.c === c;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  disabled={!canMove || Boolean(state.winner)}
                  aria-label={`${FILES[c]}${8 - r}${piece ? ` ${own === 1 ? 'White' : 'Black'} ${piece}` : ''}`}
                  className="relative flex items-center justify-center w-full h-full cursor-pointer disabled:cursor-default transition-colors duration-75"
                  style={{
                    backgroundColor: isChecked
                      ? '#b91c1c'
                      : isSelected
                        ? '#c98a3b'
                        : isLast
                          ? isDark
                            ? '#7d623b'
                            : '#dfd09c'
                          : isDark
                            ? '#6d4c34'
                            : '#ebdcc2',
                  }}
                >
                  {r === 7 && (
                    <span
                      className={`absolute bottom-0.5 right-1 font-mono text-[9px] leading-none ${
                        isDark ? 'text-[#ebdcc2]/65' : 'text-[#6d4c34]/65'
                      }`}
                    >
                      {FILES[c]}
                    </span>
                  )}
                  {c === 0 && (
                    <span
                      className={`absolute top-0.5 left-1 font-mono text-[9px] leading-none ${
                        isDark ? 'text-[#ebdcc2]/65' : 'text-[#6d4c34]/65'
                      }`}
                    >
                      {8 - r}
                    </span>
                  )}

                  {isTarget && !piece && (
                    <span className="w-3 h-3 rounded-full bg-black/28 pointer-events-none" />
                  )}
                  {isTarget && piece && (
                    <span className="absolute inset-1 rounded-full border-3 border-[#f5c542] pointer-events-none" />
                  )}

                  {piece && (
                    <span
                      className={`text-3xl sm:text-4xl leading-none pointer-events-none ${
                        own === 1
                          ? 'text-[#fdfaf2] [text-shadow:0_1px_2px_rgba(0,0,0,0.65)]'
                          : 'text-[#1b1e23] [text-shadow:0_1px_0_rgba(255,255,255,0.22)]'
                      }`}
                    >
                      {PIECE_GLYPH[piece]}
                    </span>
                  )}

                  {isCursor && (
                    <span className="absolute inset-0.5 border border-white/55 pointer-events-none" />
                  )}
                </button>
              );
            }),
          )}
        </div>

        {/* Pawn promotion chooser */}
        {pendingPromo && (
          <div className="absolute inset-0 bg-black/55 rounded-xl flex items-center justify-center p-4 z-10">
            <div className="bg-surface rounded-xl p-5 text-center shadow-lg space-y-3">
              <p className="font-display text-base font-semibold text-ink">Promote pawn to:</p>
              <div className="flex items-center justify-center gap-2">
                {(['Q', 'R', 'B', 'N'] as const).map((promo) => (
                  <button
                    key={promo}
                    type="button"
                    onClick={() => {
                      onMove(pendingPromo.from, pendingPromo.to, promo);
                      setPendingPromo(null);
                      setSelected(null);
                    }}
                    className="w-12 h-12 rounded-lg border border-line bg-surface-muted hover:bg-surface text-2xl cursor-pointer flex items-center justify-center"
                    aria-label={`Promote to ${promo}`}
                  >
                    {PIECE_GLYPH[state.turn === 1 ? promo : promo.toLowerCase()]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPendingPromo(null)}
                className="text-xs text-ink-muted hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom captured strip + status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="truncate">
          {state.capturedByP1.length > 0
            ? `White captured: ${state.capturedByP1.map((p) => PIECE_GLYPH[p]).join(' ')}`
            : 'White captured: —'}
        </span>
        <span className={state.inCheck && !state.winner ? 'font-semibold text-accent' : ''}>
          {state.winner
            ? state.endReason === 'checkmate'
              ? `Checkmate — ${state.winner === 1 ? 'White' : 'Black'} wins`
              : state.endReason === 'stalemate'
                ? 'Draw by stalemate'
                : 'Match drawn'
            : state.inCheck
              ? `${state.turn === 1 ? 'White' : 'Black'} is in check`
              : `Move ${Math.floor(state.moveCount / 2) + 1} · ${state.turn === 1 ? 'White' : 'Black'} to move`}
        </span>
      </div>
    </div>
  );
}
