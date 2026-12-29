import {useEffect, useRef, useState} from 'react';
import {
  Anchor,
  Compass,
  Crown,
  Flame,
  Gem,
  Leaf,
  Moon,
  Sun,
} from 'lucide-react';
import type {MemoryState, MemorySymbol} from '../../shared/gameLogic';

interface MemoryBoardProps {
  state: MemoryState;
  canMove: boolean;
  onFlip: (index: number) => void;
}

const SYMBOL_META: Record<
  MemorySymbol,
  {label: string; color: string; Icon: React.FC<{className?: string}>}
> = {
  sun: {label: 'Sun', color: 'text-amber-600', Icon: Sun},
  moon: {label: 'Moon', color: 'text-indigo-600', Icon: Moon},
  leaf: {label: 'Leaf', color: 'text-emerald-700', Icon: Leaf},
  flame: {label: 'Flame', color: 'text-orange-600', Icon: Flame},
  anchor: {label: 'Anchor', color: 'text-slate-700', Icon: Anchor},
  compass: {label: 'Compass', color: 'text-sky-700', Icon: Compass},
  crown: {label: 'Crown', color: 'text-yellow-700', Icon: Crown},
  gem: {label: 'Gem', color: 'text-rose-600', Icon: Gem},
};

export function MemoryBoard({state, canMove, onFlip}: MemoryBoardProps) {
  const [peekIndices, setPeekIndices] = useState<number[]>([]);
  const lastSeqRef = useRef(0);

  // Briefly keep a mismatched pair visible so both players can memorize them
  useEffect(() => {
    const lp = state.lastPair;
    if (!lp || lp.seq === lastSeqRef.current) return;
    lastSeqRef.current = lp.seq;
    if (!lp.matched) {
      setPeekIndices(lp.indices);
      const timer = window.setTimeout(() => {
        setPeekIndices([]);
      }, 950);
      return () => window.clearTimeout(timer);
    }
    setPeekIndices([]);
  }, [state.lastPair]);

  const busyPeeking = peekIndices.length > 0 && state.revealed.length === 2;

  return (
    <div className="w-full max-w-[520px] mx-auto space-y-5">
      <div className="flex items-center justify-between text-sm tabular-nums px-1">
        <span className="font-medium text-ink">
          P1 Pairs: <strong className="font-mono text-accent">{state.p1Score}</strong>
        </span>
        <span className="text-xs text-ink-subtle">Moves: {state.moves}</span>
        <span className="font-medium text-ink">
          P2 Pairs: <strong className="font-mono text-ink">{state.p2Score}</strong>
        </span>
      </div>

      <div className="grid grid-cols-4 gap-3 sm:gap-4" role="grid" aria-label="Memory matching cards">
        {state.cards.map((card, idx) => {
          const isMatched = card.matchedBy !== null;
          const isFaceUp =
            isMatched ||
            state.revealed.includes(idx) ||
            peekIndices.includes(idx);
          const meta = SYMBOL_META[card.symbol];
          const Icon = meta.Icon;
          const disabled = !canMove || isMatched || state.revealed.includes(idx) || busyPeeking;

          return (
            <button
              key={card.id}
              type="button"
              disabled={disabled}
              onClick={() => onFlip(idx)}
              aria-label={isFaceUp ? `${meta.label} card` : `Hidden card ${idx + 1}`}
              className={`relative aspect-square rounded-xl border transition-all duration-200 flex flex-col items-center justify-center select-none focus-visible:outline-2 focus-visible:outline-accent ${
                isMatched
                  ? card.matchedBy === 1
                    ? 'bg-accent/10 border-accent/40 opacity-85 cursor-default'
                    : 'bg-slate-100 border-slate-300 opacity-85 cursor-default'
                  : isFaceUp
                    ? 'bg-[#fffdf8] border-stone-300 shadow-sm scale-[1.02] cursor-default'
                    : 'bg-slate-800 border-slate-700 hover:bg-slate-700 cursor-pointer active:scale-95'
              }`}
            >
              {isFaceUp ? (
                <>
                  <Icon className={`w-8 h-8 sm:w-10 sm:h-10 ${meta.color}`} />
                  <span className="text-[11px] font-medium text-ink-muted mt-1.5">
                    {meta.label}
                  </span>
                  {isMatched && (
                    <span className="absolute top-1.5 right-2 font-mono text-[10px] font-semibold text-ink-subtle">
                      P{card.matchedBy}
                    </span>
                  )}
                </>
              ) : (
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border border-slate-500/60 flex items-center justify-center">
                  <div className="w-3 h-3 rotate-45 bg-slate-500/50" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-ink-muted text-center">
        Flip two cards per turn · Finding a match keeps your turn immediately
      </p>
    </div>
  );
}
