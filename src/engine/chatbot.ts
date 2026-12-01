import { SHOWCASE_BOT_NAME } from '../data/intents';
import { classifyIntent } from './classifier';
import {
  getEntryQuickReplies,
  renderBotResponse,
  renderMenuResetMessage,
  renderWelcomeMessage,
} from './responses';
import { normalizeKorean } from './tokenizer';
import type {
  ChatSessionState,
  ChatTurn,
  FunnelStage,
  IntentId,
  KnowledgeMode,
  OperatorQueueItem,
  ProcessUserTurnInput,
  PromptVariant,
  QuickReplyChip,
  ToneMode,
} from './types';

const INTENT_LABELS: Record<IntentId, string> = {
  schedule: '일정 안내',
  fee: '활동비 안내',
  eligibility: '지원자격 안내',
  interview_tips: '작년 기출 질문 보기',
  apply_link: '지원서 작성 링크 보기',
  fallback: '문의',
};

function isValidIntentId(value: unknown): value is IntentId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(INTENT_LABELS, value);
}

const MENU_RESET_COMMANDS = new Set([
  '다른 질문하기',
  '처음으로',
  '처음으로 돌아가기',
  '메뉴',
  '메뉴 보기',
]);

export function resolveFunnelStage(
  intent: IntentId,
  promptVariant: PromptVariant = 'variant_b_hook',
): FunnelStage {
  switch (intent) {
    case 'schedule':
    case 'fee':
    case 'eligibility':
      return promptVariant === 'variant_b_hook' ? 'followup_hook' : 'core_intent';
    case 'interview_tips':
      return 'followup_hook';
    case 'apply_link':
      return 'cta_completed';
    case 'fallback':
      return 'fallback_handoff';
  }
}

export function getWelcomeTurn(
  toneMode: ToneMode,
  promptVariant: PromptVariant,
  knowledgeMode: KnowledgeMode = 'tuned',
  nowIso?: string,
): ChatTurn {
  const rendered = renderWelcomeMessage(toneMode, promptVariant);
  return {
    id: 'turn-0-welcome',
    role: 'bot',
    text: rendered.text,
    inputType: 'button',
    intent: 'schedule',
    confidence: 1,
    matchedRule: 'entry_welcome',
    toneMode,
    knowledgeMode,
    promptVariant,
    funnelStage: 'entry',
    quickReplies: rendered.quickReplies,
    timestamp: nowIso ?? new Date().toISOString(),
  };
}

export function getActiveQuickReplies(state: ChatSessionState): QuickReplyChip[] {
  for (let i = state.turns.length - 1; i >= 0; i--) {
    const turn = state.turns[i];
    if (turn && turn.role === 'bot' && turn.quickReplies.length > 0) {
      return turn.quickReplies.map((chip) => ({ ...chip }));
    }
  }
  return getEntryQuickReplies();
}

export function createInitialState(options?: {
  includeWelcomeTurn?: boolean;
  toneMode?: ToneMode;
  knowledgeMode?: KnowledgeMode;
  promptVariant?: PromptVariant;
  nowIso?: string;
}): ChatSessionState {
  if (options?.includeWelcomeTurn) {
    const welcome = getWelcomeTurn(
      options.toneMode ?? 'v2_mascot',
      options.promptVariant ?? 'variant_b_hook',
      options.knowledgeMode ?? 'tuned',
      options.nowIso,
    );
    return {
      turns: [welcome],
      operatorQueue: [],
      currentStage: 'entry',
      lastIntent: undefined,
    };
  }

  return {
    turns: [],
    operatorQueue: [],
    currentStage: 'entry',
    lastIntent: undefined,
  };
}

