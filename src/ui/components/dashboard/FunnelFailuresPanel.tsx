import { FileJson, FileSpreadsheet } from 'lucide-react';
import type {
  ChatSessionState,
  FailedUtteranceRow,
  FunnelAndFailureReport,
  FunnelStage,
  KnowledgeMode,
} from '../../../engine/types';
import { FAILURE_TYPE_LABELS, FUNNEL_STAGE_LABELS, intentLabel, pct } from '../../format';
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

type ExportFormat = 'json' | 'csv';

interface FunnelFailuresPanelProps {
  report: FunnelAndFailureReport;
  abSampleSize: number;
  session: ChatSessionState;
  knowledgeMode: KnowledgeMode;
  onExport: (format: ExportFormat) => void;
}

function triageStatus(row: FailedUtteranceRow): { label: string; className: string } {
  if (row.resolvedByTuning) return { label: '튜닝으로 해결', className: 'bg-mint-soft text-mint' };
  if (row.expectedIntent === 'fallback' && row.tunedOutcome === 'fallback') {
    return { label: '정상 운영진 전달', className: 'bg-ink/5 text-ink-soft' };
  }
  return { label: '잔여 보완 필요', className: 'bg-rose-soft text-rose' };
}

function isFunnelStage(value: string): value is FunnelStage {
  return Object.prototype.hasOwnProperty.call(FUNNEL_STAGE_LABELS, value);
}

function LiveSessionLog({
  session,
  knowledgeMode,
  onExport,
}: {
  session: ChatSessionState;
  knowledgeMode: KnowledgeMode;
  onExport: (format: ExportFormat) => void;
}) {
  const userTurns = session.turns.filter((t) => t.role === 'user').length;
  const pending = session.operatorQueue.filter((q) => q.status === 'pending').length;
  const stage = String(session.currentStage);
  const stageLabel = isFunnelStage(stage) ? FUNNEL_STAGE_LABELS[stage] : stage;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-ink/10 bg-white px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 text-xs">
        <p className="font-semibold">현재 실시간 세션 로그</p>
        <p className="mt-0.5 text-ink-soft">
          사용자 {userTurns}턴 · 운영진 전달 {session.operatorQueue.length}건 (검수 대기 {pending}건) · 현재 단계{' '}
          {stageLabel} · {knowledgeMode === 'baseline' ? '개선 전 모드' : '개선 후 모드'}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button
          type="button"
          data-testid="export-logs-json"
          onClick={() => onExport('json')}
          className="flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white"
        >
          <FileJson size={14} aria-hidden="true" />
          JSON 로그 내보내기
        </button>
        <button
          type="button"
          data-testid="export-logs-csv"
          onClick={() => onExport('csv')}
          className="flex items-center gap-1.5 rounded-lg border border-ink/20 bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <FileSpreadsheet size={14} aria-hidden="true" />
          CSV
        </button>
      </div>
    </div>
  );
}

export function FunnelFailuresPanel({ report, abSampleSize, session, knowledgeMode, onExport }: FunnelFailuresPanelProps) {
  const { summaryCounts } = report;

  return (
    <>
      <PanelHeading kicker="운영 로그 분석" title="퍼널 단계별 이탈 현황 & 답변 실패 질문 표">
        A/B 시뮬레이션 대화 로그로 퍼널을 집계하고, 검증 코퍼스와 일일 문의 로그의 실패 발화를 유형별로 분류합니다.
      </PanelHeading>
      <ProvenanceBlock
        meta={report}
        sampleNote={`퍼널 ${abSampleSize}세션 × 2개 실험군 + 실패 분류 대상 발화 로그`}
      />

      <div className="mt-4">
        <LiveSessionLog session={session} knowledgeMode={knowledgeMode} onExport={onExport} />
      </div>

      <SectionTitle>퍼널 단계별 전환·이탈</SectionTitle>
      <TableScroll>
        <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>퍼널 단계</th>
              <th className={thClass}>A안 (단답형)</th>
              <th className={thClass}>B안 (꼬리물기)</th>
              <th className={thClass}>B안 이전 단계 대비 이탈</th>
            </tr>
          </thead>
          <tbody>
            {report.funnelStages.map((s) => {
              const sequential = s.stage !== 'fallback_handoff';
              return (
                <tr key={s.stage}>
                  <th scope="row" className={`${tdClass} font-semibold`}>
                    {s.label}
                  </th>
                  <td className={`${tdClass} font-mono`}>
                    {s.variantACount}/{abSampleSize} ({pct(s.variantARate)})
                    <span className="mt-1 block w-24">
                      <RatioBar rate={s.variantARate} tone="muted" />
                    </span>
                  </td>
                  <td className={`${tdClass} font-mono`}>
                    {s.variantBCount}/{abSampleSize} ({pct(s.variantBRate)})
                    <span className="mt-1 block w-24">
                      <RatioBar rate={s.variantBRate} tone="accent" />
                    </span>
                  </td>
                  <td className={`${tdClass} font-mono`}>
                    {sequential ? `${s.dropOffFromPrevCount}건 (${pct(s.dropOffFromPrevRate)})` : '별도 집계'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>

      <SectionTitle>답변 실패·우회 질문 검수 표 ({summaryCounts.totalFailureObservations}건)</SectionTitle>
      <ul className="mb-3 flex flex-wrap gap-1.5 text-[11px]">
        <li className="rounded-full bg-mint-soft px-2.5 py-1 text-mint">
          튜닝으로 해결 {summaryCounts.resolvedByTuningCount}건
        </li>
        <li className="rounded-full bg-ink/5 px-2.5 py-1 text-ink-soft">
          범위 외 정상 운영진 전달 {summaryCounts.validOosFallbackCount}건
        </li>
        <li className="rounded-full bg-rose-soft px-2.5 py-1 text-rose">
          잔여 보완 필요 {summaryCounts.remainingActionableCount}건
        </li>
      </ul>
      <TableScroll maxHeight>
        <table className={`${tableClass} min-w-[760px]`}>
          <thead>
            <tr>
              <th className={thClass}>질문 발화</th>
              <th className={thClass}>기대 의도</th>
              <th className={thClass}>개선 전 → 개선 후</th>
              <th className={thClass}>상태</th>
              <th className={thClass}>실패 유형</th>
              <th className={thClass}>권장 개선 조치</th>
            </tr>
          </thead>
          <tbody>
            {report.failedQueries.map((row) => {
              const status = triageStatus(row);
              return (
                <tr key={`${row.sourceDataset}-${row.id}`}>
                  <td className={`${tdClass} [overflow-wrap:anywhere]`}>{row.query}</td>
                  <td className={`${tdClass} whitespace-nowrap`}>{intentLabel(row.expectedIntent)}</td>
                  <td className={`${tdClass} whitespace-nowrap`}>
                    {intentLabel(row.baselineOutcome)} → {intentLabel(row.tunedOutcome)}
                  </td>
                  <td className={tdClass}>
                    <span className={`inline-block rounded-full px-2 py-0.5 whitespace-nowrap ${status.className}`}>
                      {status.label}
                    </span>
                  </td>
                  <td className={`${tdClass} whitespace-nowrap`}>{FAILURE_TYPE_LABELS[row.failureType]}</td>
                  <td className={`${tdClass} text-ink-soft`}>{row.suggestedFix}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}
