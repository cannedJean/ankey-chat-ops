import { Bot, Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatTurn, QuickReplyChip } from '../../engine/types';
import { FUNNEL_STAGE_LABELS, intentLabel } from '../format';

interface ChatPaneProps {
  turns: ChatTurn[];
  quickReplies: QuickReplyChip[];
  onSend: (text: string) => void;
  onQuickReply: (chip: QuickReplyChip) => void;
}

function TurnTrace({ turn }: { turn: ChatTurn }) {
  if (turn.matchedRule === 'entry_welcome') return null;
  if (turn.matchedRule === 'menu_reset') {
    return <p className="mt-1 text-[10px] text-ink-soft/80">메뉴 다시 보기 · {FUNNEL_STAGE_LABELS.entry}</p>;
  }
  return (
    <p className="mt-1 text-[10px] leading-snug text-ink-soft/80 [overflow-wrap:anywhere]">
      {intentLabel(turn.intent)} · 신뢰도 {turn.confidence.toFixed(2)} · {FUNNEL_STAGE_LABELS[turn.funnelStage]}
      <span className="hidden sm:inline"> · {turn.matchedRule}</span>
    </p>
  );
}

function MessageBubble({ turn }: { turn: ChatTurn }) {
  if (turn.role === 'user') {
    return (
      <li className="flex justify-end">
        <div
          data-testid="chat-message-user"
          className="max-w-[85%] rounded-2xl rounded-tr-sm bg-bubble-user px-3.5 py-2 text-sm whitespace-pre-wrap text-ink shadow-sm [overflow-wrap:anywhere]"
        >
          {turn.text}
        </div>
      </li>
    );
  }

  const isFallback = turn.intent === 'fallback' && turn.matchedRule !== 'entry_welcome';
  return (
    <li className="flex items-start gap-2">
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-ink text-accent"
      >
        <Bot size={16} />
      </span>
      <div className="min-w-0 max-w-[85%]">
        <div
          data-testid="chat-message-bot"
          className={`rounded-2xl rounded-tl-sm px-3.5 py-2 text-sm whitespace-pre-wrap shadow-sm [overflow-wrap:anywhere] ${
            isFallback ? 'bg-rose-soft text-ink' : 'bg-white text-ink'
          }`}
        >
          {turn.text}
        </div>
        <TurnTrace turn={turn} />
      </div>
    </li>
  );
}

export function ChatPane({ turns, quickReplies, onSend, onQuickReply }: ChatPaneProps) {
  const [draft, setDraft] = useState('');
  const composingRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns.length]);

  const submit = () => {
    if (draft.trim().length === 0) {
      setDraft('');
      return;
    }
    onSend(draft);
    setDraft('');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    // Enter is handled here (not via implicit form submission) so the IME guard is authoritative.
    event.preventDefault();
    const composing =
      composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229;
    if (composing) return;
    submit();
  };

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-ink/10 bg-chat-bg/60">
      <div
        ref={scrollRef}
        data-testid="chat-messages"
        role="log"
        aria-live="polite"
        aria-label="챗봇 대화 기록"
        className="h-[min(56vh,460px)] overflow-y-auto overscroll-contain px-3 py-4 sm:px-4"
      >
        <ol className="flex flex-col gap-3">
          {turns.map((turn) => (
            <MessageBubble key={turn.id} turn={turn} />
          ))}
        </ol>
      </div>

      <div className="border-t border-ink/10 bg-white/80 px-3 py-3 sm:px-4">
        <div
          data-testid="quick-replies"
          role="group"
          aria-label="바로연결 버튼"
          className="mb-2.5 flex min-h-8 flex-wrap gap-1.5"
        >
          {quickReplies.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => onQuickReply(chip)}
              className="rounded-full border border-ink/15 bg-white px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-accent hover:bg-accent-soft"
            >
              {chip.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            data-testid="chat-input"
            aria-label="질문 입력"
            type="text"
            autoComplete="off"
            enterKeyHint="send"
            value={draft}
            placeholder="예) 돈 내야 하나요? · 비전공자도 지원 가능한가요?"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onCompositionEnd={() => {
              composingRef.current = false;
            }}
            className="min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm placeholder:text-ink-soft/60 focus:border-ink/40 focus:outline-none"
          />
          <button
            type="submit"
            data-testid="chat-send"
            aria-label="전송"
            disabled={draft.trim().length === 0}
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink text-white transition-opacity disabled:opacity-35"
          >
            <Send size={16} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
