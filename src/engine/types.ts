export type IntentId =
  | 'schedule'
  | 'fee'
  | 'eligibility'
  | 'interview_tips'
  | 'apply_link'
  | 'fallback';

export type CoreIntentId = 'schedule' | 'fee' | 'eligibility';

export type KnowledgeMode = 'baseline' | 'tuned';

export type ToneMode = 'v1_stiff' | 'v2_mascot';

export type PromptVariant = 'variant_a_dry' | 'variant_b_hook';

export type FunnelStage =
  | 'entry'
  | 'core_intent'
  | 'followup_hook'
  | 'cta_completed'
  | 'fallback_handoff';

export interface QuickReplyChip {
  id: string;
  label: string;
  payload: string;
  intentHint?: IntentId;
}

export interface OperatorQueueItem {
  id: string;
  timestamp: string;
  userQuery: string;
  normalizedQuery: string;
  knowledgeMode: KnowledgeMode;
  reason: string;
  status: 'pending' | 'reviewed';
  suggestedIntent?: IntentId;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'bot';
  text: string;
  inputType: 'button' | 'text';
  intent: IntentId;
  confidence: number;
  matchedRule?: string;
  toneMode: ToneMode;
  knowledgeMode: KnowledgeMode;
  promptVariant: PromptVariant;
  funnelStage: FunnelStage;
  quickReplies: QuickReplyChip[];
  timestamp: string;
}

export interface ChatSessionState {
  turns: ChatTurn[];
  operatorQueue: OperatorQueueItem[];
  currentStage: FunnelStage | string;
  lastIntent?: IntentId;
}

export interface ProcessUserTurnInput {
  text: string;
  inputType: 'button' | 'text';
  payloadIntent?: IntentId;
  knowledgeMode: KnowledgeMode;
  toneMode: ToneMode;
  promptVariant: PromptVariant;
  nowIso?: string;
}

export type ProcessTurnInput = ProcessUserTurnInput;

export interface ClassifyResult {
  intent: IntentId;
  confidence: number;
  matchedRule: string;
  entities: string[];
  reason: string;
}

export interface ToneGuide {
  mode: ToneMode;
  label: string;
  personaName: string;
  summary: string;
  sentenceEndings: string[];
  emoticonPolicy: string;
  negativeRules: string[];
}

export interface ResponseTemplate {
  text: string;
  quickReplies: readonly QuickReplyChip[];
}

export type ResponseCatalog = Record<
  IntentId,
  Record<ToneMode, Record<PromptVariant, ResponseTemplate>>
>;

export interface MetricProvenance {
  sampleSize: number;
  conditions: string;
  datasetLabel: string;
  generatedAt: string;
}

export type UtteranceCategory =
  | 'core_colloquial'
  | 'entity_synonym'
  | 'typo_spacing'
  | 'negation_exclusion'
  | 'conditional_eligibility'
  | 'followup_intent'
  | 'oos_substring_trap'
  | 'oos_general'
  | 'oos_gibberish'
  | 'hard_edge_case';

