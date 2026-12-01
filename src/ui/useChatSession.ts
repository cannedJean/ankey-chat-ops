import { useCallback, useState } from 'react';
import {
  createInitialState,
  getActiveQuickReplies,
  getWelcomeTurn,
  markOperatorItemReviewed,
  processUserTurn,
} from '../engine/chatbot';
import type {
  ChatSessionState,
  IntentId,
  KnowledgeMode,
  PromptVariant,
  QuickReplyChip,
  ToneMode,
} from '../engine/types';

export interface LabSettings {
  knowledgeMode: KnowledgeMode;
  toneMode: ToneMode;
  promptVariant: PromptVariant;
}

/** Default lab state = the "after" configuration shown to interviewers first. */
export const DEFAULT_SETTINGS: LabSettings = {
  knowledgeMode: 'tuned',
  toneMode: 'v2_mascot',
  promptVariant: 'variant_b_hook',
};

interface LabState {
  settings: LabSettings;
  session: ChatSessionState;
}

function createLabState(settings: LabSettings): LabState {
  return {
    settings,
    session: createInitialState({ includeWelcomeTurn: true, ...settings }),
  };
}

function hasUserTurns(session: ChatSessionState): boolean {
  return session.turns.some((turn) => turn.role === 'user');
}

export function useChatSession() {
  const [state, setState] = useState<LabState>(() => createLabState(DEFAULT_SETTINGS));

  const updateSettings = useCallback((patch: Partial<LabSettings>) => {
    setState((prev) => {
      const settings = { ...prev.settings, ...patch };
      if (hasUserTurns(prev.session)) {
        // Mid-conversation: new settings apply from the next turn only.
        return { ...prev, settings };
      }
      // Empty session: re-render the welcome message in the newly selected tone/variant.
      return {
        settings,
        session: {
          ...prev.session,
          turns: [
            getWelcomeTurn(settings.toneMode, settings.promptVariant, settings.knowledgeMode),
          ],
        },
      };
    });
  }, []);

  const send = useCallback(
    (text: string, options?: { inputType?: 'button' | 'text'; payloadIntent?: IntentId }) => {
      setState((prev) => ({
        ...prev,
        session: processUserTurn(prev.session, {
          text,
          inputType: options?.inputType ?? 'text',
          payloadIntent: options?.payloadIntent,
          ...prev.settings,
        }),
      }));
    },
    [],
  );

  const sendQuickReply = useCallback(
    (chip: QuickReplyChip) => {
      send(chip.payload, { inputType: 'button', payloadIntent: chip.intentHint });
    },
    [send],
  );

  const markReviewed = useCallback((itemId: string) => {
    setState((prev) => ({ ...prev, session: markOperatorItemReviewed(prev.session, itemId) }));
  }, []);

  return {
    settings: state.settings,
    session: state.session,
    quickReplies: getActiveQuickReplies(state.session),
    updateSettings,
    send,
    sendQuickReply,
    markReviewed,
  };
}
