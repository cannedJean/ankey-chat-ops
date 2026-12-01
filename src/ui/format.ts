import type { FailureType, FunnelStage, IntentId } from '../engine/types';

/** 0..1 ratio → "39.6%" (same rounding as the CLI report). */
export function pct(rate: number): string {
  const safe = Number.isFinite(rate) ? rate : 0;
  return `${(safe * 100).toFixed(1)}%`;
}

/** Percentage-point delta → "+54.2%p". */
export function pctPoints(points: number): string {
  const safe = Number.isFinite(points) ? points : 0;
  const sign = safe > 0 ? '+' : safe < 0 ? '−' : '±';
  return `${sign}${Math.abs(safe).toFixed(1)}%p`;
}

export function signedCount(delta: number, unit = '건'): string {
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
  return `${sign}${Math.abs(delta)}${unit}`;
}

export const INTENT_LABELS: Record<IntentId, string> = {
  schedule: '일정',
  fee: '활동비',
  eligibility: '지원자격',
  interview_tips: '면접 기출',
  apply_link: '지원서 링크',
  fallback: '운영진 전달',
};

export function intentLabel(intent: IntentId): string {
  return INTENT_LABELS[intent];
}

export const FUNNEL_STAGE_LABELS: Record<FunnelStage, string> = {
  entry: '진입',
  core_intent: '핵심 의도 응답',
  followup_hook: '꼬리물기 유도',
  cta_completed: '다음 행동 전환',
  fallback_handoff: '운영진 전달',
};

export const FAILURE_TYPE_LABELS: Record<FailureType, string> = {
  missed_colloquial: '구어체 미인식',
  typo_or_spacing: '오타·띄어쓰기',
  negation_conflict: '제외 구문 충돌',
  substring_false_positive: '부분문자열 오탐',
  out_of_scope_general: '범위 외 문의',
  out_of_scope_gibberish: '무의미 입력',
  low_confidence: '저신뢰도',
};
