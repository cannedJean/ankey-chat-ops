import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { runFullEvaluation } from '../../../engine/simulator';
import type { ChatSessionState, KnowledgeMode } from '../../../engine/types';
import { AbExperimentPanel } from './AbExperimentPanel';
import { FunnelFailuresPanel } from './FunnelFailuresPanel';
import { UtteranceEvalPanel } from './UtteranceEvalPanel';
import { Workload30Panel } from './Workload30Panel';

type PanelId = 'panel-utterance-eval' | 'panel-ab-experiment' | 'panel-funnel-failures' | 'panel-workload-30';

const TABS: ReadonlyArray<{ id: PanelId; label: string; short: string }> = [
  { id: 'panel-utterance-eval', label: '40+ 발화 인식률', short: '① 인식률' },
  { id: 'panel-ab-experiment', label: 'A/B 문구 실험', short: '② A/B 실험' },
  { id: 'panel-funnel-failures', label: '퍼널·실패 로그', short: '③ 퍼널·로그' },
  { id: 'panel-workload-30', label: '일 30건 절감 효과', short: '④ 30건 절감' },
];

interface DashboardProps {
  session: ChatSessionState;
  knowledgeMode: KnowledgeMode;
  onExport: (format: 'json' | 'csv') => void;
}

export function Dashboard({ session, knowledgeMode, onExport }: DashboardProps) {
  // Same deterministic engine entry point as `npm run eval` → 1:1 parity with reports/eval-report.json.
  const report = useMemo(() => runFullEvaluation(), []);
  const [active, setActive] = useState<PanelId>('panel-utterance-eval');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (delta === 0) return;
    event.preventDefault();
    const next = (index + delta + TABS.length) % TABS.length;
    const nextTab = TABS[next];
    if (!nextTab) return;
    setActive(nextTab.id);
    tabRefs.current[next]?.focus();
  };

  const panels: Record<PanelId, ReactNode> = {
    'panel-utterance-eval': <UtteranceEvalPanel report={report.utteranceEval} />,
    'panel-ab-experiment': <AbExperimentPanel report={report.abExperiment} />,
    'panel-funnel-failures': (
      <FunnelFailuresPanel
        report={report.funnelAndFailures}
        abSampleSize={report.abExperiment.sampleSize}
        session={session}
        knowledgeMode={knowledgeMode}
        onExport={onExport}
      />
    ),
    'panel-workload-30': <Workload30Panel report={report.workload30} />,
  };

  return (
    <section data-testid="dashboard" aria-label="정량 검증 대시보드" className="min-w-0">
      <div
        role="tablist"
        aria-label="정량 검증 지표"
        className="grid grid-cols-2 gap-1 rounded-2xl bg-ink p-1 sm:grid-cols-4"
      >
        {TABS.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              data-testid={`tab-${tab.id}`}
              aria-controls={tab.id}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`min-w-0 rounded-xl px-2 py-2 text-xs font-semibold transition-colors ${
                selected ? 'bg-accent text-ink' : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="truncate sm:hidden">{tab.short}</span>
              <span className="hidden truncate sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {TABS.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={tab.id}
          data-testid={tab.id}
          aria-labelledby={`tab-${tab.id}`}
          hidden={tab.id !== active}
          className="mt-3 min-w-0 rounded-2xl border border-ink/10 bg-white p-4 sm:p-6"
        >
          {panels[tab.id]}
        </div>
      ))}
    </section>
  );
}
