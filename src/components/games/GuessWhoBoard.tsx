import {useState} from 'react';
import {Check, Eye, EyeOff, HelpCircle, Target, X} from 'lucide-react';
import {
  CHARACTERS,
  GUESS_QUESTIONS,
  type CharacterTraits,
  type GuessQuestionId,
  type GuessWhoState,
  type PlayerNum,
} from '../../shared/gameLogic';

interface GuessWhoBoardProps {
  state: GuessWhoState;
  canMove: boolean;
  /** Which player is currently viewing the board (1, 2, or 'both' in local 2P) */
  viewerSeat: PlayerNum | 'both' | 'spectator';
  onAskQuestion: (questionId: GuessQuestionId) => void;
  onFinalGuess: (characterId: number) => void;
}

const HAIR_HEX: Record<CharacterTraits['hairColor'], string> = {
  dark: '#231f20',
  blond: '#d9a441',
  red: '#b5442a',
  silver: '#a8b0bc',
};

const SHIRT_HEX: Record<CharacterTraits['shirtColor'], string> = {
  blue: '#2563eb',
  red: '#dc2626',
  green: '#15803d',
  amber: '#d97706',
};

function CharacterPortrait({person, dimmed}: {person: CharacterTraits; dimmed?: boolean}) {
  const hair = HAIR_HEX[person.hairColor];
  const shirt = SHIRT_HEX[person.shirtColor];

  return (
    <svg
      viewBox="0 0 80 86"
      className={`w-full h-auto block transition-opacity ${dimmed ? 'opacity-25 grayscale' : 'opacity-100'}`}
      aria-hidden="true"
    >
      {/* Background tile */}
      <rect width="80" height="86" rx="8" fill="#f7f2e7" />

      {/* Back hair layer */}
      {person.hairStyle === 'long' && (
        <path d="M18 34 Q18 14 40 14 Q62 14 62 34 L64 62 Q40 68 16 62 Z" fill={hair} />
      )}
      {person.hairStyle === 'curly' && (
        <g fill={hair}>
          <circle cx="22" cy="28" r="11" />
          <circle cx="58" cy="28" r="11" />
          <circle cx="20" cy="42" r="9" />
          <circle cx="60" cy="42" r="9" />
        </g>
      )}
      {person.hairStyle === 'bun' && <circle cx="40" cy="12" r="9" fill={hair} />}

      {/* Shoulders & Shirt */}
      <path d="M14 86 Q14 62 40 62 Q66 62 66 86 Z" fill={shirt} />
      <rect x="34" y="54" width="12" height="12" rx="4" fill={person.skinTone} />

      {/* Head */}
      <ellipse cx="40" cy="38" rx="18" ry="20" fill={person.skinTone} />

      {/* Earrings */}
      {person.earrings && (
        <g fill="#f59e0b" stroke="#92400e" strokeWidth="0.8">
          <circle cx="21" cy="44" r="3" />
          <circle cx="59" cy="44" r="3" />
        </g>
      )}

      {/* Top Hair */}
      {!person.hat && (
        <path
          d={
            person.hairStyle === 'curly'
              ? 'M22 30 Q26 15 40 15 Q54 15 58 30 Q50 22 40 24 Q30 22 22 30 Z'
              : 'M22 32 Q23 16 40 16 Q57 16 58 32 Q48 23 40 25 Q32 23 22 32 Z'
          }
          fill={hair}
        />
      )}

      {/* Hat */}
      {person.hat && (
        <g>
          <path d="M22 26 Q24 10 40 10 Q56 10 58 26 Z" fill="#334155" />
          <rect x="14" y="23" width="52" height="5" rx="2.5" fill="#1e293b" />
          <rect x="23" y="19" width="34" height="3.5" fill="#f59e0b" />
        </g>
      )}

      {/* Eyes */}
      <circle cx="33" cy="37" r="2.2" fill="#1f2937" />
      <circle cx="47" cy="37" r="2.2" fill="#1f2937" />

      {/* Glasses */}
      {person.glasses && (
        <g fill="none" stroke="#1e293b" strokeWidth="2">
          <rect x="25" y="32" width="13" height="10" rx="3" />
          <rect x="42" y="32" width="13" height="10" rx="3" />
          <line x1="38" y1="37" x2="42" y2="37" />
        </g>
      )}

      {/* Beard / Facial Hair */}
      {person.beard && (
        <path
          d="M25 46 Q40 60 55 46 Q54 57 40 58 Q26 57 25 46 Z"
          fill={hair}
          opacity="0.92"
        />
      )}

      {/* Mouth */}
      {person.smiling ? (
        <path
          d="M34 47 Q40 53 46 47"
          fill="none"
          stroke={person.beard ? '#fde68a' : '#7c2d12'}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <line
          x1="35"
          y1="49"
          x2="45"
          y2="49"
          stroke={person.beard ? '#fde68a' : '#7c2d12'}
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function GuessWhoBoard({
  state,
  canMove,
  viewerSeat,
  onAskQuestion,
  onFinalGuess,
}: GuessWhoBoardProps) {
  const [guessMode, setGuessMode] = useState(false);
  const [peekSecret, setPeekSecret] = useState(false);

  const activePlayer: PlayerNum =
    viewerSeat === 'both' ? state.turn : viewerSeat === 'spectator' ? 1 : viewerSeat;
  const eliminated = new Set(activePlayer === 1 ? state.p1Eliminated : state.p2Eliminated);
  const asked = new Set(activePlayer === 1 ? state.p1Asked : state.p2Asked);
  const secretPerson =
    activePlayer === 1 ? CHARACTERS[state.p1SecretId] : CHARACTERS[state.p2SecretId];
  const remainingCount = CHARACTERS.length - eliminated.size;

  const isLocalBoth = viewerSeat === 'both';

  return (
    <div className="space-y-5">
      {/* Top Info Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
        <div className="flex items-center gap-3">
          {!isLocalBoth && viewerSeat !== 'spectator' ? (
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-11 rounded-md overflow-hidden border border-line shrink-0">
                <CharacterPortrait person={secretPerson} />
              </div>
              <div className="text-xs">
                <p className="text-ink-subtle">Your secret person</p>
                <p className="font-display text-sm font-semibold text-ink">{secretPerson.name}</p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setPeekSecret((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
            >
              {peekSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>
                {peekSecret
                  ? `P${activePlayer} is ${secretPerson.name}`
                  : `Peek P${activePlayer} Secret`}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs tabular-nums">
          <span className="text-ink-muted">
            <strong className="text-ink font-mono">{remainingCount}</strong> suspects left
          </span>
          {canMove && !state.winner && (
            <button
              type="button"
              onClick={() => setGuessMode((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                guessMode
                  ? 'bg-accent text-white'
                  : 'border border-line bg-surface hover:bg-surface-muted text-ink'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>{guessMode ? 'Cancel Guess' : 'Make Final Guess'}</span>
            </button>
          )}
        </div>
      </div>

      {guessMode && (
        <div className="px-4 py-2.5 rounded-lg bg-accent/10 border border-accent/30 text-xs text-accent">
          Click any suspect card below to make your final guess. A right guess wins immediately; a wrong guess gives the round to your opponent.
        </div>
      )}

      {/* 4x4 Character Portrait Grid */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
        {CHARACTERS.map((person) => {
          const isElim = eliminated.has(person.id);
          return (
            <button
              key={person.id}
              type="button"
              disabled={!guessMode || !canMove || Boolean(state.winner)}
              onClick={() => {
                if (guessMode && canMove && !state.winner) {
                  setGuessMode(false);
                  onFinalGuess(person.id);
                }
              }}
              className={`relative rounded-xl border overflow-hidden transition-all text-center ${
                isElim
                  ? 'border-line/60 bg-surface-muted'
                  : guessMode
                    ? 'border-accent hover:scale-[1.03] shadow-sm cursor-pointer'
                    : 'border-line bg-surface cursor-default'
              }`}
            >
              <div className="p-1.5 pb-0.5">
                <CharacterPortrait person={person} dimmed={isElim} />
              </div>
              <p
                className={`text-xs font-medium pb-1.5 truncate px-1 ${
                  isElim ? 'text-ink-subtle line-through' : 'text-ink'
                }`}
              >
                {person.name}
              </p>
              {isElim && (
                <div className="absolute top-1.5 right-1.5 text-ink-subtle">
                  <X className="w-3.5 h-3.5" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Question Picker */}
      {!state.winner && (
        <div className="pt-3 border-t border-line space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Ask a yes / no question to narrow the board</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {GUESS_QUESTIONS.map((q) => {
              const alreadyAsked = asked.has(q.id);
              return (
                <button
                  key={q.id}
                  type="button"
                  disabled={!canMove || alreadyAsked || guessMode}
                  onClick={() => onAskQuestion(q.id)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                    alreadyAsked
                      ? 'border-line/50 bg-surface-muted text-ink-subtle line-through cursor-not-allowed'
                      : !canMove || guessMode
                        ? 'border-line bg-surface text-ink-muted opacity-60 cursor-not-allowed'
                        : 'border-line bg-surface hover:border-accent hover:text-accent text-ink cursor-pointer'
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Clue Log */}
      {state.log.length > 0 && (
        <div className="pt-3 border-t border-line space-y-1.5">
          <h3 className="text-xs font-medium text-ink-subtle">Recent Clues</h3>
          <div className="max-h-36 overflow-y-auto space-y-1 text-xs">
            {state.log.slice(0, 6).map((entry, idx) => (
              <div
                key={`${entry.by}-${idx}-${entry.text}`}
                className="flex items-center justify-between gap-2 py-1 border-b border-line/50 last:border-b-0"
              >
                <span className="text-ink-muted">
                  <strong className="text-ink">P{entry.by}:</strong> {entry.text}
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-mono font-semibold ${
                    entry.answer ? 'text-emerald-brand' : 'text-accent'
                  }`}
                >
                  {entry.answer ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                  {entry.answer ? 'YES' : 'NO'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
