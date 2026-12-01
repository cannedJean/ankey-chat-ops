import type { ReactNode } from 'react';
import type { MetricProvenance } from '../../../engine/types';

/** Sample size, dataset and measurement conditions — every metric panel must disclose these. */
export function ProvenanceBlock({ meta, sampleNote }: { meta: MetricProvenance; sampleNote: string }) {
  return (
    <dl className="grid gap-x-4 gap-y-1.5 rounded-xl bg-paper px-3.5 py-3 text-xs sm:grid-cols-[auto_minmax(0,1fr)]">
      <dt className="font-semibold text-ink-soft">표본 수</dt>
      <dd className="min-w-0">
        <span className="font-mono font-semibold">N = {meta.sampleSize}</span>{' '}
        <span className="text-ink-soft">({sampleNote})</span>
      </dd>
      <dt className="font-semibold text-ink-soft">데이터셋</dt>
      <dd className="min-w-0 font-mono text-[11px] [overflow-wrap:anywhere]">{meta.datasetLabel}</dd>
      <dt className="font-semibold text-ink-soft">측정 조건</dt>
      <dd className="min-w-0 text-[11px] leading-relaxed [overflow-wrap:anywhere]">{meta.conditions}</dd>
    </dl>
  );
}

export function PanelHeading({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-4">
      <p className="text-[11px] font-semibold tracking-widest text-accent uppercase">{kicker}</p>
      <h3 className="mt-1 text-lg leading-snug font-bold sm:text-xl">{title}</h3>
      {children ? <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{children}</p> : null}
    </header>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h4 className="mt-6 mb-2 text-sm font-bold">{children}</h4>;
}

/** Horizontal scroll container so wide tables never cause page-level overflow on mobile. */
export function TableScroll({ children, maxHeight }: { children: ReactNode; maxHeight?: boolean }) {
  return (
    <div
      className={`w-full max-w-full overflow-x-auto rounded-xl border border-ink/10 ${
        maxHeight ? 'max-h-96 overflow-y-auto' : ''
      }`}
    >
      {children}
    </div>
  );
}

export const tableClass = 'w-full min-w-[560px] border-collapse text-left text-xs';
export const thClass =
  'sticky top-0 z-[1] bg-ink px-3 py-2 text-[11px] font-semibold whitespace-nowrap text-white';
export const tdClass = 'border-t border-ink/10 px-3 py-2 align-top';

/** Decorative comparison bar (values are always printed as text next to it). */
export function RatioBar({ rate, tone }: { rate: number; tone: 'muted' | 'accent' | 'mint' | 'rose' }) {
  const width = `${Math.max(0, Math.min(1, Number.isFinite(rate) ? rate : 0)) * 100}%`;
  const color = {
    muted: 'bg-ink/25',
    accent: 'bg-accent',
    mint: 'bg-mint',
    rose: 'bg-rose',
  }[tone];
  return (
    <span aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-full bg-ink/5">
      <span className={`block h-full rounded-full ${color}`} style={{ width }} />
    </span>
  );
}
