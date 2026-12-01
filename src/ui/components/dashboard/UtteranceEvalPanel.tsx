import type { IntentId, UtteranceEvalReport } from '../../../engine/types';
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

const INTENT_ORDER: IntentId[] = ['schedule', 'fee', 'eligibility', 'interview_tips', 'apply_link', 'fallback'];

export function UtteranceEvalPanel({ report }: { report: UtteranceEvalReport }) {
  const { baseline, tuned } = report;

  return (
    <>
      <PanelHeading kicker="NLU 튜닝 효과" title="40+ 유사 발화 학습 전/후 의도 인식률">
        학습 발화(intents.ts)와 겹치지 않는 검증 코퍼스를 두 분류기에 그대로 통과시켜 비교합니다.
      </PanelHeading>
      <ProvenanceBlock meta={report} sampleNote={`학습 발화와 분리된 검증 코퍼스 ${report.sampleSize}문장`} />

      <SectionTitle>전체 인식률</SectionTitle>
      <TableScroll>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>분류기</th>
              <th className={thClass}>정분류</th>
              <th className={thClass}>인식률</th>
              <th className={`${thClass} w-1/3`}>비교</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className={`${tdClass} font-semibold`}>
                Baseline · 초기 키워드 매칭
              </th>
              <td className={`${tdClass} font-mono`}>
                {baseline.correctCount} / {baseline.totalCount}
              </td>
              <td className={`${tdClass} font-mono font-semibold`}>{pct(baseline.accuracyRate)}</td>
              <td className={tdClass}>
                <RatioBar rate={baseline.accuracyRate} tone="muted" />
              </td>
            </tr>
            <tr>
              <th scope="row" className={`${tdClass} font-semibold`}>
                Tuned · 40+ 발화·엔티티 확장
              </th>
              <td className={`${tdClass} font-mono`}>
                {tuned.correctCount} / {tuned.totalCount}
              </td>
              <td className={`${tdClass} font-mono font-semibold text-mint`}>{pct(tuned.accuracyRate)}</td>
              <td className={tdClass}>
                <RatioBar rate={tuned.accuracyRate} tone="mint" />
              </td>
            </tr>
            <tr className="bg-accent-soft/50">
              <th scope="row" className={`${tdClass} font-semibold`}>
                개선 폭
              </th>
              <td className={`${tdClass} font-mono`}>{signedCount(tuned.correctCount - baseline.correctCount)}</td>
              <td className={`${tdClass} font-mono font-semibold`}>{pctPoints(report.accuracyLiftPctPoints)}</td>
              <td className={`${tdClass} text-ink-soft`}>회귀 케이스 {report.regressedCases.length}건</td>
            </tr>
          </tbody>
        </table>
      </TableScroll>

      <SectionTitle>의도별 정확도 (일정 · 활동비 · 지원자격 + 후속 의도)</SectionTitle>
      <TableScroll>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>의도</th>
              <th className={thClass}>표본</th>
              <th className={thClass}>Baseline 재현율</th>
              <th className={thClass}>Tuned 재현율</th>
              <th className={thClass}>Tuned 정밀도</th>
              <th className={thClass}>Tuned F1</th>
            </tr>
          </thead>
          <tbody>
            {INTENT_ORDER.map((intent) => {
              const b = baseline.byIntent[intent];
              const t = tuned.byIntent[intent];
              return (
                <tr key={intent}>
                  <th scope="row" className={`${tdClass} font-semibold`}>
                    {intentLabel(intent)}
                  </th>
                  <td className={`${tdClass} font-mono`}>{t.total}</td>
                  <td className={`${tdClass} font-mono`}>
                    {b.correct}/{b.total} ({pct(b.recall)})
                  </td>
                  <td className={`${tdClass} font-mono`}>
                    {t.correct}/{t.total} ({pct(t.recall)})
                  </td>
                  <td className={`${tdClass} font-mono`}>{pct(t.precision)}</td>
                  <td className={`${tdClass} font-mono`}>{t.f1.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>

      <SectionTitle>개선 사례 — 초기 실패 → 튜닝 후 성공 ({report.improvedCases.length}건)</SectionTitle>
      <TableScroll maxHeight>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>발화</th>
              <th className={thClass}>기대</th>
              <th className={thClass}>개선 전 → 개선 후</th>
              <th className={thClass}>매칭 규칙</th>
            </tr>
          </thead>
          <tbody>
            {report.improvedCases.map((row) => (
              <tr key={row.id}>
                <td className={`${tdClass} [overflow-wrap:anywhere]`}>{row.query}</td>
                <td className={tdClass}>{intentLabel(row.expectedIntent)}</td>
                <td className={`${tdClass} whitespace-nowrap`}>
                  {intentLabel(row.baselineIntent)} → <strong>{intentLabel(row.tunedIntent)}</strong>
                </td>
                <td className={`${tdClass} font-mono text-[10px] text-ink-soft [overflow-wrap:anywhere]`}>
                  {row.matchedRule}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>

      <SectionTitle>잔여 한계 ({report.remainingFailures.length}건) — 운영진 보완 후보</SectionTitle>
      {report.remainingFailures.length === 0 ? (
        <p className="text-xs text-ink-soft">잔여 실패 케이스가 없습니다.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {report.remainingFailures.map((f) => (
            <li key={f.id} className="rounded-xl border border-rose/20 bg-rose-soft/40 px-3 py-2 text-xs">
              <p className="font-semibold [overflow-wrap:anywhere]">“{f.query}”</p>
              <p className="mt-0.5 text-ink-soft">
                기대 {intentLabel(f.expectedIntent)} · 예측 {intentLabel(f.predictedIntent)} (신뢰도{' '}
                {f.confidence.toFixed(2)})
              </p>
              <p className="mt-0.5">보완안: {f.suggestedFix}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
