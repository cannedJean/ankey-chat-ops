import { MessageCircle, ShieldCheck } from 'lucide-react';
import { useCallback } from 'react';
import { getToneGuide } from './engine/responses';
import { exportSessionLogs } from './engine/chatbot';
import { ChatPane } from './ui/components/ChatPane';
import { ControlBar } from './ui/components/ControlBar';
import { OperatorQueue } from './ui/components/OperatorQueue';
import { Dashboard } from './ui/components/dashboard/Dashboard';
import { downloadTextFile } from './ui/download';
import { useChatSession } from './ui/useChatSession';

function HonestyBanner() {
  return (
    <aside
      data-testid="honesty-banner"
      aria-label="제작 기간 및 데이터 출처 고지"
      className="flex items-start gap-3 rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-sm leading-relaxed"
    >
      <ShieldCheck size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-ink" />
      <p className="min-w-0">
        <strong>정직성 고지 · 제작·검증 기간 2026-11-30 ~ 2026-12-01.</strong> 이 페이지는 ANKEY AX 지원 후 면접 대비를
        위해 자기소개서에 쓴 챗봇 문제 해결 구조를 재현한 쇼케이스입니다. 모든 수치는 이 저장소의 TypeScript 엔진을
        브라우저에서 직접 실행한 시뮬레이션 결과이며, 과거 운영 원시 로그나 외부 API는 사용하지 않았습니다.
      </p>
    </aside>
  );
}

export default function App() {
  const chat = useChatSession();
  const { session, settings } = chat;
  const toneGuide = getToneGuide(settings.toneMode);

  const handleExport = useCallback(
    (format: 'json' | 'csv') => {
      const content = exportSessionLogs(session, format, new Date().toISOString());
      if (format === 'json') {
        downloadTextFile('ankey-chat-ops-session-logs.json', content, 'application/json');
      } else {
        // BOM so spreadsheet apps open Korean text correctly.
        downloadTextFile('ankey-chat-ops-session-logs.csv', `﻿${content}`, 'text/csv');
      }
    },
    [session],
  );

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:py-10">
      <header className="flex flex-col gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-widest text-accent uppercase">ankey-chat-ops</p>
          <h1 className="mt-1 text-2xl leading-tight font-extrabold sm:text-3xl">
            동아리 모집 안내 챗봇, 운영하며 숫자로 개선하기
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">
            왼쪽 실험실에서 지식 모드·말투·안내 문구를 바꿔 가며 직접 대화해 보고, 오른쪽 대시보드에서 같은 엔진으로 측정한
            인식률·A/B 실험·퍼널·운영 절감 효과를 확인하세요.
          </p>
        </div>
        <HonestyBanner />
      </header>

      <main className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <section aria-labelledby="lab-title" className="flex min-w-0 flex-col gap-4">
          <div className="rounded-2xl border border-ink/10 bg-white p-4">
            <h2 id="lab-title" className="mb-3 flex items-center gap-1.5 text-base font-bold">
              <MessageCircle size={18} aria-hidden="true" className="text-accent" />
              실시간 채팅 실험실
            </h2>
            <ControlBar settings={settings} onChange={chat.updateSettings} />
            <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">{toneGuide.personaName}</span> — {toneGuide.summary} · 이모티콘{' '}
              {toneGuide.emoticonPolicy}
            </p>
          </div>

          <ChatPane
            turns={session.turns}
            quickReplies={chat.quickReplies}
            onSend={chat.send}
            onQuickReply={chat.sendQuickReply}
          />

          <OperatorQueue items={session.operatorQueue} onReview={chat.markReviewed} />
        </section>

        <section aria-labelledby="dashboard-title" className="min-w-0">
          <h2 id="dashboard-title" className="mb-3 text-base font-bold">
            정량 검증 대시보드
            <span className="ml-2 text-xs font-normal text-ink-soft">
              npm run eval과 같은 엔진 함수를 브라우저에서 재실행
            </span>
          </h2>
          <Dashboard session={session} knowledgeMode={settings.knowledgeMode} onExport={handleExport} />
        </section>
      </main>

      <footer className="border-t border-ink/10 pt-4 text-xs text-ink-soft">
        제작·검증 기간 2026-11-30 ~ 2026-12-01 · 외부 API·외부 폰트 없이 로컬 엔진만으로 동작합니다.
      </footer>
    </div>
  );
}