export interface IntentAccuracyBreakdown {
  total: number;
  predicted: number;
  correct: number;
  accuracyRate: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface ModeAccuracySummary {
  correctCount: number;
  totalCount: number;
  accuracyRate: number;
  byIntent: Record<IntentId, IntentAccuracyBreakdown>;
}

export interface UtteranceComparisonRow {
  id: string;
  query: string;
  category: UtteranceCategory;
  expectedIntent: IntentId;
  baselineIntent: IntentId;
  baselineConfidence: number;
  baselineCorrect: boolean;
  baselineReason: string;
  tunedIntent: IntentId;
  tunedConfidence: number;
  tunedCorrect: boolean;
  matchedRule: string;
}

export type FailureType =
  | 'missed_colloquial'
  | 'typo_or_spacing'
  | 'negation_conflict'
  | 'substring_false_positive'
  | 'out_of_scope_general'
  | 'out_of_scope_gibberish'
  | 'low_confidence';

export interface FailedUtteranceRow {
  id: string;
  query: string;
  sourceDataset: 'held_out_corpus' | 'daily_workload_30';
  expectedIntent: IntentId;
  predictedIntent: IntentId;
  baselineOutcome: IntentId;
  tunedOutcome: IntentId;
  resolvedByTuning: boolean;
  operatorQueueLogged: boolean;
  mode: KnowledgeMode;
  confidence: number;
  failureType: FailureType;
  reason: string;
  suggestedFix: string;
}

export interface UtteranceEvalReport extends MetricProvenance {
  baseline: ModeAccuracySummary;
  tuned: ModeAccuracySummary;
  accuracyLiftPctPoints: number;
  improvedCases: UtteranceComparisonRow[];
  regressedCases: UtteranceComparisonRow[];
  remainingFailures: FailedUtteranceRow[];
  allResults: UtteranceComparisonRow[];
}

export interface ABVariantMetrics {
  variant: PromptVariant;
  toneMode: ToneMode;
  label: string;
  sessionsCount: number;
  continuationCount: number;
  continuationRate: number;
  ctaConversionCount: number;
  ctaConversionRate: number;
  interviewTipsConvertedCount: number;
  applyLinkConvertedCount: number;
  avgTurns: number;
  completionRate: number;
}

export interface ABPersonaOutcome {
  id: string;
  personaLabel: string;
  followUpPropensity: 'needs_hook' | 'self_motivated' | 'single_turn_only';
  variantATurns: number;
  variantAContinued: boolean;
  variantACtaCompleted: boolean;
  variantAFinalStage: FunnelStage;
  variantBTurns: number;
  variantBContinued: boolean;
  variantBCtaCompleted: boolean;
  variantBFinalStage: FunnelStage;
}

export interface ABExperimentReport extends MetricProvenance {
  variantA: ABVariantMetrics;
  variantB: ABVariantMetrics;
  continuationLiftPctPoints: number;
  ctaConversionLiftPctPoints: number;
  avgTurnsDelta: number;
  personaOutcomes: ABPersonaOutcome[];
}

export interface FunnelStageMetric {
  stage: FunnelStage;
  label: string;
  count: number;
  rateFromEntry: number;
  dropOffFromPrevCount: number;
  dropOffFromPrevRate: number;
  variantACount: number;
  variantARate: number;
  variantADropOffRate: number;
  variantBCount: number;
  variantBRate: number;
  variantBDropOffRate: number;
}

export interface FunnelAndFailureReport extends MetricProvenance {
  funnelStages: FunnelStageMetric[];
  failedQueries: FailedUtteranceRow[];
  summaryCounts: {
    totalFailureObservations: number;
    resolvedByTuningCount: number;
    remainingActionableCount: number;
    validOosFallbackCount: number;
  };
}

export interface WorkloadModeSummary {
  autoResolvedCount: number;
  autoResolvedRate: number;
  accurateAutoResolvedCount: number;
  accurateAutoResolvedRate: number;
  falsePositiveCount: number;
  buttonResolvedCount: number;
  textAutoResolvedCount: number;
  operatorEscalatedCount: number;
  operatorEscalationRate: number;
}

export interface WorkloadIntentBreakdown {
  intent: IntentId;
  count: number;
  shareRate: number;
  baselineAutoCount: number;
  tunedAutoCount: number;
}

export interface WorkloadItemTrace {
  id: string;
  bucket: 'core_3_intents' | 'long_tail_or_oos';
  inputType: 'button' | 'text';
  query: string;
  expectedIntent: IntentId;
  baselineIntent: IntentId;
  baselineEscalated: boolean;
  tunedIntent: IntentId;
  tunedEscalated: boolean;
}

export interface WorkloadDeflectionReport extends MetricProvenance {
  dailyVolume: number;
  coreIntentShareRate: number;
  baseline: WorkloadModeSummary;
  tuned: WorkloadModeSummary;
  deflectionGainCount: number;
  deflectionGainPctPoints: number;
  accurateResolutionGainCount: number;
  accurateResolutionGainPctPoints: number;
  falsePositiveReductionCount: number;
  breakdownByIntent: WorkloadIntentBreakdown[];
  itemTraces: WorkloadItemTrace[];
}

export interface EvalReport {
  schemaVersion: '1.0.0';
  metadata: {
    projectName: 'ankey-chat-ops';
    buildPeriod: '2026-11-30 ~ 2026-12-01';
    provenanceNotice: string;
    generatedAt: string;
  };
  utteranceEval: UtteranceEvalReport;
  abExperiment: ABExperimentReport;
  funnelAndFailures: FunnelAndFailureReport;
  workload30: WorkloadDeflectionReport;
}
