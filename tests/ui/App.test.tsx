import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../../src/App';
import { REQUIRED_VERBATIM_FALLBACK, REQUIRED_VERBATIM_SCHEDULE_HOOK } from '../../src/data/intents';
import { runFullEvaluation } from '../../src/engine/simulator';

afterEach(() => cleanup());

function userMessages() {
  return screen.queryAllByTestId('chat-message-user');
}

function botMessages() {
  return screen.queryAllByTestId('chat-message-bot');
}

function lastBotText(): string {
  const bots = botMessages();
  return bots[bots.length - 1]?.textContent ?? '';
}

function sendText(text: string) {
  const input = screen.getByTestId('chat-input');
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 });
}

describe('App — live chat lab', () => {
  it('shows the honesty banner with the build period and the 3 core quick replies', () => {
    render(<App />);
    const banner = screen.getByTestId('honesty-banner');
    expect(banner).toHaveTextContent('2026-11-30');
    expect(banner).toHaveTextContent('2026-12-01');

    const quickReplies = screen.getByTestId('quick-replies');
    for (const label of ['일정 안내', '활동비 안내', '지원자격 안내']) {
      expect(within(quickReplies).getByRole('button', { name: label })).toBeEnabled();
    }
    expect(userMessages()).toHaveLength(0);
  });

  it('answers the schedule quick reply with the verbatim follow-up hook by default (tuned · v2 · B)', () => {
    render(<App />);
    fireEvent.click(within(screen.getByTestId('quick-replies')).getByRole('button', { name: '일정 안내' }));

    expect(userMessages()).toHaveLength(1);
    expect(userMessages()[0]).toHaveTextContent('일정 안내');
    expect(lastBotText()).toContain(REQUIRED_VERBATIM_SCHEDULE_HOOK);
    expect(
      within(screen.getByTestId('quick-replies')).getByRole('button', { name: /기출/ }),
    ).toBeInTheDocument();
  });

  it('routes an unknown query to the verbatim fallback and records it in the operator queue', () => {
    render(<App />);
    sendText('동아리방 위치가 어디인가요?');

    expect(lastBotText()).toContain(REQUIRED_VERBATIM_FALLBACK);
    const items = within(screen.getByTestId('operator-queue')).getAllByTestId('operator-queue-item');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('동아리방 위치가 어디인가요?');

    fireEvent.click(within(items[0]!).getByRole('button', { name: /검수/ }));
    expect(items[0]).toHaveTextContent('검수됨');
  });

  it('ignores Enter while Korean IME composition is active, then submits after compositionend', () => {
    render(<App />);
    const input = screen.getByTestId('chat-input');

    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: '일정' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 229, isComposing: true });
    expect(userMessages()).toHaveLength(0);

    fireEvent.compositionEnd(input);
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(userMessages()).toHaveLength(1);
    expect(input).toHaveValue('');
  });

  it('ignores blank input without creating turns or queue items', () => {
    render(<App />);
    const botsBefore = botMessages().length;
    sendText('   ');
    expect(userMessages()).toHaveLength(0);
    expect(botMessages()).toHaveLength(botsBefore);
    expect(screen.queryAllByTestId('operator-queue-item')).toHaveLength(0);
  });

  it('switches tone mode and re-renders the welcome message while the session is empty', () => {
    render(<App />);
    const before = lastBotText();
    fireEvent.click(screen.getByTestId('toggle-tone-v1'));
    expect(screen.getByTestId('toggle-tone-v1')).toHaveAttribute('aria-pressed', 'true');
    expect(lastBotText()).not.toBe(before);
    expect(userMessages()).toHaveLength(0);
  });

  it('uses the baseline classifier when the knowledge toggle is set to baseline', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('toggle-knowledge-baseline'));
    sendText('돈 내야 하나요?');
    expect(lastBotText()).toContain(REQUIRED_VERBATIM_FALLBACK);

    fireEvent.click(screen.getByTestId('toggle-knowledge-tuned'));
    sendText('돈 내야 하나요?');
    expect(lastBotText()).toMatch(/활동비/);
    expect(screen.getAllByTestId('operator-queue-item')).toHaveLength(1);
  });
});

describe('App — quantitative dashboard', () => {
  const report = runFullEvaluation('2026-12-01T00:00:00.000Z');
  const pct = (rate: number) => `${(rate * 100).toFixed(1)}%`;

  it('shows the utterance panel by default with N and engine-parity accuracy rates', () => {
    render(<App />);
    const panel = screen.getByTestId('panel-utterance-eval');
    expect(panel).toBeVisible();
    expect(panel).toHaveTextContent(`N = ${report.utteranceEval.sampleSize}`);
    expect(panel).toHaveTextContent(pct(report.utteranceEval.baseline.accuracyRate));
    expect(panel).toHaveTextContent(pct(report.utteranceEval.tuned.accuracyRate));
  });

  it('reveals each panel through its tab and keeps the others hidden', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('tab-panel-workload-30'));
    const workload = screen.getByTestId('panel-workload-30');
    expect(workload).toBeVisible();
    expect(screen.getByTestId('panel-utterance-eval')).not.toBeVisible();
    expect(workload).toHaveTextContent(pct(report.workload30.tuned.operatorEscalationRate));

    fireEvent.click(screen.getByTestId('tab-panel-funnel-failures'));
    expect(screen.getByTestId('export-logs-json')).toBeVisible();
  });
});
