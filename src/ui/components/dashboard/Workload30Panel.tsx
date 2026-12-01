import type { WorkloadDeflectionReport, WorkloadModeSummary } from '../../../engine/types';
import { intentLabel, pct, pctPoints, signedCount } from '../../format';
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

function ModeRow({ label, mode, volume }: { label: string; mode: WorkloadModeSummary; volume: number }) {
  return (
    <tr>
      <th scope="row" className={`${tdClass} font-semibold whitespace-nowrap`}>
        {label}
      </th>
      <td className={`${tdClass} font-mono`}>
        {mode.autoResolvedCount}건 ({pct(mode.autoResolvedRate)})
      </td>
      <td className={`${tdClass} font-mono`}>{mode.buttonResolvedCount}건</td>
      <td className={`${tdClass} font-mono`}>{mode.textAutoResolvedCount}건</td>
      <td className={`${tdClass} font-mono`}>
        {mode.accurateAutoResolvedCount}/{volume} ({pct(mode.accurateAutoResolvedRate)})
      </td>
      <td className={`${tdClass} font-mono`}>{mode.falsePositiveCount}건</td>
      <td className={`${tdClass} font-mono`}>
        {mode.operatorEscalatedCount}건 ({pct(mode.operatorEscalationRate)})
      </td>
    </tr>
  );
}

function SplitBar({ title, mode }: { title: string; mode: WorkloadModeSummary }) {
  const auto = `${mode.autoResolvedRate * 100}%`;
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold">{title}</p>
      <div aria-hidden="true" className="flex h-3 w-full overflow-hidden rounded-full bg-rose/70">
        <span className="block h-full bg-mint" style={{ width: auto }} />
      </div>
    </div>
  );
}

export function Workload30Panel({ report }: { report: WorkloadDeflectionReport }) {
  const { baseline, tuned, dailyVolume } = report;

  return (
    <>
      <PanelHeading kicker="운영 부담 절감" title={`일평균 ${dailyVolume}건 기준 단순 문의 절감 효과`}>
        하루 {dailyVolume}건의 문의를 3대 핵심 의도 {pct(report.coreIntentShareRate)}, 롱테일·범위 외 나머지 비중의 가중치
        프로필로 구성해 개선 전·후 엔진에 같은 순서로 입력했습니다.
      </PanelHeading>
      <ProvenanceBlock meta={report} sampleNote={`일평균 ${dailyVolume}건 가중치 시뮬레이션 기준`} />

      <SectionTitle>봇 자동 응대 vs 운영진 전달 (하루 {dailyVolume}건 기준)</SectionTitle>
      <TableScroll>
        <table className={`${tableClass} min-w-[720px]`}>
          <thead>
            <tr>
              <th className={thClass}>지식 모드</th>
              <th className={thClass}>봇 자동 응대 합계</th>
              <th className={thClass}>버튼 자동 응대</th>
              <th className={thClass}>자유입력 자동 응대</th>
              <th className={thClass}>정확 자동 응대</th>
              <th className={thClass}>오탐 응답</th>
              <th className={thClass}>운영진 전달</th>
            </tr>
          </thead>
          <tbody>
            <ModeRow label="Baseline (개선 전)" mode={baseline} volume={dailyVolume} />
            <ModeRow label="Tuned (개선 후)" mode={tuned} volume={dailyVolume} />
            <tr className="bg-accent-soft/50">
              <th scope="row" className={`${tdClass} font-semibold`}>
                차이
              </th>
              <td className={`${tdClass} font-mono`}>
                {signedCount(report.deflectionGainCount)} ({pctPoints(report.deflectionGainPctPoints)})
              </td>
              <td className={`${tdClass} font-mono`}>
                {signedCount(tuned.buttonResolvedCount - baseline.buttonResolvedCount)}
              </td>
              <td className={`${tdClass} font-mono`}>
                {signedCount(tuned.textAutoResolvedCount - baseline.textAutoResolvedCount)}
              </td>
              <td className={`${tdClass} font-mono`}>
                {signedCount(report.accurateResolutionGainCount)} ({pctPoints(report.accurateResolutionGainPctPoints)})
              </td>
              <td className={`${tdClass} font-mono`}>{signedCount(-report.falsePositiveReductionCount)}</td>
              <td className={`${tdClass} font-mono`}>
                {signedCount(tuned.operatorEscalatedCount - baseline.operatorEscalatedCount)}
              </td>
            </tr>
          </tbody>
        </table>
      </TableScroll>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <SplitBar title="개선 전 처리 분포" mode={baseline} />
        <SplitBar title="개선 후 처리 분포" mode={tuned} />
      </div>
      <p className="mt-2 text-[11px] text-ink-soft">
        초록 = 봇 응대, 주황 = 운영진 전달. 범위 외 문의는 개선 후에도 운영진에게 넘기는 것이 정상 동작입니다.
      </p>

      <SectionTitle>의도별 일평균 분포와 정확 응대 건수</SectionTitle>
      <TableScroll>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>의도</th>
              <th className={thClass}>일평균 건수 (비중)</th>
              <th className={thClass}>개선 전 정확 응대</th>
              <th className={thClass}>개선 후 정확 응대</th>
              <th className={`${thClass} w-1/4`}>비중</th>
            </tr>
          </thead>
          <tbody>
            {report.breakdownByIntent.map((b) => (
              <tr key={b.intent}>
                <th scope="row" className={`${tdClass} font-semibold`}>
                  {intentLabel(b.intent)}
                </th>
                <td className={`${tdClass} font-mono`}>
                  {b.count}건 ({pct(b.shareRate)})
                </td>
                <td className={`${tdClass} font-mono`}>{b.baselineAutoCount}건</td>
                <td className={`${tdClass} font-mono`}>{b.tunedAutoCount}건</td>
                <td className={tdClass}>
                  <RatioBar rate={b.shareRate} tone={b.intent === 'fallback' ? 'rose' : 'accent'} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}
