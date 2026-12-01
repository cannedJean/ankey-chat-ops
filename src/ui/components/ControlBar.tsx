import type { KnowledgeMode, PromptVariant, ToneMode } from '../../engine/types';
import type { LabSettings } from '../useChatSession';

interface ToggleOption<T extends string> {
  value: T;
  label: string;
  hint: string;
  testId: string;
}

interface SegmentedToggleProps<T extends string> {
  legend: string;
  value: T;
  options: readonly ToggleOption<T>[];
  onChange: (value: T) => void;
}

function SegmentedToggle<T extends string>({ legend, value, options, onChange }: SegmentedToggleProps<T>) {
  return (
    <div role="group" aria-label={legend} className="flex min-w-0 items-center gap-3 @2xl:block">
      <p className="w-16 shrink-0 text-[11px] font-semibold tracking-wide text-ink-soft uppercase @2xl:mb-1.5 @2xl:w-auto">
        {legend}
      </p>
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-1 rounded-xl bg-ink/5 p-1">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              data-testid={option.testId}
              aria-pressed={active}
              title={option.hint}
              onClick={() => onChange(option.value)}
              className={`min-w-0 rounded-lg px-2 py-1.5 text-left text-xs leading-tight transition-colors ${
                active ? 'bg-white font-semibold text-ink shadow-sm' : 'text-ink-soft hover:bg-white/60'
              }`}
            >
              <span className="block truncate">{option.label}</span>
              <span className="block truncate text-[10px] font-normal text-ink-soft/80">{option.hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const KNOWLEDGE_OPTIONS: readonly ToggleOption<KnowledgeMode>[] = [
  { value: 'baseline', label: '개선 전', hint: '초기 키워드', testId: 'toggle-knowledge-baseline' },
  { value: 'tuned', label: '개선 후', hint: '40+ 발화·엔티티', testId: 'toggle-knowledge-tuned' },
];

const TONE_OPTIONS: readonly ToggleOption<ToneMode>[] = [
  { value: 'v1_stiff', label: 'v1 안내문', hint: '격식체·단답', testId: 'toggle-tone-v1' },
  { value: 'v2_mascot', label: 'v2 마스코트', hint: '구어체·공감', testId: 'toggle-tone-v2' },
];

const VARIANT_OPTIONS: readonly ToggleOption<PromptVariant>[] = [
  { value: 'variant_a_dry', label: 'A안 단답', hint: '유도 없음', testId: 'toggle-ab-a' },
  { value: 'variant_b_hook', label: 'B안 꼬리물기', hint: '후속 칩 유도', testId: 'toggle-ab-b' },
];

interface ControlBarProps {
  settings: LabSettings;
  onChange: (patch: Partial<LabSettings>) => void;
}

export function ControlBar({ settings, onChange }: ControlBarProps) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-3 @2xl:gap-3">
      <SegmentedToggle
        legend="지식 모드"
        value={settings.knowledgeMode}
        options={KNOWLEDGE_OPTIONS}
        onChange={(knowledgeMode) => onChange({ knowledgeMode })}
      />
      <SegmentedToggle
        legend="말투 가이드"
        value={settings.toneMode}
        options={TONE_OPTIONS}
        onChange={(toneMode) => onChange({ toneMode })}
      />
      <SegmentedToggle
        legend="안내 문구"
        value={settings.promptVariant}
        options={VARIANT_OPTIONS}
        onChange={(promptVariant) => onChange({ promptVariant })}
      />
      </div>
    </div>
  );
}
