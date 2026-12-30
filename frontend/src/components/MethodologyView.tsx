import { CheckCircle2, Database, KeyRound, ShieldCheck } from 'lucide-react';
import type { FormulaFactorMeta, LeaderboardPayload } from '../types';

interface MethodologyViewProps {
  payload: LeaderboardPayload;
}

const DEFAULT_FACTORS: FormulaFactorMeta[] = [
  {
    key: 'commits',
    label: 'Commits',
    weight: 0.3,
    percentage: 30,
    description: 'Total recorded commit activity normalized against the top contributor in the cohort.',
  },
  {
    key: 'consistency',
    label: 'Contribution consistency',
    weight: 0.25,
    percentage: 25,
    description: 'Measures steady weekly cadence, active-week coverage, and longest sustained streak.',
  },
  {
    key: 'activeDays',
    label: 'Active days',
    weight: 0.15,
    percentage: 15,
    description: 'Distinct calendar days with at least one recorded GitHub contribution.',
  },
  {
    key: 'repositoryContributions',
    label: 'Repository contributions',
    weight: 0.15,
    percentage: 15,
    description: 'Breadth of repositories actively contributed to or maintained during the window.',
  },
  {
    key: 'pullRequests',
    label: 'Pull requests',
    weight: 0.1,
    percentage: 10,
    description: 'Pull requests authored or collaborated on across GitHub repositories.',
  },
  {
    key: 'issues',
    label: 'Issues',
    weight: 0.05,
    percentage: 5,
    description: 'Issues opened or engaged with to report bugs, coordinate work, and review tasks.',
  },
];

export function MethodologyView({ payload }: MethodologyViewProps) {
  const factors = payload.formula?.length ? payload.formula : DEFAULT_FACTORS;

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-merit-text">
          Scoring methodology
        </h2>
        <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-merit-subtle">
          Every MERITX rank is computed deterministically on a 0–100 scale from six weighted GitHub
          engineering signals. Click any developer anywhere on the platform to inspect their exact math.
        </p>
      </div>

      {/* Formula bar visualization */}
      <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
        <div className="mb-3 flex items-center justify-between text-[12.5px]">
          <span className="font-medium text-merit-text">Weight distribution</span>
          <span className="font-mono text-[12px] text-merit-subtle">Total = 100%</span>
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-merit-elevated">
          {factors.map((f, idx) => {
            const shades = ['#3E4880', '#5965A8', '#7380BE', '#64748B', '#8592A6', '#A7B1C2'];
            return (
              <div
                key={f.key}
                style={{ width: `${f.percentage}%`, backgroundColor: shades[idx % shades.length] }}
                title={`${f.label}: ${f.percentage}%`}
              />
            );
          })}
        </div>

        <div className="mt-5 divide-y divide-merit-border rounded-lg border border-merit-border">
          {factors.map((f) => (
            <div
              key={f.key}
              className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-0.5">
                <p className="text-[13.5px] font-medium text-merit-text">{f.label}</p>
                <p className="text-[12.5px] text-merit-subtle">{f.description}</p>
              </div>
              <span className="inline-flex h-6 w-14 shrink-0 items-center justify-center rounded-md border border-merit-border bg-merit-bg font-mono text-[12px] font-semibold text-merit-text tabular-nums">
                {f.percentage}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Normalization & API mode */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
          <ShieldCheck className="h-4 w-4 text-merit-accent" />
          <h3 className="mt-3 text-[13.5px] font-semibold text-merit-text">Cohort normalization</h3>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-merit-subtle">
            Commits, active days, repositories, pull requests, and issues are scaled relative to the
            highest active developer in the cohort (value ÷ max × 100). Consistency is scored intrinsically
            on a 0–100 cadence index.
          </p>
        </div>

        <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
          <Database className="h-4 w-4 text-merit-slate" />
          <h3 className="mt-3 text-[13.5px] font-semibold text-merit-text">Current data source</h3>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-merit-subtle">
            Active mode: <span className="font-medium text-merit-text">{payload.dataModeLabel}</span>.
            Snapshots are cached atomically on the backend for fast page loads and historical rank tracking.
          </p>
          {payload.rateLimit && (
            <p className="mt-2 font-mono text-[11.5px] text-merit-muted tabular-nums">
              API quota remaining: {payload.rateLimit.remaining}/{payload.rateLimit.limit}
            </p>
          )}
        </div>

        <div className="rounded-lg border border-merit-border bg-merit-surface p-5 shadow-soft">
          <KeyRound className="h-4 w-4 text-merit-slate" />
          <h3 className="mt-3 text-[13.5px] font-semibold text-merit-text">Accurate commit attribution</h3>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-merit-subtle">
            GitHub&apos;s public <code className="rounded bg-merit-elevated px-1 py-0.5 font-mono text-[11px]">/events/public</code>{' '}
            endpoint omits commit counts on <code className="rounded bg-merit-elevated px-1 py-0.5 font-mono text-[11px]">PushEvent</code>{' '}
            payloads. MERITX therefore reads each developer&apos;s exact GitHub profile contribution calendar
            over the same {payload.windowDays}-day UTC window (or GraphQL when{' '}
            <code className="rounded bg-merit-elevated px-1 py-0.5 font-mono text-[11px] text-merit-text">
              GITHUB_TOKEN
            </code>{' '}
            is configured).
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-merit-border bg-merit-bg px-4 py-3 text-[12.5px] text-merit-muted">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-merit-accent" />
        <p>
          Tie-breakers are strictly deterministic: higher commit count → higher contribution consistency →
          more active days → more repository contributions → alphabetical username.
        </p>
      </div>
    </section>
  );
}
