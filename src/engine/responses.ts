import {
  ENTRY_QUICK_REPLIES,
  MENU_RESET_COPY,
  RESPONSE_CATALOG,
  TONE_GUIDES,
  WELCOME_COPY,
} from '../data/intents';
import type {
  IntentId,
  PromptVariant,
  QuickReplyChip,
  ToneGuide,
  ToneMode,
} from './types';

export interface RenderResponseParams {
  intent: IntentId;
  toneMode: ToneMode;
  promptVariant: PromptVariant;
}

export interface RenderedResponse {
  text: string;
  quickReplies: QuickReplyChip[];
  toneMode: ToneMode;
  promptVariant: PromptVariant;
}

export function getEntryQuickReplies(): QuickReplyChip[] {
  return ENTRY_QUICK_REPLIES.map((chip) => ({ ...chip }));
}

export function renderBotResponse(params: RenderResponseParams): RenderedResponse {
  const intentCatalog = RESPONSE_CATALOG[params.intent] ?? RESPONSE_CATALOG.fallback;
  const template = intentCatalog[params.toneMode][params.promptVariant];
  return {
    text: template.text,
    quickReplies: template.quickReplies.map((chip) => ({ ...chip })),
    toneMode: params.toneMode,
    promptVariant: params.promptVariant,
  };
}

export function renderWelcomeMessage(
  toneMode: ToneMode,
  promptVariant: PromptVariant,
): RenderedResponse {
  return {
    text: WELCOME_COPY[toneMode][promptVariant],
    quickReplies: getEntryQuickReplies(),
    toneMode,
    promptVariant,
  };
}

export function renderMenuResetMessage(
  toneMode: ToneMode,
  promptVariant: PromptVariant,
): RenderedResponse {
  return {
    text: MENU_RESET_COPY[toneMode],
    quickReplies: getEntryQuickReplies(),
    toneMode,
    promptVariant,
  };
}

export function getToneGuide(toneMode: ToneMode): ToneGuide {
  const guide = TONE_GUIDES[toneMode];
  return {
    ...guide,
    sentenceEndings: [...guide.sentenceEndings],
    negativeRules: [...guide.negativeRules],
  };
}

export function listToneGuides(): ToneGuide[] {
  return [getToneGuide('v1_stiff'), getToneGuide('v2_mascot')];
}

export { TONE_GUIDES, ENTRY_QUICK_REPLIES };
