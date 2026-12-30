import {Check, BookOpen, Keyboard, Play, Users} from 'lucide-react';
import {GAME_CATALOG, getGameGuide} from '../lib/gameCatalog';
import {GameImage} from './GameImage';
import type {GameId} from '../shared/gameLogic';
import type {DrillType} from './ControlsLabView';

interface LearnViewProps {
  selectedGameId: GameId;
  onSelectGame: (id: GameId) => void;
  learnedGames: GameId[];
  onToggleLearned: (id: GameId) => void;
  onPlaySolo: (id: GameId) => void;
  onQuickMatch: (id: GameId) => void;
  onPracticeControls: (gameId: GameId, drill: DrillType) => void;
}

export function LearnView({
  selectedGameId,
  onSelectGame,
  learnedGames,
  onToggleLearned,
  onPlaySolo,
  onQuickMatch,
  onPracticeControls,
}: LearnViewProps) {
  const guide = getGameGuide(selectedGameId);
  const isLearned = learnedGames.includes(guide.id);

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-line">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-ink-muted mb-2">
            Game Library · {learnedGames.length} of {GAME_CATALOG.length} guides completed
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Learn the rules before you sit down
          </h1>
          <p className="text-base text-ink-muted mt-3 leading-relaxed">
            Every game includes clear turn-by-turn rules, opening strategy tips, common mistakes to avoid, and exact control mappings.
          </p>
        </div>
      </div>

      {/* Game selector tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-surface-muted rounded-lg mt-6 overflow-x-auto w-fit max-w-full">
        {GAME_CATALOG.map((g) => {
          const active = g.id === guide.id;
          const done = learnedGames.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectGame(g.id)}
              className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                active
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <span>{g.shortTitle}</span>
              {done && <Check className="w-3.5 h-3.5 text-emerald-brand" aria-label="Learned" />}
            </button>
          );
        })}
      </div>

      {/* Two-column editorial guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mt-8 items-start">
        <div className="lg:col-span-7 space-y-10">
          <div className="rounded-xl overflow-hidden bg-surface-muted aspect-[4/3] sm:aspect-[16/10]">
            <GameImage
              src={guide.image}
              alt={guide.imageAlt}
              title={guide.title}
              fallbackBg={guide.fallbackBg}
              className="w-full h-full object-cover"
            />
          </div>

          <section>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-2">
              <span>{guide.genre}</span>
              <span aria-hidden="true">·</span>
              <span>{guide.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span>{guide.pacing}</span>
              <span aria-hidden="true">·</span>
              <span>{guide.duration}</span>
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
              {guide.title}
            </h2>
            <p className="text-base text-ink-muted mt-3 leading-relaxed max-w-[65ch]">
              {guide.summary}
            </p>
            <p className="text-sm text-ink-subtle mt-2 leading-relaxed max-w-[65ch]">
              {guide.originNote}
            </p>
          </section>

          <section className="pt-8 border-t border-line">
            <h3 className="font-display text-xl font-semibold text-ink">How to Win</h3>
            <p className="text-sm sm:text-base text-ink-muted mt-2 leading-relaxed max-w-[65ch]">
              {guide.objective}
            </p>

            <ol className="mt-6 space-y-4">
              {guide.rules.map((rule, i) => (
                <li key={rule.title} className="grid grid-cols-[2rem_1fr] gap-3 items-baseline pb-4 border-b border-line/70 last:border-b-0 last:pb-0">
                  <span className="font-mono text-xs font-medium text-ink-subtle tabular-nums">
                    0{i + 1}.
                  </span>
                  <div>
                    <h4 className="font-display text-base font-semibold text-ink">{rule.title}</h4>
                    <p className="text-sm text-ink-muted mt-1 leading-relaxed">{rule.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="pt-8 border-t border-line grid grid-cols-1 sm:grid-cols-2 gap-8">
            <div>
              <h3 className="font-display text-lg font-semibold text-ink">Key Strategies</h3>
              <ul className="mt-4 space-y-3 text-sm text-ink-muted leading-relaxed">
                {guide.strategies.map((tip, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <span className="font-mono text-xs text-emerald-brand mt-0.5 shrink-0 tabular-nums">
                      0{idx + 1}
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-ink">Mistakes to Avoid</h3>
              <ul className="mt-4 space-y-3 text-sm text-ink-muted leading-relaxed">
                {guide.commonMistakes.map((mistake, idx) => (
                  <li key={idx} className="flex gap-2.5">
                    <span className="font-mono text-xs text-accent mt-0.5 shrink-0 tabular-nums">
                      —
                    </span>
                    <span>{mistake}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        {/* Sticky action & controls rail */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="bg-surface border border-line rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-ink">Ready to play?</h3>
                <p className="text-sm text-ink-muted mt-1">
                  {guide.players} · {guide.duration} · {guide.pacing}
                </p>
              </div>
              <BookOpen className="w-5 h-5 text-ink-subtle shrink-0" />
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onQuickMatch(guide.id)}
                className="w-full py-2.5 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Play Online Match</span>
              </button>
              <button
                type="button"
                onClick={() => onPlaySolo(guide.id)}
                className="w-full py-2.5 px-4 rounded-lg bg-ink hover:bg-ink/90 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Play vs Computer</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleLearned(guide.id)}
                className={`w-full py-2.5 px-4 rounded-lg border text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                  isLearned
                    ? 'border-emerald-brand/40 bg-emerald-brand/8 text-emerald-brand'
                    : 'border-line bg-surface hover:bg-surface-muted text-ink'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>{isLearned ? 'Guide Completed' : 'Mark Guide as Learned'}</span>
              </button>
            </div>
          </div>

          <div className="bg-surface border border-line rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-line">
              <h3 className="font-display text-base font-semibold text-ink">Controls Overview</h3>
              <button
                type="button"
                onClick={() => onPracticeControls(guide.id, guide.recommendedDrill)}
                className="text-xs font-medium text-accent hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Keyboard className="w-3.5 h-3.5" />
                <span>Practice Drill</span>
              </button>
            </div>
            <div className="divide-y divide-line/70 mt-1">
              {guide.controls.map((ctrl) => (
                <div key={ctrl.action} className="py-3.5 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm font-medium text-ink">{ctrl.action}</span>
                    <span className="font-mono text-xs text-ink-muted text-right shrink-0">
                      {ctrl.keyboard}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 text-xs text-ink-subtle">
                    <span>{ctrl.tip}</span>
                    <span className="shrink-0">{ctrl.mouseTouch}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
