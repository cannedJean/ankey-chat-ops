import {
  AB_SCENARIOS,
  DAILY_WORKLOAD_30,
  EVAL_UTTERANCES,
  type ABUserPersona,
  type LabeledUtterance,
} from '../data/scenarios';
import { createInitialState, processUserTurn } from './chatbot';
import { classifyIntent } from './classifier';
import { normalizeKorean } from './tokenizer';
import type {
  ABExperimentReport,
  ABPersonaOutcome,
  ABVariantMetrics,
  ChatSessionState,
  ChatTurn,
  EvalReport,
  FailureType,
  FailedUtteranceRow,
  FunnelAndFailureReport,
  FunnelStage,
  FunnelStageMetric,
  IntentAccuracyBreakdown,
  IntentId,
  KnowledgeMode,
  ModeAccuracySummary,
  PromptVariant,
  ToneMode,
  UtteranceComparisonRow,
  UtteranceEvalReport,
  WorkloadDeflectionReport,
  WorkloadIntentBreakdown,
  WorkloadItemTrace,
  WorkloadModeSummary,
} from './types';

const ALL_INTENTS: IntentId[] = [
  'schedule',
  'fee',
  'eligibility',
  'interview_tips',
  'apply_link',
  'fallback',
];

function roundTo(val: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

function roundPctPoints(deltaRatio: number): number {
  return Math.round(deltaRatio * 1000) / 10;
}

function resolveEvalTimestamp(nowIso?: string): string {
  if (nowIso !== undefined) {
    const parsed = Date.parse(nowIso);
    if (Number.isNaN(parsed)) {
      throw new Error(`Invalid evaluation timestamp: "${nowIso}"`);
    }
    return new Date(parsed).toISOString();
  }
  return new Date().toISOString();
}

function diagnoseFailureType(
  category: LabeledUtterance['category'],
  expectedIntent: IntentId,
  predictedIntent: IntentId,
): FailureType {
  if (expectedIntent === 'fallback' && predictedIntent !== 'fallback') {
    return 'substring_false_positive';
  }
  switch (category) {
    case 'entity_synonym':
    case 'core_colloquial':
    case 'conditional_eligibility':
    case 'followup_intent':
      return 'missed_colloquial';
    case 'typo_spacing':
      return 'typo_or_spacing';
    case 'negation_exclusion':
      return 'negation_conflict';
    case 'oos_substring_trap':
      return 'substring_false_positive';
    case 'oos_general':
      return 'out_of_scope_general';
    case 'oos_gibberish':
      return 'out_of_scope_gibberish';
    case 'hard_edge_case':
      return 'low_confidence';
  }
}

function suggestFixForFailure(
  expectedIntent: IntentId,
  failureType: FailureType,
  query = '',
): string {
  switch (failureType) {
    case 'missed_colloquial':
      if (expectedIntent === 'fee') {
        return '@회비_동의어 엔티티 및 구어체 발화("돈", "참가비", "가입비") 확장';
      }
      if (expectedIntent === 'eligibility') {
        return '지원자격(비전공자·휴학생·병행 등) 구어체 조건 표현 추가 학습';
      }
      return `${expectedIntent} 의도 구어체 유사 발화 추가 학습`;
    case 'typo_or_spacing':
      return '띄어쓰기 정규화 및 한글 자모(Jamo) 편집거리 오타 보정 적용';
    case 'negation_conflict':
      return '제외 접속어("말고", "빼고") 전·후단 분리 및 후단 의도 우선 가중치';
    case 'substring_false_positive':
      return '부분문자열 오탐("활동복", "회식", "일정표") 복합어 경계 가드 적용';
    case 'out_of_scope_general':
      return '범위 외 반복 문의 — 운영진 검수 큐 기반 신규 FAQ 등록 여부 검토';
    case 'out_of_scope_gibberish':
      return '자모 나열/무의미 문자열 사전 차단 후 운영진 전달 큐 기록';
    case 'low_confidence':
      if (query.includes('껴주시') || expectedIntent === 'eligibility') {
        return '구어체 표현("껴주시나요") 동의어 확장 및 신뢰도 임계값 경계 튜닝';
      }
      return '암묵적 기한·은유 표현 패턴을 운영진 검수 큐 기반 추가 학습 후보로 등록';
  }
}

function computeModeSummary(
  allResults: UtteranceComparisonRow[],
  mode: KnowledgeMode,
): ModeAccuracySummary {
  const totalCount = allResults.length;
  let correctCount = 0;

  const byIntent = {} as Record<IntentId, IntentAccuracyBreakdown>;
  for (const intent of ALL_INTENTS) {
    const support = allResults.filter((r) => r.expectedIntent === intent).length;
    const predictedRows = allResults.filter(
      (r) => (mode === 'baseline' ? r.baselineIntent : r.tunedIntent) === intent,
    );
    const predicted = predictedRows.length;
    const correct = predictedRows.filter((r) => r.expectedIntent === intent).length;
    correctCount += correct;

    const precision = predicted > 0 ? roundTo(correct / predicted) : 0;
    const recall = support > 0 ? roundTo(correct / support) : 0;
    const f1 = precision + recall > 0 ? roundTo((2 * precision * recall) / (precision + recall)) : 0;

    byIntent[intent] = {
      total: support,
      predicted,
      correct,
      accuracyRate: recall,
      precision,
      recall,
      f1,
    };
  }

  return {
    correctCount,
    totalCount,
    accuracyRate: totalCount > 0 ? roundTo(correctCount / totalCount) : 0,
    byIntent,
  };
}

function evaluateUtterances(generatedAt: string): UtteranceEvalReport {
  const allResults: UtteranceComparisonRow[] = [];
  const improvedCases: UtteranceComparisonRow[] = [];
  const regressedCases: UtteranceComparisonRow[] = [];
  const remainingFailures: FailedUtteranceRow[] = [];

  for (const item of EVAL_UTTERANCES) {
    const baseRes = classifyIntent(item.query, 'baseline');
    const tunedRes = classifyIntent(item.query, 'tuned');
    const baselineCorrect = baseRes.intent === item.expectedIntent;
    const tunedCorrect = tunedRes.intent === item.expectedIntent;

    const row: UtteranceComparisonRow = {
      id: item.id,
      query: item.query,
      category: item.category,
      expectedIntent: item.expectedIntent,
      baselineIntent: baseRes.intent,
      baselineConfidence: baseRes.confidence,
      baselineCorrect,
      baselineReason: baseRes.reason,
      tunedIntent: tunedRes.intent,
      tunedConfidence: tunedRes.confidence,
      tunedCorrect,
      matchedRule: tunedRes.matchedRule,
    };
    allResults.push(row);

    if (!baselineCorrect && tunedCorrect) {
      improvedCases.push(row);
    } else if (baselineCorrect && !tunedCorrect) {
      regressedCases.push(row);
    }

    if (!tunedCorrect) {
      const failureType = diagnoseFailureType(
        item.category,
        item.expectedIntent,
        tunedRes.intent,
      );
      remainingFailures.push({
        id: item.id,
        query: item.query,
        sourceDataset: 'held_out_corpus',
        expectedIntent: item.expectedIntent,
        predictedIntent: tunedRes.intent,
        baselineOutcome: baseRes.intent,
        tunedOutcome: tunedRes.intent,
        resolvedByTuning: false,
        operatorQueueLogged: tunedRes.intent === 'fallback',
        mode: 'tuned',
        confidence: tunedRes.confidence,
        failureType,
        reason: tunedRes.reason,
        suggestedFix: suggestFixForFailure(item.expectedIntent, failureType, item.query),
      });
    }
  }

  const baseline = computeModeSummary(allResults, 'baseline');
  const tuned = computeModeSummary(allResults, 'tuned');

  return {
    sampleSize: EVAL_UTTERANCES.length,
    datasetLabel: 'held_out_utterance_corpus_v1 (src/data/scenarios.ts, zero overlap with intents.ts)',
    conditions:
      'classifyIntent(query, baseline|tuned) executed directly in-repo without external APIs; buildPeriod 2026-11-30 ~ 2026-12-01',
    generatedAt,
    baseline,
    tuned,
    accuracyLiftPctPoints: roundPctPoints(tuned.accuracyRate - baseline.accuracyRate),
    improvedCases,
    regressedCases,
    remainingFailures,
    allResults,
  };
}

interface PersonaRunResult {
  state: ChatSessionState;
  userTurnCount: number;
  continued: boolean;
  ctaCompleted: boolean;
  hitInterviewTips: boolean;
  hitApplyLink: boolean;
  finalStage: FunnelStage;
}

function getLastBotTurn(state: ChatSessionState): ChatTurn | undefined {
  for (let i = state.turns.length - 1; i >= 0; i--) {
    const turn = state.turns[i];
    if (turn && turn.role === 'bot') return turn;
  }
  return undefined;
}

function runSinglePersonaJourney(
  persona: ABUserPersona,
  config: { promptVariant: PromptVariant; toneMode: ToneMode; nowIso: string },
): PersonaRunResult {
  let state = createInitialState();

  state = processUserTurn(state, {
    text: persona.initialInput.text,
    inputType: persona.initialInput.inputType,
    payloadIntent: persona.initialInput.payloadIntent,
    knowledgeMode: 'tuned',
    toneMode: config.toneMode,
    promptVariant: config.promptVariant,
    nowIso: config.nowIso,
  });

  const botTurn1 = getLastBotTurn(state);
  let userTurnCount = 1;

  if (botTurn1 && persona.followUpPropensity !== 'single_turn_only') {
    const preferredChip = botTurn1.quickReplies.find(
      (q) => q.intentHint === persona.preferredCta,
    );
    const anyCtaChip =
      preferredChip ??
      botTurn1.quickReplies.find(
        (q) => q.intentHint === 'interview_tips' || q.intentHint === 'apply_link',
      );

    if (persona.followUpPropensity === 'needs_hook') {
      if (botTurn1.funnelStage === 'followup_hook' && anyCtaChip) {
        state = processUserTurn(state, {
          text: anyCtaChip.label,
          inputType: 'button',
          payloadIntent: anyCtaChip.intentHint,
          knowledgeMode: 'tuned',
          toneMode: config.toneMode,
          promptVariant: config.promptVariant,
          nowIso: config.nowIso,
        });
        userTurnCount++;
      }
    } else if (persona.followUpPropensity === 'self_motivated') {
      if (anyCtaChip) {
        state = processUserTurn(state, {
          text: anyCtaChip.label,
          inputType: 'button',
          payloadIntent: anyCtaChip.intentHint,
          knowledgeMode: 'tuned',
          toneMode: config.toneMode,
          promptVariant: config.promptVariant,
          nowIso: config.nowIso,
        });
        userTurnCount++;
      } else if (persona.patience !== 'low') {
        const freeTextCta =
          persona.preferredCta === 'interview_tips'
            ? '작년 기출 질문 뭐 나왔어요?'
            : '지원서 링크 주세요';
        state = processUserTurn(state, {
          text: freeTextCta,
          inputType: 'text',
          knowledgeMode: 'tuned',
          toneMode: config.toneMode,
          promptVariant: config.promptVariant,
          nowIso: config.nowIso,
        });
        userTurnCount++;
      }
    }
  }

  const botTurn2 = userTurnCount >= 2 ? getLastBotTurn(state) : undefined;
  if (
    botTurn2 &&
    botTurn2.intent === 'interview_tips' &&
    persona.patience === 'high'
  ) {
    const applyChip = botTurn2.quickReplies.find((q) => q.intentHint === 'apply_link');
    if (applyChip) {
      state = processUserTurn(state, {
        text: applyChip.label,
        inputType: 'button',
        payloadIntent: applyChip.intentHint,
        knowledgeMode: 'tuned',
        toneMode: config.toneMode,
        promptVariant: config.promptVariant,
        nowIso: config.nowIso,
      });
      userTurnCount++;
    } else if (persona.followUpPropensity === 'self_motivated') {
      state = processUserTurn(state, {
        text: '지원서 링크 주세요',
        inputType: 'text',
        knowledgeMode: 'tuned',
        toneMode: config.toneMode,
        promptVariant: config.promptVariant,
        nowIso: config.nowIso,
      });
      userTurnCount++;
    }
  }

  const botTurns = state.turns.filter((t) => t.role === 'bot');
  const hitInterviewTips = botTurns.some((t) => t.intent === 'interview_tips');
  const hitApplyLink = botTurns.some((t) => t.intent === 'apply_link');
  const ctaCompleted =
    hitInterviewTips || hitApplyLink || botTurns.some((t) => t.funnelStage === 'cta_completed');
  const lastBot = getLastBotTurn(state);

  return {
    state,
    userTurnCount,
    continued: userTurnCount >= 2,
    ctaCompleted,
    hitInterviewTips,
    hitApplyLink,
    finalStage: lastBot?.funnelStage ?? 'entry',
  };
}

function summarizeABArm(
  variant: PromptVariant,
  toneMode: ToneMode,
  label: string,
  runs: PersonaRunResult[],
): ABVariantMetrics {
  const sessionsCount = runs.length;
  const continuationCount = runs.filter((r) => r.continued).length;
  const ctaConversionCount = runs.filter((r) => r.ctaCompleted).length;
  const interviewTipsConvertedCount = runs.filter((r) => r.hitInterviewTips).length;
  const applyLinkConvertedCount = runs.filter((r) => r.hitApplyLink).length;
  const totalTurns = runs.reduce((sum, r) => sum + r.userTurnCount, 0);

  return {
    variant,
    toneMode,
    label,
    sessionsCount,
    continuationCount,
    continuationRate: sessionsCount > 0 ? roundTo(continuationCount / sessionsCount) : 0,
    ctaConversionCount,
    ctaConversionRate: sessionsCount > 0 ? roundTo(ctaConversionCount / sessionsCount) : 0,
    interviewTipsConvertedCount,
    applyLinkConvertedCount,
    avgTurns: sessionsCount > 0 ? roundTo(totalTurns / sessionsCount, 2) : 0,
    completionRate: sessionsCount > 0 ? roundTo(applyLinkConvertedCount / sessionsCount) : 0,
  };
}

function runABExperiment(generatedAt: string): {
  report: ABExperimentReport;
  runsA: PersonaRunResult[];
  runsB: PersonaRunResult[];
} {
  const runsA = AB_SCENARIOS.map((p) =>
    runSinglePersonaJourney(p, {
      promptVariant: 'variant_a_dry',
      toneMode: 'v1_stiff',
      nowIso: generatedAt,
    }),
  );
  const runsB = AB_SCENARIOS.map((p) =>
    runSinglePersonaJourney(p, {
      promptVariant: 'variant_b_hook',
      toneMode: 'v2_mascot',
      nowIso: generatedAt,
    }),
  );

  const variantA = summarizeABArm(
    'variant_a_dry',
    'v1_stiff',
    'A안: v1 건조한 단답형 안내',
    runsA,
  );
  const variantB = summarizeABArm(
    'variant_b_hook',
    'v2_mascot',
    'B안: v2 마스코트 + 꼬리물기 유도',
    runsB,
  );

  const personaOutcomes: ABPersonaOutcome[] = AB_SCENARIOS.map((p, idx) => {
    const a = runsA[idx]!;
    const b = runsB[idx]!;
    return {
      id: p.id,
      personaLabel: p.personaLabel,
      followUpPropensity: p.followUpPropensity,
      variantATurns: a.userTurnCount,
      variantAContinued: a.continued,
      variantACtaCompleted: a.ctaCompleted,
      variantAFinalStage: a.finalStage,
      variantBTurns: b.userTurnCount,
      variantBContinued: b.continued,
      variantBCtaCompleted: b.ctaCompleted,
      variantBFinalStage: b.finalStage,
    };
  });

  return {
    runsA,
    runsB,
    report: {
      sampleSize: AB_SCENARIOS.length,
      datasetLabel: 'deterministic_ab_persona_journeys_v1 (N=32 per arm)',
      conditions:
        'processUserTurn(tuned) across 32 deterministic applicant personas; Arm A=(variant_a_dry, v1_stiff) vs Arm B=(variant_b_hook, v2_mascot); 2026-11-30 ~ 2026-12-01',
      generatedAt,
      variantA,
      variantB,
      continuationLiftPctPoints: roundPctPoints(
        variantB.continuationRate - variantA.continuationRate,
      ),
      ctaConversionLiftPctPoints: roundPctPoints(
        variantB.ctaConversionRate - variantA.ctaConversionRate,
      ),
      avgTurnsDelta: roundTo(variantB.avgTurns - variantA.avgTurns, 2),
      personaOutcomes,
    },
  };
}

function countSessionsReachingFunnel(
  runs: PersonaRunResult[],
  stage: FunnelStage,
): number {
  return runs.filter((run) => {
    const botTurns = run.state.turns.filter((t) => t.role === 'bot');
    switch (stage) {
      case 'entry':
        return true;
      case 'core_intent':
        return botTurns.some(
          (t) =>
            t.intent === 'schedule' ||
            t.intent === 'fee' ||
            t.intent === 'eligibility',
        );
      case 'followup_hook':
        return botTurns.some(
          (t) =>
            t.promptVariant === 'variant_b_hook' &&
            t.funnelStage === 'followup_hook' &&
            t.quickReplies.some(
              (q) => q.intentHint === 'interview_tips' || q.intentHint === 'apply_link',
            ),
        );
      case 'cta_completed':
        return run.ctaCompleted;
      case 'fallback_handoff':
        return botTurns.some((t) => t.funnelStage === 'fallback_handoff');
    }
  }).length;
}

function buildFunnelAndFailures(
  runsA: PersonaRunResult[],
  runsB: PersonaRunResult[],
  generatedAt: string,
): FunnelAndFailureReport {
  const totalSessions = runsB.length;
  const stageDefs: Array<{ stage: FunnelStage; label: string }> = [
    { stage: 'entry', label: '1. 진입 (Entry)' },
    { stage: 'core_intent', label: '2. 3대 핵심 의도 응답 (Core Intent)' },
    { stage: 'followup_hook', label: '3. 꼬리물기 유도 노출 (Follow-up Hook)' },
    { stage: 'cta_completed', label: '4. 다음 행동 전환 완료 (CTA Completed)' },
    { stage: 'fallback_handoff', label: '이탈/미인식 운영진 전달 (Fallback Handoff)' },
  ];

  const funnelStages: FunnelStageMetric[] = [];
  let prevA = totalSessions;
  let prevB = totalSessions;

  for (const def of stageDefs) {
    const countA = countSessionsReachingFunnel(runsA, def.stage);
    const countB = countSessionsReachingFunnel(runsB, def.stage);
    const rateA = totalSessions > 0 ? roundTo(countA / totalSessions) : 0;
    const rateB = totalSessions > 0 ? roundTo(countB / totalSessions) : 0;

    const isSequential = def.stage !== 'fallback_handoff';
    const dropOffFromPrevCount =
      def.stage === 'entry' || !isSequential ? 0 : Math.max(0, prevB - countB);
    const dropOffFromPrevRate =
      def.stage === 'entry' || !isSequential || prevB === 0
        ? 0
        : roundTo(dropOffFromPrevCount / prevB);
    const variantADropOffRate =
      def.stage === 'entry' || !isSequential || prevA === 0
        ? 0
        : roundTo(Math.max(0, prevA - countA) / prevA);
    const variantBDropOffRate = dropOffFromPrevRate;

    funnelStages.push({
      stage: def.stage,
      label: def.label,
      count: countB,
      rateFromEntry: rateB,
      dropOffFromPrevCount,
      dropOffFromPrevRate,
      variantACount: countA,
      variantARate: rateA,
      variantADropOffRate,
      variantBCount: countB,
      variantBRate: rateB,
      variantBDropOffRate,
    });

    if (isSequential) {
      prevA = countA;
      prevB = countB;
    }
  }

  const failedQueries: FailedUtteranceRow[] = [];
  const seenNormalized = new Set<string>();

  const inspectUtterance = (
    id: string,
    query: string,
    expectedIntent: IntentId,
    category: LabeledUtterance['category'],
    sourceDataset: 'held_out_corpus' | 'daily_workload_30',
  ) => {
    const normKey = normalizeKorean(query);
    if (seenNormalized.has(normKey)) return;

    const baseState = processUserTurn(createInitialState(), {
      text: query,
      inputType: 'text',
      knowledgeMode: 'baseline',
      toneMode: 'v1_stiff',
      promptVariant: 'variant_a_dry',
      nowIso: generatedAt,
    });
    const tunedState = processUserTurn(createInitialState(), {
      text: query,
      inputType: 'text',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: generatedAt,
    });

    const baseTurn = getLastBotTurn(baseState)!;
    const tunedTurn = getLastBotTurn(tunedState)!;
    const baseOk = baseTurn.intent === expectedIntent;
    const tunedOk = tunedTurn.intent === expectedIntent;
    const isOos = expectedIntent === 'fallback';

    if (!baseOk || !tunedOk || isOos) {
      seenNormalized.add(normKey);
      const bothValidOos = isOos && baseOk && tunedOk;
      const oosResolvedFromBaselineFp = isOos && !baseOk && tunedOk;
      const predictedIntent = bothValidOos
        ? tunedTurn.intent
        : tunedOk
          ? baseTurn.intent
          : tunedTurn.intent;
      const failureType = diagnoseFailureType(category, expectedIntent, predictedIntent);

      let reason: string;
      let suggestedFix: string;
      if (bothValidOos) {
        reason = '초기·튜닝 모두 정상적으로 범위외(fallback) 분류 후 운영진 큐 전달';
        suggestedFix =
          category === 'oos_substring_trap'
            ? '부분문자열 오탐 방지 가드 정상 작동 — 운영진 검수 큐 기반 FAQ 후보 검토'
            : suggestFixForFailure(expectedIntent, failureType, query);
      } else if (oosResolvedFromBaselineFp) {
        reason = `초기(baseline) 오탐("${baseTurn.intent}") → 튜닝 복합어 경계 가드로 "fallback" 정상 우회`;
        suggestedFix = suggestFixForFailure(expectedIntent, 'substring_false_positive', query);
      } else if (tunedOk) {
        reason = `초기(baseline) 미인식/오분류 → 튜닝 후 "${tunedTurn.intent}" 해결`;
        suggestedFix = suggestFixForFailure(expectedIntent, failureType, query);
      } else {
        reason = `튜닝 후에도 "${tunedTurn.intent}" 처리(임계값/예외 케이스)`;
        suggestedFix = suggestFixForFailure(expectedIntent, failureType, query);
      }

      failedQueries.push({
        id,
        query,
        sourceDataset,
        expectedIntent,
        predictedIntent,
        baselineOutcome: baseTurn.intent,
        tunedOutcome: tunedTurn.intent,
        resolvedByTuning: !baseOk && tunedOk,
        operatorQueueLogged: tunedState.operatorQueue.length > 0,
        mode: bothValidOos ? 'tuned' : tunedOk ? 'baseline' : 'tuned',
        confidence: bothValidOos
          ? tunedTurn.confidence
          : tunedOk
            ? baseTurn.confidence
            : tunedTurn.confidence,
        failureType,
        reason,
        suggestedFix,
      });
    }
  };

  for (const item of EVAL_UTTERANCES) {
    inspectUtterance(item.id, item.query, item.expectedIntent, item.category, 'held_out_corpus');
  }

  for (const w of DAILY_WORKLOAD_30) {
    if (w.inputType === 'text') {
      const matchedCorpus = EVAL_UTTERANCES.find((e) => e.query === w.query);
      inspectUtterance(
        w.id,
        w.query,
        w.expectedIntent,
        matchedCorpus?.category ?? (w.expectedIntent === 'fallback' ? 'oos_general' : 'hard_edge_case'),
        'daily_workload_30',
      );
    }
  }

  const resolvedByTuningCount = failedQueries.filter((f) => f.resolvedByTuning).length;
  const remainingActionableCount = failedQueries.filter(
    (f) => f.tunedOutcome !== f.expectedIntent,
  ).length;
  const validOosFallbackCount = failedQueries.filter(
    (f) =>
      f.expectedIntent === 'fallback' &&
      f.tunedOutcome === 'fallback' &&
      !f.resolvedByTuning,
  ).length;
  const workloadTextCount = DAILY_WORKLOAD_30.filter((w) => w.inputType === 'text').length;

  return {
    sampleSize: AB_SCENARIOS.length * 2 + EVAL_UTTERANCES.length + workloadTextCount,
    datasetLabel: 'ab_funnel_and_processUserTurn_failure_logs_v1',
    conditions: `Funnel N=${AB_SCENARIOS.length} per arm (${AB_SCENARIOS.length * 2} sessions) from A/B simulation logs; Failure triage evaluated across N=${EVAL_UTTERANCES.length} held-out + N=${workloadTextCount} free-text workload processUserTurn logs (global dedup by normalized query); 2026-11-30 ~ 2026-12-01`,
    generatedAt,
    funnelStages,
    failedQueries,
    summaryCounts: {
      totalFailureObservations: failedQueries.length,
      resolvedByTuningCount,
      remainingActionableCount,
      validOosFallbackCount,
    },
  };
}

function summarizeWorkloadMode(
  traces: WorkloadItemTrace[],
  mode: KnowledgeMode,
): WorkloadModeSummary {
  const total = traces.length;
  let buttonResolvedCount = 0;
  let textAutoResolvedCount = 0;
  let accurateAutoResolvedCount = 0;
  let falsePositiveCount = 0;
  let operatorEscalatedCount = 0;

  for (const t of traces) {
    const escalated = mode === 'baseline' ? t.baselineEscalated : t.tunedEscalated;
    const predicted = mode === 'baseline' ? t.baselineIntent : t.tunedIntent;
    if (escalated) {
      operatorEscalatedCount++;
    } else {
      if (t.inputType === 'button') buttonResolvedCount++;
      else textAutoResolvedCount++;

      if (predicted === t.expectedIntent) {
        accurateAutoResolvedCount++;
      } else {
        falsePositiveCount++;
      }
    }
  }

  const autoResolvedCount = buttonResolvedCount + textAutoResolvedCount;
  return {
    autoResolvedCount,
    autoResolvedRate: total > 0 ? roundTo(autoResolvedCount / total) : 0,
    accurateAutoResolvedCount,
    accurateAutoResolvedRate: total > 0 ? roundTo(accurateAutoResolvedCount / total) : 0,
    falsePositiveCount,
    buttonResolvedCount,
    textAutoResolvedCount,
    operatorEscalatedCount,
    operatorEscalationRate: total > 0 ? roundTo(operatorEscalatedCount / total) : 0,
  };
}

function evaluateWorkload30(generatedAt: string): WorkloadDeflectionReport {
  const traces: WorkloadItemTrace[] = DAILY_WORKLOAD_30.map((item) => {
    const baseState = processUserTurn(createInitialState(), {
      text: item.query,
      inputType: item.inputType,
      payloadIntent: item.payloadIntent,
      knowledgeMode: 'baseline',
      toneMode: 'v1_stiff',
      promptVariant: 'variant_a_dry',
      nowIso: generatedAt,
    });
    const tunedState = processUserTurn(createInitialState(), {
      text: item.query,
      inputType: item.inputType,
      payloadIntent: item.payloadIntent,
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: generatedAt,
    });

    const baseTurn = getLastBotTurn(baseState)!;
    const tunedTurn = getLastBotTurn(tunedState)!;

    return {
      id: item.id,
      bucket: item.bucket,
      inputType: item.inputType,
      query: item.query,
      expectedIntent: item.expectedIntent,
      baselineIntent: baseTurn.intent,
      baselineEscalated: baseTurn.intent === 'fallback',
      tunedIntent: tunedTurn.intent,
      tunedEscalated: tunedTurn.intent === 'fallback',
    };
  });

  const dailyVolume = DAILY_WORKLOAD_30.length;
  const coreCount = DAILY_WORKLOAD_30.filter((w) => w.bucket === 'core_3_intents').length;
  const baseline = summarizeWorkloadMode(traces, 'baseline');
  const tuned = summarizeWorkloadMode(traces, 'tuned');

  const breakdownByIntent: WorkloadIntentBreakdown[] = ALL_INTENTS.map((intent) => {
    const matching = traces.filter((t) => t.expectedIntent === intent);
    return {
      intent,
      count: matching.length,
      shareRate: dailyVolume > 0 ? roundTo(matching.length / dailyVolume) : 0,
      baselineAutoCount: matching.filter(
        (t) => !t.baselineEscalated && t.baselineIntent === t.expectedIntent,
      ).length,
      tunedAutoCount: matching.filter(
        (t) => !t.tunedEscalated && t.tunedIntent === t.expectedIntent,
      ).length,
    };
  });

  return {
    sampleSize: dailyVolume,
    datasetLabel: 'daily_workload_30_weighted_model_v1 (21 core=70%, 9 long-tail/OOS=30%)',
    conditions:
      '30-inquiry/day weighted profile executed via processUserTurn in baseline vs tuned; 2026-11-30 ~ 2026-12-01',
    generatedAt,
    dailyVolume,
    coreIntentShareRate: dailyVolume > 0 ? roundTo(coreCount / dailyVolume) : 0,
    baseline,
    tuned,
    deflectionGainCount: tuned.autoResolvedCount - baseline.autoResolvedCount,
    deflectionGainPctPoints: roundPctPoints(
      tuned.autoResolvedRate - baseline.autoResolvedRate,
    ),
    accurateResolutionGainCount:
      tuned.accurateAutoResolvedCount - baseline.accurateAutoResolvedCount,
    accurateResolutionGainPctPoints: roundPctPoints(
      tuned.accurateAutoResolvedRate - baseline.accurateAutoResolvedRate,
    ),
    falsePositiveReductionCount:
      baseline.falsePositiveCount - tuned.falsePositiveCount,
    breakdownByIntent,
    itemTraces: traces,
  };
}

export function runFullEvaluation(nowIso?: string): EvalReport {
  const generatedAt = resolveEvalTimestamp(nowIso);
  const utteranceEval = evaluateUtterances(generatedAt);
  const { report: abExperiment, runsA, runsB } = runABExperiment(generatedAt);
  const funnelAndFailures = buildFunnelAndFailures(runsA, runsB, generatedAt);
  const workload30 = evaluateWorkload30(generatedAt);

  return {
    schemaVersion: '1.0.0',
    metadata: {
      projectName: 'ankey-chat-ops',
      buildPeriod: '2026-11-30 ~ 2026-12-01',
      provenanceNotice:
        '본 리포트는 2026-11-30 ~ 2026-12-01 기간 중 ANKEY AX 면접 대비를 위해 지원 후 자소서("엔키했던 순간")의 챗봇 문제 해결 구조·수치·개선 루프를 프로젝트 내부 TypeScript 엔진 실행으로 재현·검증한 실측 결과입니다. 과거 운영 원시 로그나 외부 API 호출은 포함하지 않습니다.',
      generatedAt,
    },
    utteranceEval,
    abExperiment,
    funnelAndFailures,
    workload30,
  };
}
