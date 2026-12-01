import type { ABExperimentReport, ABVariantMetrics, FunnelStage } from '../../../engine/types';
import { FUNNEL_STAGE_LABELS, pct, pctPoints } from '../../format';
import {
  PanelHeading,
  ProvenanceBlock,
  RatioBar,
  SectionTitle,
  TableScroll,
  tableClass,
  tdClass,
  thClass,
} from './shared';

const PROPENSITY_LABELS = {
  needs_hook: '유도 필요형',
  self_motivated: '자발형',
  single_turn_only: '단발형',
} as const;

function ArmRow({ arm, tone }: { arm: ABVariantMetrics; tone: 'muted' | 'accent' }) {
  return (
    <tr>
      <th scope="row" className={`${tdClass} font-semibold`}>
        {arm.label}
      </th>
      <td className={`${tdClass} font-mono`}>
        {arm.continuationCount}/{arm.sessionsCount} ({pct(arm.continuationRate)})
        <span className="mt-1 block w-28">
          <RatioBar rate={arm.continuationRate} tone={tone} />
        </span>
      </td>
      <td className={`${tdClass} font-mono`}>
        {arm.ctaConversionCount}/{arm.sessionsCount} ({pct(arm.ctaConversionRate)})
      </td>
      <td className={`${tdClass} font-mono`}>
        {arm.applyLinkConvertedCount}/{arm.sessionsCount} ({pct(arm.completionRate)})
      </td>
      <td className={`${tdClass} font-mono`}>{arm.avgTurns.toFixed(2)}턴</td>
    </tr>
  );
}

function outcomeText(turns: number, continued: boolean, cta: boolean, stage: FunnelStage): string {
  const status = cta ? '전환' : continued ? '지속' : '이탈';
  return `${turns}턴 · ${status} · ${FUNNEL_STAGE_LABELS[stage]}`;
}

export function AbExperimentPanel({ report }: { report: ABExperimentReport }) {
  const { variantA, variantB } = report;

  return (
    <>
      <PanelHeading kicker="안내 문구 실험" title="A/B 안내 문구 비교 — 단답형 vs 꼬리물기 유도">
        같은 지원자 시나리오를 두 실험군에 동일하게 흘려 보내 대화 지속과 다음 행동 전환을 비교합니다.
      </PanelHeading>
      <ProvenanceBlock meta={report} sampleNote={`결정론적 지원자 페르소나 시나리오 ${report.sampleSize}명 × 2개 실험군`} />

      <SectionTitle>실험군별 핵심 지표</SectionTitle>
      <TableScroll>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>실험군</th>
              <th className={thClass}>대화 지속률 (2턴+)</th>
              <th className={thClass}>다음 행동 전환율</th>
              <th className={thClass}>지원서 도달률</th>
              <th className={thClass}>평균 턴</th>
            </tr>
          </thead>
          <tbody>
            <ArmRow arm={variantA} tone="muted" />
            <ArmRow arm={variantB} tone="accent" />
            <tr className="bg-accent-soft/50">
              <th scope="row" className={`${tdClass} font-semibold`}>
                개선 효과 (B − A)
              </th>
              <td className={`${tdClass} font-mono font-semibold`}>{pctPoints(report.continuationLiftPctPoints)}</td>
              <td className={`${tdClass} font-mono font-semibold`}>{pctPoints(report.ctaConversionLiftPctPoints)}</td>
              <td className={`${tdClass} font-mono`}>
                {pctPoints(Math.round((variantB.completionRate - variantA.completionRate) * 1000) / 10)}
              </td>
              <td className={`${tdClass} font-mono`}>
                {report.avgTurnsDelta >= 0 ? '+' : '−'}
                {Math.abs(report.avgTurnsDelta).toFixed(2)}턴
              </td>
            </tr>
          </tbody>
        </table>
      </TableScroll>
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        A안은 후속 칩을 노출하지 않으므로, A안의 전환은 스스로 다음 질문을 입력한 자발형 지원자에게서만 발생합니다.
      </p>

      <SectionTitle>페르소나별 여정 결과 ({report.personaOutcomes.length}명)</SectionTitle>
      <TableScroll maxHeight>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>페르소나</th>
              <th className={thClass}>성향</th>
              <th className={thClass}>A안 결과</th>
              <th className={thClass}>B안 결과</th>
            </tr>
          </thead>
          <tbody>
            {report.personaOutcomes.map((p) => (
              <tr key={p.id}>
                <td className={`${tdClass} [overflow-wrap:anywhere]`}>{p.personaLabel}</td>
                <td className={`${tdClass} whitespace-nowrap`}>{PROPENSITY_LABELS[p.followUpPropensity]}</td>
                <td className={`${tdClass} whitespace-nowrap text-ink-soft`}>
                  {outcomeText(p.variantATurns, p.variantAContinued, p.variantACtaCompleted, p.variantAFinalStage)}
                </td>
                <td className={`${tdClass} whitespace-nowrap`}>
                  {outcomeText(p.variantBTurns, p.variantBContinued, p.variantBCtaCompleted, p.variantBFinalStage)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}
