import { memo } from 'react';
import { ArrowUpRight, Github, Zap } from 'lucide-react';
import type { DashboardSummary, DeveloperRecord } from '../types';
import { formatNumber } from '../utils';

interface HeroSectionProps {
  summary: DashboardSummary;
  developers: DeveloperRecord[];
  onExploreLeaderboard: () => void;
  onViewInsights: () => void;
  onSelectDeveloper: (username: string) => void;
}

export const HeroSection = memo(function HeroSection({
  summary,
  developers,
  onExploreLeaderboard,
  onViewInsights,
  onSelectDeveloper,
}: HeroSectionProps) {
  const lead = developers[0];
  const others = developers.slice(1, 6);

  return (
    <section
      className="relative overflow-hidden rounded-xl border border-merit-border bg-merit-surface px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14"
      aria-label="Hero showcase"
    >
      {/* Subtle radial atmosphere */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(255,46,126,0.22) 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 left-1/3 h-64 w-64 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(255,46,126,0.12) 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="hero-dot-grid pointer-events-none absolute right-6 top-6 hidden h-44 w-44 opacity-55 lg:block"
        aria-hidden="true"
      />

      <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-6">
        {/* Left: Oversized bold editorial typography */}
        <div className="animate-fade-in">
          <div className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-merit-yellow">
            <Zap className="h-3.5 w-3.5 fill-current" />
            <span>Celebrating Registered Developers</span>
          </div>

          <h1 className="font-display text-[clamp(3.6rem,8.4vw,6.4rem)] font-black uppercase leading-[0.88] tracking-[-0.015em] text-merit-text">
            THE FUTURE OF
            <span className="mt-1 block text-merit-accent">CODE IS HERE.</span>
          </h1>

          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-merit-muted sm:text-[16px]">
            Discover. Compare. Celebrate. The developers behind the code.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={onExploreLeaderboard}
              className="inline-flex h-12 items-center gap-2 rounded-md bg-merit-accent px-6 text-[13px] font-bold uppercase tracking-[0.06em] text-white shadow-pink transition-all hover:bg-merit-accent-hover active:scale-[0.99]"
            >
              Explore Leaderboard
              <ArrowUpRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onViewInsights}
              className="inline-flex items-center border-b-2 border-merit-yellow pb-1 text-[13px] font-bold uppercase tracking-[0.06em] text-merit-yellow transition-opacity hover:opacity-80"
            >
              View Insights
            </button>
          </div>

          {/* Real compact cohort metrics beneath CTAs */}
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-merit-border/80 pt-5 text-[12.5px] text-merit-subtle tabular-nums">
            <span>
              <strong className="font-semibold text-merit-text">{summary.registeredCount}</strong>{' '}
              registered devs
            </span>
            <span>
              <strong className="font-semibold text-merit-accent">{formatNumber(summary.totalCommits)}</strong>{' '}
              commits ({summary.windowDays === 365 ? '12m' : `${summary.windowDays}d`})
            </span>
            <span>
              <strong className="font-semibold text-merit-yellow">{formatNumber(summary.totalPublicRepos)}</strong>{' '}
              public repos
            </span>
            <span>
              <strong className="font-semibold text-merit-text">{formatNumber(summary.totalStars)}</strong>{' '}
              stars
            </span>
          </div>
        </div>

        {/* Right: Editorial visual showcase with REAL GitHub avatars */}
        <div className="relative mx-auto flex w-full max-w-[440px] items-center justify-center py-6 lg:py-2">
          {/* Signature hot-pink editorial disc */}
          <div
            className="relative flex h-[250px] w-[250px] items-center justify-center rounded-full bg-merit-accent shadow-pink sm:h-[290px] sm:w-[290px]"
            aria-hidden="false"
          >
            {lead && (
              <button
                type="button"
                onClick={() => onSelectDeveloper(lead.username)}
                className="group relative h-[218px] w-[218px] overflow-hidden rounded-full border-4 border-merit-bg bg-merit-elevated transition-transform duration-300 hover:scale-[1.03] sm:h-[252px] sm:w-[252px]"
                title={`View ${lead.displayName}'s profile`}
              >
                <img
                  src={lead.profile.avatarUrl}
                  alt={`${lead.displayName} (@${lead.username})`}
                  className="h-full w-full object-cover"
                />
              </button>
            )}
          </div>

          {/* Floating TOP DEVELOPER badge (real #1 data) */}
          {lead && (
            <button
              type="button"
              onClick={() => onSelectDeveloper(lead.username)}
              className="animate-float-slow absolute right-0 top-1 z-20 rounded-lg border border-merit-border-strong bg-merit-bg px-4 py-3 text-left shadow-panel transition-colors hover:border-merit-accent sm:-right-4"
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-merit-subtle">
                Top Developer
              </p>
              <p className="mt-1 text-[15px] font-bold text-merit-text">{lead.displayName}</p>
              <p className="font-mono text-[12px] font-semibold text-merit-accent tabular-nums">
                {formatNumber(lead.metrics.commits)} commits
              </p>
              <p className="mt-0.5 text-[10.5px] font-medium text-merit-yellow tabular-nums">
                Score {lead.score.toFixed(1)} · #{lead.scoreRank ?? lead.rank}
              </p>
            </button>
          )}

          {/* Orbiting cluster of the other 5 real developer GitHub avatars */}
          {others.length > 0 && (
            <div className="animate-float-delay absolute -bottom-2 left-2 z-20 flex items-center rounded-full border border-merit-border-strong bg-merit-bg px-3 py-2 shadow-panel sm:bottom-1 sm:-left-2">
              <div className="flex -space-x-2.5">
                {others.map((dev) => (
                  <button
                    key={dev.username}
                    type="button"
                    onClick={() => onSelectDeveloper(dev.username)}
                    title={`${dev.displayName} (@${dev.username})`}
                    className="relative h-9 w-9 overflow-hidden rounded-full border-2 border-merit-bg transition-transform hover:z-10 hover:scale-110"
                  >
                    <img
                      src={dev.profile.avatarUrl}
                      alt={dev.displayName}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
              <span className="ml-2.5 pr-1 text-[11px] font-semibold text-merit-muted tabular-nums">
                +{others.length} devs
              </span>
            </div>
          )}

          {/* Floating GitHub emblem badge */}
          <div
            className="absolute bottom-2 right-2 flex h-12 w-12 items-center justify-center rounded-full border border-merit-border-strong bg-merit-bg text-merit-text shadow-panel sm:bottom-4 sm:right-2"
            aria-hidden="true"
          >
            <Github className="h-6 w-6" />
          </div>

          {/* Decorative accent spark */}
          <span
            className="pointer-events-none absolute left-4 top-8 h-3 w-3 rotate-45 rounded-[2px] bg-merit-yellow"
            aria-hidden="true"
          />
          <span
            className="pointer-events-none absolute left-10 top-20 h-2.5 w-2.5 rounded-full border-2 border-merit-accent"
            aria-hidden="true"
          />
        </div>
      </div>
    </section>
  );
});
