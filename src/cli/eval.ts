import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runFullEvaluation } from '../engine/simulator';
import type { EvalReport, IntentId } from '../engine/types';

function parseTimestampArg(argv: string[]): string | undefined {
  const idx = argv.indexOf('--timestamp');
  if (idx !== -1 && argv[idx + 1]) {
    return argv[idx + 1];
  }
  return undefined;
}

function pct(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

const INTENT_NAMES: Record<IntentId, string> = {
  schedule: '일정(schedule)',
  fee: '활동비(fee)',
  eligibility: '지원자격(eligibility)',
  interview_tips: '면접 팁(interview_tips)',
  apply_link: '지원서 링크(apply_link)',
  fallback: '미인식/범위외(fallback)',
};

function renderMarkdownReport(report: EvalReport): string {
  const { metadata, utteranceEval, abExperiment, funnelAndFailures, workload30 } = report;

  const perIntentRows = (Object.keys(INTENT_NAMES) as IntentId[])
    .map((intent) => {
      const b = utteranceEval.baseline.byIntent[intent];
      const t = utteranceEval.tuned.byIntent[intent];
      return `| ${INTENT_NAMES[intent]} | ${b.total} | ${b.correct}/${b.total} (${pct(b.accuracyRate)}) | ${t.correct}/${t.total} (${pct(t.accuracyRate)}) | ${pct(t.precision)} | ${pct(t.recall)} |`;
    })
    .join('\n');

  const improvedRows = utteranceEval.improvedCases
    .slice(0, 12)
    .map(
      (c) =>
        `| \`${c.id}\` | ${c.query} | \`${c.expectedIntent}\` | \`${c.baselineIntent}\` | \`${c.tunedIntent}\` (${c.tunedConfidence.toFixed(2)}) | \`${c.matchedRule}\` |`,
    )
    .join('\n');

  const remainingRows =
    utteranceEval.remainingFailures.length > 0
      ? utteranceEval.remainingFailures
          .map(
            (f) =>
              `- **\`${f.id}\` "${f.query}"**: 기대 \`${f.expectedIntent}\` / 예측 \`${f.predictedIntent}\` (${f.confidence.toFixed(2)}) — ${f.reason} → 개선안: ${f.suggestedFix}`,
          )
          .join('\n')
      : '- 잔여 실패 케이스 없음';

  const funnelRows = funnelAndFailures.funnelStages
    .map(
      (s) =>
        `| ${s.label} | ${s.variantACount}/${abExperiment.sampleSize} (${pct(s.variantARate)}) | ${s.variantBCount}/${abExperiment.sampleSize} (${pct(s.variantBRate)}) | ${s.dropOffFromPrevCount}건 (${pct(s.dropOffFromPrevRate)}) |`,
    )
    .join('\n');

  const triageRows = funnelAndFailures.failedQueries
    .slice(0, 15)
    .map(
      (f) =>
        `| ${f.query} | \`${f.expectedIntent}\` | \`${f.baselineOutcome}\` | \`${f.tunedOutcome}\` | ${f.resolvedByTuning ? '해결됨' : f.expectedIntent === 'fallback' ? '정상 우회' : '잔여 보완'} | ${f.suggestedFix} |`,
    )
    .join('\n');

  const workloadIntentRows = workload30.breakdownByIntent
    .map(
      (b) =>
        `| ${INTENT_NAMES[b.intent]} | ${b.count}건 (${pct(b.shareRate)}) | ${b.baselineAutoCount}건 | ${b.tunedAutoCount}건 |`,
    )
    .join('\n');

  return `# ANKEY AX 면접 대비 챗봇 정량 평가 리포트 (\`ankey-chat-ops\`)

- **프로젝트 제작·검증 기간:** \`${metadata.buildPeriod}\`
- **리포트 생성 시각 (UTC):** \`${metadata.generatedAt}\`
- **정직성 및 출처 고지:** ${metadata.provenanceNotice}

---

## 1. 40+ 유사 발화 학습 전/후 의도 인식률 비교

- **표본 수 (\`sampleSize\`):** \`N = ${utteranceEval.sampleSize}\` (학습 발화 \`intents.ts\`와 100% 분리된 검증 코퍼스)
- **데이터셋 (\`datasetLabel\`):** \`${utteranceEval.datasetLabel}\`
- **측정 조건 (\`conditions\`):** ${utteranceEval.conditions}

| 구분 | 정분류 건수 | 전체 인식률 | 비고 |
|---|---|---|---|
| **Baseline (초기 키워드)** | ${utteranceEval.baseline.correctCount} / ${utteranceEval.baseline.totalCount} | **${pct(utteranceEval.baseline.accuracyRate)}** | 좁은 키워드 매칭, 동의어·오타·제외구문 미지원 |
| **Tuned (40+ 발화 & 엔티티 확장)** | ${utteranceEval.tuned.correctCount} / ${utteranceEval.tuned.totalCount} | **${pct(utteranceEval.tuned.accuracyRate)}** | \`@회비_동의어\`, 자모 오타 보정, 제외 구문 분리, 복합어 가드 |
| **개선 폭 (Lift)** | +${utteranceEval.tuned.correctCount - utteranceEval.baseline.correctCount}건 | **+${utteranceEval.accuracyLiftPctPoints.toFixed(1)}%p** | 역전(회귀) 케이스: ${utteranceEval.regressedCases.length}건 |

### 의도별 정확도 세부 표

| 의도 | 표본 수 | Baseline 정확도 | Tuned 정확도 | Tuned Precision | Tuned Recall |
|---|---|---|---|---|---|
${perIntentRows}

### 주요 개선 사례 (Baseline 실패 → Tuned 성공: 총 ${utteranceEval.improvedCases.length}건 중 상위 ${Math.min(12, utteranceEval.improvedCases.length)}건)

| ID | 발화 | 기대 의도 | Baseline | Tuned (신뢰도) | 매칭 규칙 |
|---|---|---|---|---|---|
${improvedRows}

### 잔여 한계 및 운영진 보완 후보 (${utteranceEval.remainingFailures.length}건)

${remainingRows}

---

## 2. 핵심 안내 문구 2종 A/B 비교 실험

- **표본 수 (\`sampleSize\`):** \`N = ${abExperiment.sampleSize}\` (동일 지원자 페르소나 32명씩 A/B 양쪽 실행)
- **데이터셋 (\`datasetLabel\`):** \`${abExperiment.datasetLabel}\`
- **측정 조건 (\`conditions\`):** ${abExperiment.conditions}

| 실험군 | 대화 지속률 (2턴 이상) | 다음 행동 전환율 (기출/지원서) | 지원서 링크 도달율 | 평균 턴 수 |
|---|---|---|---|---|
| **${abExperiment.variantA.label}** | ${abExperiment.variantA.continuationCount}/${abExperiment.variantA.sessionsCount} (**${pct(abExperiment.variantA.continuationRate)}**) | ${abExperiment.variantA.ctaConversionCount}/${abExperiment.variantA.sessionsCount} (**${pct(abExperiment.variantA.ctaConversionRate)}**) | ${pct(abExperiment.variantA.completionRate)} | ${abExperiment.variantA.avgTurns.toFixed(2)} |
| **${abExperiment.variantB.label}** | ${abExperiment.variantB.continuationCount}/${abExperiment.variantB.sessionsCount} (**${pct(abExperiment.variantB.continuationRate)}**) | ${abExperiment.variantB.ctaConversionCount}/${abExperiment.variantB.sessionsCount} (**${pct(abExperiment.variantB.ctaConversionRate)}**) | ${pct(abExperiment.variantB.completionRate)} | ${abExperiment.variantB.avgTurns.toFixed(2)} |
| **개선 효과 (B - A)** | **+${abExperiment.continuationLiftPctPoints.toFixed(1)}%p** | **+${abExperiment.ctaConversionLiftPctPoints.toFixed(1)}%p** | — | **+${abExperiment.avgTurnsDelta.toFixed(2)}턴** |

---

## 3. 퍼널 단계별 이탈 현황 및 답변 실패 질문 표

- **표본 수 (\`sampleSize\`):** \`N = ${funnelAndFailures.sampleSize}\`
- **데이터셋 (\`datasetLabel\`):** \`${funnelAndFailures.datasetLabel}\`
- **측정 조건 (\`conditions\`):** ${funnelAndFailures.conditions}

### 퍼널 단계별 전환·이탈 현황

| 퍼널 단계 | Arm A (건조한 단답) | Arm B (마스코트+꼬리물기) | Arm B 전 단계 대비 이탈 |
|---|---|---|---|
${funnelRows}

> 참고: Arm A(단답형)에서는 꼬리물기 유도 칩이 노출되지 않아 3단계(\`followup_hook\`) 노출은 0건이며, 4단계(\`cta_completed\`) ${abExperiment.variantA.ctaConversionCount}건은 유도 없이 스스로 후속 질문을 입력한 자발적 사용자(\`self_motivated\`)의 직접 전환입니다.

### 답변 실패·우회 질문 검수 표 (상위 ${Math.min(15, funnelAndFailures.failedQueries.length)}건 / 전체 ${funnelAndFailures.failedQueries.length}건)

| 질문 발화 | 기대 의도 | Baseline | Tuned | 상태 | 권장 개선 조치 |
|---|---|---|---|---|---|
${triageRows}

---

## 4. 일평균 30건 기준 단순 문의 절감 효과

- **표본 수 (\`sampleSize\`):** \`N = ${workload30.sampleSize}\` (3대 핵심 의도 ${Math.round(workload30.coreIntentShareRate * 100)}% = 21건, 롱테일·범위외 30% = 9건)
- **데이터셋 (\`datasetLabel\`):** \`${workload30.datasetLabel}\`
- **측정 조건 (\`conditions\`):** ${workload30.conditions}

| 운영 모드 | 버튼 자동 응대 | 자유입력 자동 응대 | 정확 자동 응대율 | 오탐 건수 | 운영진 전달 건수(비율) |
|---|---|---|---|---|---|
| **Baseline (초기)** | ${workload30.baseline.buttonResolvedCount}건 | ${workload30.baseline.textAutoResolvedCount}건 | ${workload30.baseline.accurateAutoResolvedCount}/30 (**${pct(workload30.baseline.accurateAutoResolvedRate)}**) | ${workload30.baseline.falsePositiveCount}건 | ${workload30.baseline.operatorEscalatedCount}건 (${pct(workload30.baseline.operatorEscalationRate)}) |
| **Tuned (개선)** | ${workload30.tuned.buttonResolvedCount}건 | ${workload30.tuned.textAutoResolvedCount}건 | ${workload30.tuned.accurateAutoResolvedCount}/30 (**${pct(workload30.tuned.accurateAutoResolvedRate)}**) | ${workload30.tuned.falsePositiveCount}건 | ${workload30.tuned.operatorEscalatedCount}건 (${pct(workload30.tuned.operatorEscalationRate)}) |
| **개선 효과** | — | +${workload30.tuned.textAutoResolvedCount - workload30.baseline.textAutoResolvedCount}건 | **+${workload30.accurateResolutionGainPctPoints.toFixed(1)}%p** (+${workload30.accurateResolutionGainCount}건) | -${workload30.falsePositiveReductionCount}건 감소 | 미인식·범위외 정확 분류 |

### 일평균 30건 의도 분포 및 자동 응대 내역

| 의도 분류 | 일평균 비중 | Baseline 자동 응대 | Tuned 자동 응대 |
|---|---|---|---|
${workloadIntentRows}
`;
}

function main() {
  const nowIso = parseTimestampArg(process.argv.slice(2));
  const report = runFullEvaluation(nowIso);

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const reportsDir = path.resolve(__dirname, '../../reports');
  fs.mkdirSync(reportsDir, { recursive: true });

  const jsonPath = path.join(reportsDir, 'eval-report.json');
  const mdPath = path.join(reportsDir, 'EVALUATION.md');

  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2) + '\n', 'utf-8');
  fs.writeFileSync(mdPath, renderMarkdownReport(report), 'utf-8');

  console.log(`[eval] Generated ${jsonPath} & ${mdPath}`);
  console.log(
    `[eval] Utterance Accuracy (N=${report.utteranceEval.sampleSize}): Baseline ${pct(report.utteranceEval.baseline.accuracyRate)} -> Tuned ${pct(report.utteranceEval.tuned.accuracyRate)} (+${report.utteranceEval.accuracyLiftPctPoints.toFixed(1)}%p)`,
  );
  console.log(
    `[eval] A/B Experiment (N=${report.abExperiment.sampleSize}): Continuation ${pct(report.abExperiment.variantA.continuationRate)} -> ${pct(report.abExperiment.variantB.continuationRate)} | CTA ${pct(report.abExperiment.variantA.ctaConversionRate)} -> ${pct(report.abExperiment.variantB.ctaConversionRate)}`,
  );
  console.log(
    `[eval] 30/day Workload (N=${report.workload30.sampleSize}): Accurate Auto-Resolution ${report.workload30.baseline.accurateAutoResolvedCount}/30 (${pct(report.workload30.baseline.accurateAutoResolvedRate)}) -> ${report.workload30.tuned.accurateAutoResolvedCount}/30 (${pct(report.workload30.tuned.accurateAutoResolvedRate)})`,
  );
}

main();