export function processUserTurn(
  state: ChatSessionState,
  input: ProcessUserTurnInput,
): ChatSessionState {
  const cleanedText = input.text.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');
  const trimmed = cleanedText.trim();
  const validPayloadIntent = isValidIntentId(input.payloadIntent) ? input.payloadIntent : undefined;

  if (trimmed.length === 0 && !validPayloadIntent) {
    return state;
  }

  const displayText =
    trimmed.length > 0 ? trimmed : INTENT_LABELS[validPayloadIntent ?? 'fallback'];
  const timestamp = input.nowIso ?? new Date().toISOString();

  if (!validPayloadIntent && MENU_RESET_COMMANDS.has(displayText)) {
    const renderedReset = renderMenuResetMessage(input.toneMode, input.promptVariant);
    const userTurn: ChatTurn = {
      id: `turn-${state.turns.length + 1}-user`,
      role: 'user',
      text: displayText,
      inputType: input.inputType,
      intent: state.lastIntent ?? 'schedule',
      confidence: 1,
      matchedRule: 'menu_reset',
      toneMode: input.toneMode,
      knowledgeMode: input.knowledgeMode,
      promptVariant: input.promptVariant,
      funnelStage: 'entry',
      quickReplies: [],
      timestamp,
    };
    const botTurn: ChatTurn = {
      id: `turn-${state.turns.length + 2}-bot`,
      role: 'bot',
      text: renderedReset.text,
      inputType: input.inputType,
      intent: state.lastIntent ?? 'schedule',
      confidence: 1,
      matchedRule: 'menu_reset',
      toneMode: input.toneMode,
      knowledgeMode: input.knowledgeMode,
      promptVariant: input.promptVariant,
      funnelStage: 'entry',
      quickReplies: renderedReset.quickReplies,
      timestamp,
    };

    return {
      turns: [...state.turns, userTurn, botTurn],
      operatorQueue: [...state.operatorQueue],
      currentStage: 'entry',
      lastIntent: state.lastIntent,
    };
  }

  let intent: IntentId;
  let confidence: number;
  let matchedRule: string;
  let reason: string;

  if (input.inputType === 'button' && validPayloadIntent) {
    intent = validPayloadIntent;
    confidence = 1;
    matchedRule = `quick_reply_block:${validPayloadIntent}`;
    reason = '바로연결 버튼 블록 직접 호출';
  } else {
    const classified = classifyIntent(displayText, input.knowledgeMode);
    intent = classified.intent;
    confidence = classified.confidence;
    matchedRule = classified.matchedRule;
    reason = classified.reason;
  }

  const funnelStage = resolveFunnelStage(intent, input.promptVariant);
  const rendered = renderBotResponse({
    intent,
    toneMode: input.toneMode,
    promptVariant: input.promptVariant,
  });

  const nextOperatorQueue = [...state.operatorQueue];
  if (intent === 'fallback') {
    const normalizedQuery = normalizeKorean(displayText);
    let suggestedIntent: IntentId | undefined;
    if (input.knowledgeMode === 'baseline') {
      const tunedPeek = classifyIntent(displayText, 'tuned');
      if (tunedPeek.intent !== 'fallback') {
        suggestedIntent = tunedPeek.intent;
      }
    }
    const queueItem: OperatorQueueItem = {
      id: `oq-${nextOperatorQueue.length + 1}`,
      timestamp,
      userQuery: displayText,
      normalizedQuery,
      knowledgeMode: input.knowledgeMode,
      reason: reason || 'confidence_below_threshold',
      status: 'pending',
      ...(suggestedIntent ? { suggestedIntent } : {}),
    };
    nextOperatorQueue.push(queueItem);
  }

  const userTurn: ChatTurn = {
    id: `turn-${state.turns.length + 1}-user`,
    role: 'user',
    text: displayText,
    inputType: input.inputType,
    intent,
    confidence,
    matchedRule,
    toneMode: input.toneMode,
    knowledgeMode: input.knowledgeMode,
    promptVariant: input.promptVariant,
    funnelStage,
    quickReplies: [],
    timestamp,
  };

  const botTurn: ChatTurn = {
    id: `turn-${state.turns.length + 2}-bot`,
    role: 'bot',
    text: rendered.text,
    inputType: input.inputType,
    intent,
    confidence,
    matchedRule,
    toneMode: input.toneMode,
    knowledgeMode: input.knowledgeMode,
    promptVariant: input.promptVariant,
    funnelStage,
    quickReplies: rendered.quickReplies,
    timestamp,
  };

  return {
    turns: [...state.turns, userTurn, botTurn],
    operatorQueue: nextOperatorQueue,
    currentStage: funnelStage,
    lastIntent: intent,
  };
}

export function markOperatorItemReviewed(
  state: ChatSessionState,
  itemId: string,
  suggestedIntent?: IntentId,
): ChatSessionState {
  return {
    ...state,
    operatorQueue: state.operatorQueue.map((item) => {
      if (item.id !== itemId) return item;
      return {
        ...item,
        status: 'reviewed',
        ...(suggestedIntent ? { suggestedIntent } : {}),
      };
    }),
  };
}

function escapeCsvField(value: string | number | undefined | null): string {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSessionLogs(
  state: ChatSessionState,
  format: 'json' | 'csv',
  exportedAt?: string,
): string {
  const lastTurn = state.turns[state.turns.length - 1];
  const resolvedExportedAt =
    exportedAt ?? lastTurn?.timestamp ?? '2026-11-30T00:00:00.000Z';

  if (format === 'json') {
    return JSON.stringify(
      {
        schemaVersion: '1.0.0',
        showcase: SHOWCASE_BOT_NAME,
        buildPeriod: '2026-11-30 ~ 2026-12-01',
        exportedAt: resolvedExportedAt,
        currentStage: state.currentStage,
        totalTurns: state.turns.length,
        operatorQueueCount: state.operatorQueue.length,
        turns: state.turns,
        operatorQueue: state.operatorQueue,
      },
      null,
      2,
    );
  }

  const header = [
    'turn_id',
    'timestamp',
    'role',
    'input_type',
    'intent',
    'confidence',
    'matched_rule',
    'tone_mode',
    'knowledge_mode',
    'prompt_variant',
    'funnel_stage',
    'text',
    'quick_reply_labels',
  ].join(',');

  const rows = state.turns.map((turn) => {
    const quickReplyLabels = turn.quickReplies.map((q) => q.label).join(' | ');
    return [
      escapeCsvField(turn.id),
      escapeCsvField(turn.timestamp),
      escapeCsvField(turn.role),
      escapeCsvField(turn.inputType),
      escapeCsvField(turn.intent),
      escapeCsvField(turn.confidence),
      escapeCsvField(turn.matchedRule ?? ''),
      escapeCsvField(turn.toneMode),
      escapeCsvField(turn.knowledgeMode),
      escapeCsvField(turn.promptVariant),
      escapeCsvField(turn.funnelStage),
      escapeCsvField(turn.text),
      escapeCsvField(quickReplyLabels),
    ].join(',');
  });

  return [header, ...rows].join('\r\n');
}
