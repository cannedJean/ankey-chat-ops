import { describe, expect, it } from 'vitest';
import {
  REQUIRED_VERBATIM_FALLBACK,
  REQUIRED_VERBATIM_SCHEDULE_HOOK,
} from '../../src/data/intents';
import {
  createInitialState,
  exportSessionLogs,
  getActiveQuickReplies,
  getWelcomeTurn,
  markOperatorItemReviewed,
  processUserTurn,
} from '../../src/engine/chatbot';
import { renderBotResponse } from '../../src/engine/responses';
import type { IntentId, PromptVariant, ToneMode } from '../../src/engine/types';

describe('chatbot & responses: tone modes, follow-ups, fallback queue & export', () => {
  it('exhaustively differentiates 6x2x2 templates and preserves exact verbatim copy', () => {
    const intents: IntentId[] = [
      'schedule',
      'fee',
      'eligibility',
      'interview_tips',
      'apply_link',
      'fallback',
    ];
    const tones: ToneMode[] = ['v1_stiff', 'v2_mascot'];
    const variants: PromptVariant[] = ['variant_a_dry', 'variant_b_hook'];

    for (const intent of intents) {
      for (const variant of variants) {
        const v1 = renderBotResponse({ intent, toneMode: 'v1_stiff', promptVariant: variant });
        const v2 = renderBotResponse({ intent, toneMode: 'v2_mascot', promptVariant: variant });
        expect(v1.text).not.toBe(v2.text);
      }
      for (const tone of tones) {
        const a = renderBotResponse({ intent, toneMode: tone, promptVariant: 'variant_a_dry' });
        const b = renderBotResponse({ intent, toneMode: tone, promptVariant: 'variant_b_hook' });
        expect(a.text).not.toBe(b.text);
      }
    }

    const mascotScheduleHook = renderBotResponse({
      intent: 'schedule',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
    });
    expect(mascotScheduleHook.text).toContain(REQUIRED_VERBATIM_SCHEDULE_HOOK);

    for (const tone of tones) {
      for (const variant of variants) {
        const fb = renderBotResponse({ intent: 'fallback', toneMode: tone, promptVariant: variant });
        expect(fb.text).toContain(REQUIRED_VERBATIM_FALLBACK);
      }
    }
  });

  it('initializes clean state, exposes 3 core entry quick replies, and routes buttons even in baseline', () => {
    const state = createInitialState();
    expect(state.turns).toHaveLength(0);
    expect(state.operatorQueue).toHaveLength(0);
    expect(state.currentStage).toBe('entry');

    const welcome = getWelcomeTurn('v2_mascot', 'variant_b_hook', 'tuned', '2026-11-30T14:00:00.000Z');
    expect(welcome.funnelStage).toBe('entry');
    expect(welcome.quickReplies.map((q) => q.intentHint)).toEqual([
      'schedule',
      'fee',
      'eligibility',
    ]);

    const entryChips = getActiveQuickReplies(state);
    expect(entryChips).toHaveLength(3);

    const afterBtn = processUserTurn(state, {
      text: '활동비 안내',
      inputType: 'button',
      payloadIntent: 'fee',
      knowledgeMode: 'baseline',
      toneMode: 'v1_stiff',
      promptVariant: 'variant_a_dry',
      nowIso: '2026-11-30T14:01:00.000Z',
    });
    expect(afterBtn.turns).toHaveLength(2);
    expect(afterBtn.turns[1]?.intent).toBe('fee');
    expect(afterBtn.turns[1]?.confidence).toBe(1);
    expect(afterBtn.turns[1]?.funnelStage).toBe('core_intent');
  });

  it('executes multi-turn follow-up flow from schedule -> interview_tips -> apply_link and menu reset', () => {
    const s0 = createInitialState();
    const s1 = processUserTurn(s0, {
      text: '일정 안내',
      inputType: 'button',
      payloadIntent: 'schedule',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: '2026-11-30T14:01:00.000Z',
    });
    const bot1 = s1.turns[1]!;
    expect(bot1.funnelStage).toBe('followup_hook');
    expect(bot1.text).toContain(REQUIRED_VERBATIM_SCHEDULE_HOOK);
    expect(bot1.quickReplies.some((q) => q.intentHint === 'interview_tips')).toBe(true);
    expect(bot1.quickReplies.some((q) => q.intentHint === 'apply_link')).toBe(true);

    const s2 = processUserTurn(s1, {
      text: '작년 기출 질문 보기',
      inputType: 'button',
      payloadIntent: 'interview_tips',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: '2026-11-30T14:02:00.000Z',
    });
    expect(s2.turns[3]?.intent).toBe('interview_tips');
    expect(s2.turns[3]?.funnelStage).toBe('followup_hook');

    const s3 = processUserTurn(s2, {
      text: '지원서 작성 링크 보기',
      inputType: 'button',
      payloadIntent: 'apply_link',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: '2026-11-30T14:03:00.000Z',
    });
    expect(s3.turns[5]?.intent).toBe('apply_link');
    expect(s3.turns[5]?.funnelStage).toBe('cta_completed');

    const s4 = processUserTurn(s3, {
      text: '다른 질문하기',
      inputType: 'button',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: '2026-11-30T14:04:00.000Z',
    });
    expect(s4.currentStage).toBe('entry');
    expect(s4.operatorQueue).toHaveLength(0);
    expect(getActiveQuickReplies(s4).map((q) => q.intentHint)).toEqual([
      'schedule',
      'fee',
      'eligibility',
    ]);
  });

  it('guards empty/whitespace input and records fallback queries in operatorQueue with triage review', () => {
    const s0 = createInitialState();
    const sEmpty = processUserTurn(s0, {
      text: '   \n\t ',
      inputType: 'text',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
    });
    expect(sEmpty).toBe(s0);
    expect(sEmpty.operatorQueue).toHaveLength(0);

    const sZwspOnly = processUserTurn(s0, {
      text: '\u200B\u200D\uFEFF\u00AD ',
      inputType: 'text',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
    });
    expect(sZwspOnly).toBe(s0);
    expect(sZwspOnly.operatorQueue).toHaveLength(0);

    const sUnknownPayloadWithText = processUserTurn(s0, {
      text: '테스트',
      inputType: 'button',
      payloadIntent: 'unknown_intent' as unknown as IntentId,
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: '2026-11-30T14:04:30.000Z',
    });
    expect(sUnknownPayloadWithText.turns[1]?.intent).toBe('fallback');
    expect(sUnknownPayloadWithText.operatorQueue).toHaveLength(1);

    const sUnknownPayloadEmpty = processUserTurn(s0, {
      text: '',
      inputType: 'button',
      payloadIntent: 'unknown_intent' as unknown as IntentId,
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
    });
    expect(sUnknownPayloadEmpty).toBe(s0);

    const sFallback = processUserTurn(s0, {
      text: '동방 위치가 어디예요?',
      inputType: 'text',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: '2026-11-30T14:05:00.000Z',
    });
    const botFb = sFallback.turns[1]!;
    expect(botFb.intent).toBe('fallback');
    expect(botFb.funnelStage).toBe('fallback_handoff');
    expect(botFb.text).toContain(REQUIRED_VERBATIM_FALLBACK);
    expect(botFb.quickReplies.length).toBeGreaterThanOrEqual(3);
    expect(sFallback.operatorQueue).toHaveLength(1);
    expect(sFallback.operatorQueue[0]?.status).toBe('pending');
    expect(sFallback.operatorQueue[0]?.userQuery).toBe('동방 위치가 어디예요?');

    const sReviewed = markOperatorItemReviewed(sFallback, sFallback.operatorQueue[0]!.id);
    expect(sReviewed.operatorQueue[0]?.status).toBe('reviewed');
    expect(sFallback.operatorQueue[0]?.status).toBe('pending');

    // Baseline fallback populates suggestedIntent when tuned recognizes the query
    const sBaseMiss = processUserTurn(s0, {
      text: '돈 내야 하나요?',
      inputType: 'text',
      knowledgeMode: 'baseline',
      toneMode: 'v1_stiff',
      promptVariant: 'variant_a_dry',
      nowIso: '2026-11-30T14:06:00.000Z',
    });
    expect(sBaseMiss.operatorQueue[0]?.suggestedIntent).toBe('fee');
  });

  it('exports valid JSON and RFC-4180 CSV session logs without mutating state', () => {
    const s0 = createInitialState();
    const s1 = processUserTurn(s0, {
      text: '안녕하세요, "회비" 얼마인가요?',
      inputType: 'text',
      knowledgeMode: 'tuned',
      toneMode: 'v2_mascot',
      promptVariant: 'variant_b_hook',
      nowIso: '2026-11-30T14:10:00.000Z',
    });
    expect(s0.turns).toHaveLength(0);

    const jsonStr = exportSessionLogs(s1, 'json', '2026-11-30T14:10:00.000Z');
    const parsed = JSON.parse(jsonStr) as {
      buildPeriod: string;
      totalTurns: number;
      turns: unknown[];
    };
    expect(parsed.buildPeriod).toBe('2026-11-30 ~ 2026-12-01');
    expect(parsed.totalTurns).toBe(2);
    expect(parsed.turns).toHaveLength(2);

    const csvStr = exportSessionLogs(s1, 'csv');
    const lines = csvStr.split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('turn_id,timestamp,role');
    expect(lines[1]).toContain('""회비""');
  });
});
