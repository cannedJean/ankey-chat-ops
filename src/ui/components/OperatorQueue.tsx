import { CheckCircle2, Inbox } from 'lucide-react';
import type { OperatorQueueItem } from '../../engine/types';
import { intentLabel } from '../format';

interface OperatorQueueProps {
  items: OperatorQueueItem[];
  onReview: (itemId: string) => void;
}

export function OperatorQueue({ items, onReview }: OperatorQueueProps) {
  const pending = items.filter((item) => item.status === 'pending').length;

  return (
    <section
      data-testid="operator-queue"
      aria-labelledby="operator-queue-title"
      className="rounded-2xl border border-ink/10 bg-white p-4"
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <h3 id="operator-queue-title" className="flex items-center gap-1.5 text-sm font-bold">
          <Inbox size={16} aria-hidden="true" className="text-rose" />
          운영진 전달 큐
        </h3>
        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-[11px] text-ink-soft">
          대기 {pending} · 전체 {items.length}
        </span>
      </header>

      {items.length === 0 ? (
        <p className="rounded-xl bg-paper px-3 py-4 text-center text-xs text-ink-soft">
          봇이 답하지 못한 질문이 여기에 쌓여요. 운영진이 검수해 FAQ 보완 후보로 활용합니다.
        </p>
      ) : (
        <ol className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {items.map((item) => {
            const reviewed = item.status === 'reviewed';
            return (
              <li
                key={item.id}
                data-testid="operator-queue-item"
                className={`rounded-xl border px-3 py-2 ${
                  reviewed ? 'border-mint/30 bg-mint-soft/60' : 'border-rose/25 bg-rose-soft/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{item.userQuery}</p>
                  <button
                    type="button"
                    onClick={() => onReview(item.id)}
                    disabled={reviewed}
                    className="flex shrink-0 items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-ink shadow-sm disabled:bg-transparent disabled:text-mint disabled:shadow-none"
                  >
                    <CheckCircle2 size={12} aria-hidden="true" />
                    {reviewed ? '검수됨' : '검수 완료'}
                  </button>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-ink-soft [overflow-wrap:anywhere]">
                  {item.knowledgeMode === 'baseline' ? '개선 전 모드' : '개선 후 모드'} · {item.reason}
                  {item.suggestedIntent ? ` · 개선 후 엔진 제안: ${intentLabel(item.suggestedIntent)}` : ''}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
