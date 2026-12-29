import {ArrowRight, Check} from 'lucide-react';
import {GAME_CATALOG} from '../lib/gameCatalog';
import {GameImage} from './GameImage';
import type {GameId} from '../shared/gameLogic';
import type {PlayerProgress} from '../lib/storage';

interface HomeViewProps {
  progress: PlayerProgress;
  onlineCount: number;
  onPlayGame: (id: GameId) => void;
  onLearnGame: (id: GameId) => void;
  onOpenControls: () => void;
  onOpenMultiplayer: () => void;
}

export function HomeView({
  progress,
  onlineCount,
  onPlayGame,
  onLearnGame,
  onOpenControls,
  onOpenMultiplayer,
}: HomeViewProps) {
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10 sm:py-14 space-y-20">
      {/* Hero Split */}
      <section className="space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-2">
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-ink leading-[1.08]">
              Learn the rules, master the controls, play live.
            </h1>
            <p className="text-base sm:text-lg text-ink-muted mt-5 leading-relaxed max-w-[46ch]">
              An online tabletop and arcade club where anyone can study classic strategy games, practice keyboard and pointer drills, and jump into real-time matches with friends.
            </p>
            <div className="flex flex-wrap items-center gap-5 mt-8">
              <button
                type="button"
                onClick={onOpenMultiplayer}
                className="px-5 py-3 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Play with Others
              </button>
              <button
                type="button"
                onClick={onOpenControls}
                className="text-sm font-medium text-ink hover:text-accent transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Control Lab</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl overflow-hidden bg-black aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[380px] flex items-center justify-center shadow-sm">
              <GameImage
                src="/assets/aistudio/Vortex_Esports_Emblem_89044306.png"
                alt="Vortex E Sports official emblem logo"
                title="Vortex E Sports"
                fallbackBg="from-zinc-900 to-black"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column unboxed progress strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-line tabular-nums">
          <div>
            <p className="text-xs text-ink-subtle">Guides Learned</p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-ink mt-1">
              {progress.learnedGames.length} / {GAME_CATALOG.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle">Control Drills Done</p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-ink mt-1">
              {progress.completedDrills.length} / 3
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle">Matches Won</p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-ink mt-1">
              {progress.matchesWon}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle">Players Online Now</p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-ink mt-1">
              {onlineCount}
            </p>
          </div>
        </div>
      </section>

      {/* Playable Game Library */}
      <section className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">
              Twenty-seven games ready to play
            </h2>
            <p className="text-sm sm:text-base text-ink-muted mt-2">
              Play solo against three bot levels, share a keyboard locally, or host a live online room.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
          {GAME_CATALOG.map((game) => {
            const learned = progress.learnedGames.includes(game.id);
            return (
              <article key={game.id} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => onPlayGame(game.id)}
                  className="rounded-xl overflow-hidden bg-surface-muted aspect-[4/3] block w-full text-left cursor-pointer"
                >
                  <GameImage
                    src={game.image}
                    alt={game.imageAlt}
                    title={game.title}
                    fallbackBg={game.fallbackBg}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </button>

                <div className="flex items-center gap-2 text-xs text-ink-subtle mt-4">
                  <span>{game.genre}</span>
                  <span aria-hidden="true">·</span>
                  <span>{game.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span>{game.duration}</span>
                  {learned && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-brand font-medium">
                        <Check className="w-3 h-3" />
                        Learned
                      </span>
                    </>
                  )}
                </div>

                <h3 className="font-display text-xl font-semibold text-ink mt-1.5">
                  {game.title}
                </h3>
                <p className="text-sm text-ink-muted mt-1.5 leading-relaxed flex-1">
                  {game.summary}
                </p>

                <div className="flex items-center gap-4 mt-4 pt-4 border-t border-line">
                  <button
                    type="button"
                    onClick={() => onPlayGame(game.id)}
                    className="px-4 py-2 rounded-lg bg-ink hover:bg-ink/90 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Play Now
                  </button>
                  <button
                    type="button"
                    onClick={() => onLearnGame(game.id)}
                    className="text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Rules &amp; Controls
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Three-Step Learning Path */}
      <section className="pt-14 border-t border-line grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <p className="font-mono text-xs text-ink-subtle tabular-nums">01.</p>
          <h3 className="font-display text-xl font-semibold text-ink mt-2">
            Learn every rule clearly
          </h3>
          <p className="text-sm text-ink-muted mt-2 leading-relaxed">
            Skip dense manuals. Every game guide walks through objectives, turn rules, opening habits, and mistakes new players make.
          </p>
          <button
            type="button"
            onClick={() => onLearnGame('connect4')}
            className="text-xs font-medium text-accent hover:underline mt-4 cursor-pointer"
          >
            Browse game guides
          </button>
        </div>
        <div>
          <p className="font-mono text-xs text-ink-subtle tabular-nums">02.</p>
          <h3 className="font-display text-xl font-semibold text-ink mt-2">
            Train controls hands-on
          </h3>
          <p className="text-sm text-ink-muted mt-2 leading-relaxed">
            Test your live keyboard layout, run reaction-time target drills, and practice WASD and Arrow key movement until inputs feel effortless.
          </p>
          <button
            type="button"
            onClick={onOpenControls}
            className="text-xs font-medium text-accent hover:underline mt-4 cursor-pointer"
          >
            Start control drills
          </button>
        </div>
        <div>
          <p className="font-mono text-xs text-ink-subtle tabular-nums">03.</p>
          <h3 className="font-display text-xl font-semibold text-ink mt-2">
            Compete with real players
          </h3>
          <p className="text-sm text-ink-muted mt-2 leading-relaxed">
            Open a table and share a 6-character code or invite link. Moves and Air Paddle physics sync live through the server alongside room chat.
          </p>
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="text-xs font-medium text-accent hover:underline mt-4 cursor-pointer"
          >
            Visit multiplayer lobby
          </button>
        </div>
      </section>
    </div>
  );
}
