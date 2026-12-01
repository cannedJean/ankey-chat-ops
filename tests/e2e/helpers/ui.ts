import { expect, type Download, type Locator, type Page, type TestInfo } from '@playwright/test';
import { exec } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(CURRENT_DIR, '..', '..', '..');
export const EVAL_REPORT_JSON_PATH = path.join(PROJECT_ROOT, 'reports', 'eval-report.json');
export const EVAL_REPORT_MD_PATH = path.join(PROJECT_ROOT, 'reports', 'EVALUATION.md');

export type KnowledgeMode = 'baseline' | 'tuned';
export type ToneMode = 'v1_stiff' | 'v2_mascot';
export type AbVariant = 'variant_a_dry' | 'variant_b_hook';
export type DashboardPanelId =
  | 'panel-utterance-eval'
  | 'panel-ab-experiment'
  | 'panel-funnel-failures'
  | 'panel-workload-30';

export const EXACT_FALLBACK_COPY =
  '앗, 제가 아직 모르는 내용이에요. 운영진에게 바로 전달할게요!';
export const EXACT_SCHEDULE_HOOK_COPY =
  '면접은 O일이에요! 긴장되시죠? 작년 기출 질문을 살짝 알려드릴게요';

export const CORE_MENU_LABELS = ['일정 안내', '활동비 안내', '지원자격 안내'] as const;

export const AB_VARIANT_A_LABEL_RX = /Variant\s*A|A안|문구\s*A/i;
export const AB_VARIANT_B_LABEL_RX = /Variant\s*B|B안|문구\s*B/i;

export const INTENT_SEMANTIC_ORACLES = {
  schedule: /일정|서류|면접|모집|발표/,
  fee: /활동비|회비|참가비|비용|납부|원|무료|면제/,
  eligibility: /지원|자격|전공|비전공|학년|휴학|누구나|대상|무관/,
  interviewTips: /기출|면접|팁|질문|준비|자기소개/,
  applyLink: /지원서|링크|작성|접수|제출|http/i,
} as const;

const PANEL_TAB_PATTERNS: Record<DashboardPanelId, RegExp> = {
  'panel-utterance-eval': /40|인식률|유사\s*발화|발화|utterance|eval/i,
  'panel-ab-experiment': /A\/B|A·B|문구|실험|experiment/i,
  'panel-funnel-failures': /이탈|퍼널|실패|로그|funnel|failure/i,
  'panel-workload-30': /30|절감|문의\s*처리|workload|deflection/i,
};

const EXTERNAL_FONT_CDN_REGEX = /fonts\.(googleapis|gstatic)\.com/i;

export interface ErrorGuardHandle {
  pageErrors: Error[];
  consoleErrors: string[];
  assertNoErrors: () => void;
  detach: () => void;
}

/**
 * Attach pageerror and console.error listeners before navigation.
 * Fails on ANY pageerror and ANY console.error, filtering ONLY external
 * Google Fonts CDN failures when running offline.
 */
export function attachErrorGuards(page: Page): ErrorGuardHandle {
  const pageErrors: Error[] = [];
  const consoleErrors: string[] = [];

  const onPageError = (err: Error) => {
    pageErrors.push(err);
  };

  const onConsole = (msg: {
    type: () => string;
    text: () => string;
    location?: () => { url?: string };
  }) => {
    if (msg.type() !== 'error') {
      return;
    }
    const text = msg.text();
    const locationUrl = typeof msg.location === 'function' ? (msg.location()?.url ?? '') : '';
    const isOfflineFontCdnFailure =
      (EXTERNAL_FONT_CDN_REGEX.test(text) || EXTERNAL_FONT_CDN_REGEX.test(locationUrl)) &&
      /ERR_FAILED|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|Failed to load resource/i.test(
        text
      );
    if (!isOfflineFontCdnFailure) {
      consoleErrors.push(locationUrl ? `${text} (${locationUrl})` : text);
    }
  };

  page.on('pageerror', onPageError);
  page.on('console', onConsole);

  return {
    pageErrors,
    consoleErrors,
    assertNoErrors: () => {
      expect(
        pageErrors.map((e) => e.message),
        `Unexpected pageerror(s): ${pageErrors.map((e) => e.stack ?? e.message).join('\n')}`
      ).toEqual([]);
      expect(
        consoleErrors,
        `Unexpected console.error(s): ${consoleErrors.join('\n')}`
      ).toEqual([]);
    },
    detach: () => {
      page.off('pageerror', onPageError);
      page.off('console', onConsole);
    },
  };
}

/**
 * Navigate to app root with error guards and optional viewport, waiting for core UI.
 */
export async function openApp(
  page: Page,
  options?: { viewport?: { width: number; height: number } }
): Promise<ErrorGuardHandle> {
  if (options?.viewport) {
    await page.setViewportSize(options.viewport);
  }
  const guards = attachErrorGuards(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('honesty-banner')).toBeVisible();
  await expect(getChatInput(page)).toBeVisible();
  await expect(page.getByTestId('quick-replies')).toBeVisible();
  return guards;
}

export function getChatInput(page: Page): Locator {
  return page.getByTestId('chat-input').or(page.getByLabel('질문 입력')).first();
}

export function getUserMessages(page: Page): Locator {
  return page.getByTestId('chat-message-user');
}

export function getBotMessages(page: Page): Locator {
  return page.getByTestId('chat-message-bot');
}

export function getQueueItems(page: Page): Locator {
  return page.getByTestId('operator-queue').getByTestId('operator-queue-item');
}

export async function getLastBotText(page: Page): Promise<string> {
  const bots = getBotMessages(page);
  await expect(bots.last()).toBeVisible();
  return (await bots.last().innerText()).trim();
}

/**
 * Send free-text message via Send button or Enter key and wait for 1 user + 1 bot turn.
 */
export async function sendChatText(
  page: Page,
  text: string,
  submitVia: 'button' | 'enter' = 'button'
): Promise<{ userTurn: Locator; botTurn: Locator; botText: string }> {
  const input = getChatInput(page);
  const userTurns = getUserMessages(page);
  const botTurns = getBotMessages(page);

  const beforeUserCount = await userTurns.count();
  const beforeBotCount = await botTurns.count();

  await input.click();
  await input.fill(text);

  if (submitVia === 'button') {
    await page.getByTestId('chat-send').click();
  } else {
    await input.press('Enter');
  }

  await expect(userTurns).toHaveCount(beforeUserCount + 1);
  await expect(botTurns).toHaveCount(beforeBotCount + 1);

  const userTurn = userTurns.nth(beforeUserCount);
  const botTurn = botTurns.nth(beforeBotCount);
  const botText = (await botTurn.innerText()).trim();
  return { userTurn, botTurn, botText };
}

/**
 * Verify Korean IME Enter guard: Enter during active composition does NOT submit,
 * and Enter after compositionend creates exactly 1 user + 1 bot turn.
 */
export async function sendWithKoreanImeGuard(
  page: Page,
  text: string
): Promise<{ userTurn: Locator; botTurn: Locator; botText: string }> {
  const input = getChatInput(page);
  const userTurns = getUserMessages(page);
  const botTurns = getBotMessages(page);

  const beforeUserCount = await userTurns.count();
  const beforeBotCount = await botTurns.count();

  await input.click();
  await input.evaluate((el, value) => {
    const target = el as HTMLInputElement | HTMLTextAreaElement;
    target.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: value }));
    const proto =
      target.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    setter?.call(target, value);
    target.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);

  // Allow React 19 controlled input state to commit while composition is active
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );

  await input.evaluate((el) => {
    el.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 229,
        isComposing: true,
        bubbles: true,
        cancelable: true,
      })
    );
  });

  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
  await expect(userTurns).toHaveCount(beforeUserCount);
  await expect(botTurns).toHaveCount(beforeBotCount);

  await input.evaluate((el, value) => {
    el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: value }));
  }, text);
  await input.press('Enter');

  await expect(userTurns).toHaveCount(beforeUserCount + 1);
  await expect(botTurns).toHaveCount(beforeBotCount + 1);

  const userTurn = userTurns.nth(beforeUserCount);
  const botTurn = botTurns.nth(beforeBotCount);
  const botText = (await botTurn.innerText()).trim();
  return { userTurn, botTurn, botText };
}

/**
 * Click a quick-reply chip inside `data-testid="quick-replies"` and wait for 1 user + 1 bot turn.
 */
export async function clickQuickReply(
  page: Page,
  label: string | RegExp
): Promise<{ userTurn: Locator; botTurn: Locator; botText: string }> {
  const userTurns = getUserMessages(page);
  const botTurns = getBotMessages(page);
  const beforeUserCount = await userTurns.count();
  const beforeBotCount = await botTurns.count();

  const quickReplies = page.getByTestId('quick-replies');
  const btn = quickReplies.getByRole('button', { name: label }).first();
  await expect(btn).toBeVisible();
  await btn.click();

  await expect(userTurns).toHaveCount(beforeUserCount + 1);
  await expect(botTurns).toHaveCount(beforeBotCount + 1);

  const userTurn = userTurns.nth(beforeUserCount);
  const botTurn = botTurns.nth(beforeBotCount);
  const botText = (await botTurn.innerText()).trim();
  return { userTurn, botTurn, botText };
}

/**
 * Clicks a quick-reply button if visible, otherwise sends the intent text via chat input.
 * Useful after follow-up turns where quick-reply chips may show follow-up actions instead of core menu chips.
 */
export async function triggerQuickReplyOrText(
  page: Page,
  label: string | RegExp,
  fallbackQuery: string
): Promise<{ userTurn: Locator; botTurn: Locator; botText: string }> {
  const btn = page.getByTestId('quick-replies').getByRole('button', { name: label }).first();
  if ((await btn.count()) > 0 && (await btn.isVisible())) {
    return clickQuickReply(page, label);
  }
  return sendChatText(page, fallbackQuery, 'button');
}

export async function setKnowledgeMode(page: Page, mode: KnowledgeMode): Promise<void> {
  const testId = mode === 'baseline' ? 'toggle-knowledge-baseline' : 'toggle-knowledge-tuned';
  const btn = page.getByTestId(testId);
  await expect(btn).toBeVisible();
  await btn.click();
}

export async function setToneMode(page: Page, mode: ToneMode): Promise<void> {
  const testId = mode === 'v1_stiff' ? 'toggle-tone-v1' : 'toggle-tone-v2';
  const btn = page.getByTestId(testId);
  await expect(btn).toBeVisible();
  await btn.click();
}

export async function setAbVariant(page: Page, variant: AbVariant): Promise<void> {
  const testId = variant === 'variant_a_dry' ? 'toggle-ab-a' : 'toggle-ab-b';
  const btn = page.getByTestId(testId);
  await expect(btn).toBeVisible();
  await btn.click();
}

export async function setAbVariantIfVisible(page: Page, variant: AbVariant): Promise<void> {
  const testId = variant === 'variant_a_dry' ? 'toggle-ab-a' : 'toggle-ab-b';
  const btn = page.getByTestId(testId);
  if ((await btn.count()) > 0 && (await btn.isVisible())) {
    await btn.click();
  }
}

/**
 * Decoupled panel opener: works identically whether M2 renders all 4 panels visibly
 * or behind `role="tab"` tabs.
 */
export async function openDashboardPanel(
  page: Page,
  panelId: DashboardPanelId
): Promise<Locator> {
  const panel = page.getByTestId(panelId);

  if (await panel.isVisible()) {
    await panel.scrollIntoViewIfNeeded().catch(() => {});
    return panel;
  }

  const dashboardScope = page.locator(
    '[data-testid*="dashboard"], [aria-label*="대시보드"], [aria-label*="dashboard" i]'
  );

  const tryTargetedTabs = async (scope: Page | Locator): Promise<boolean> => {
    const directTab = scope
      .locator(`[role="tab"][aria-controls="${panelId}"], [data-testid="tab-${panelId}"]`)
      .first();
    if ((await directTab.count()) > 0 && (await directTab.isVisible())) {
      await directTab.click();
      if (await panel.isVisible()) {
        await panel.scrollIntoViewIfNeeded().catch(() => {});
        return true;
      }
    }

    const semanticTab = scope.getByRole('tab', { name: PANEL_TAB_PATTERNS[panelId] }).first();
    if ((await semanticTab.count()) > 0 && (await semanticTab.isVisible())) {
      await semanticTab.click();
      if (await panel.isVisible()) {
        await panel.scrollIntoViewIfNeeded().catch(() => {});
        return true;
      }
    }

    return false;
  };

  if ((await dashboardScope.count()) > 0) {
    if (await tryTargetedTabs(dashboardScope.first())) {
      return panel;
    }
  }
  if (await tryTargetedTabs(page)) {
    return panel;
  }

  const candidateTabs =
    (await dashboardScope.count()) > 0
      ? dashboardScope.first().locator('[role="tab"]:not([data-testid^="toggle-"])')
      : page.locator('[role="tab"]:not([data-testid^="toggle-"])');

  const maxSteps = 20;
  for (let i = 0; i < Math.min(await candidateTabs.count(), maxSteps); i++) {
    const candidate = candidateTabs.nth(i);
    if (await candidate.isVisible()) {
      await candidate.click();
      if (await panel.isVisible()) {
        await panel.scrollIntoViewIfNeeded().catch(() => {});
        return panel;
      }
      if ((await dashboardScope.count()) > 0 && (await tryTargetedTabs(dashboardScope.first()))) {
        return panel;
      }
      if (await tryTargetedTabs(page)) {
        return panel;
      }
    }
  }

  // Final fallback across all role="tab" elements if dashboardScope missed outer tab
  const allTabs = page.locator('[role="tab"]:not([data-testid^="toggle-"])');
  for (let i = 0; i < Math.min(await allTabs.count(), maxSteps); i++) {
    const candidate = allTabs.nth(i);
    if (await candidate.isVisible()) {
      await candidate.click();
      if (await panel.isVisible()) {
        await panel.scrollIntoViewIfNeeded().catch(() => {});
        return panel;
      }
      if (await tryTargetedTabs(page)) {
        return panel;
      }
    }
  }

  await expect(panel).toBeVisible();
  return panel;
}

/**
 * Export session logs via `data-testid="export-logs-json"` using worker-unique output path
 * when `testInfo` is provided, and parse downloaded JSON.
 */
export async function exportSessionLogsJson(
  page: Page,
  testInfo?: TestInfo
): Promise<{
  download: Download;
  filename: string;
  rawText: string;
  parsed: unknown;
}> {
  await openDashboardPanel(page, 'panel-funnel-failures');
  const exportBtn = page.getByTestId('export-logs-json');
  await expect(exportBtn).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 10_000 }),
    exportBtn.click(),
  ]);

  const filename = download.suggestedFilename();
  let rawText = '';

  if (testInfo) {
    const outputFile = testInfo.outputPath(filename || 'session-logs.json');
    await download.saveAs(outputFile);
    rawText = await fs.readFile(outputFile, 'utf-8');
  } else {
    const downloadedPath = await download.path();
    if (downloadedPath) {
      rawText = await fs.readFile(downloadedPath, 'utf-8');
    } else {
      const stream = await download.createReadStream();
      if (stream) {
        const chunks: Buffer[] = [];
        for await (const chunk of stream) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        rawText = Buffer.concat(chunks).toString('utf-8');
      }
    }
  }

  expect(rawText.trim().length, 'Exported JSON file must not be empty').toBeGreaterThan(0);
  const parsed: unknown = JSON.parse(rawText);
  return { download, filename, rawText, parsed };
}

/**
 * Assert zero horizontal page-level overflow (1px subpixel tolerance).
 */
export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

/**
 * Extract all numeric percentages (including negative signs, e.g. `85.0%`, `-5.0%`) from a text block,
 * excluding `%p` percentage-point lifts/deltas.
 */
export function extractPercentages(text: string): number[] {
  const matches = [...text.matchAll(/(-?\d+(?:\.\d+)?)\s*%(?![pP])/g)];
  return matches.map((m) => Number(m[1])).filter((n) => !Number.isNaN(n));
}

/**
 * Extract sample size N from Korean/English labels like `N=48`, `[N = 48]`, `표본 수: 48`, `48건`, `48문장`, `48발화`.
 * Uses case-sensitive `N` boundary and returns `Math.max` across all matches (or `null` if none).
 */
export function extractSampleSize(text: string): number | null {
  const matches: number[] = [];
  for (const m of text.matchAll(/(?:^|[\s(|[:`])N\s*[:=]\s*(\d+)/g)) {
    matches.push(Number(m[1]));
  }
  for (const m of text.matchAll(/(?:표본(?:\s*수)?|샘플)\s*[:=]?\s*(\d+)/g)) {
    matches.push(Number(m[1]));
  }
  for (const m of text.matchAll(/(?<![.\d])(\d+)\s*(?:건|개|문장|발화|회|턴|세션|명|쌍)/g)) {
    matches.push(Number(m[1]));
  }
  const valid = matches.filter((n) => Number.isFinite(n));
  if (valid.length === 0) {
    return null;
  }
  return Math.max(...valid);
}

/**
 * Extract all numeric percentages associated with `labelRx` (allowing counts/fractions like `19 / 48`
 * before `%` without crossing `oppositeLabelRx`, excluding `%p` lifts and explicit `+`-prefixed deltas,
 * and preventing multi-line `cardRx` from bleeding across tab-delimited table rows).
 */
export function extractAllLabeledPercentages(
  text: string,
  labelRx: RegExp,
  oppositeLabelRx?: RegExp
): number[] {
  const results: number[] = [];
  const lineGap = oppositeLabelRx
    ? `(?:(?!(?:${oppositeLabelRx.source}))[^\\n]){0,80}?`
    : `[^\\n]{0,80}?`;
  const pctToken = `(?<![+＋.\\d-])(-?\\d+(?:\\.\\d+)?)\\s*%(?![pP])`;
  const lineRx = new RegExp(`(?:${labelRx.source})${lineGap}${pctToken}`, 'gi');

  for (const line of text.split(/\r?\n/)) {
    for (const m of line.matchAll(lineRx)) {
      const val = Number(m[1]);
      if (Number.isFinite(val)) {
        results.push(val);
      }
    }
  }
  if (results.length > 0) {
    return results;
  }

  // Fallback for stacked KPI cards where label and value sit on adjacent non-table lines
  const nonTabText = text
    .split(/\r?\n/)
    .filter((line) => !line.includes('\t'))
    .join('\n');
  const cardGap = oppositeLabelRx
    ? `(?:(?!(?:${oppositeLabelRx.source}))[^\\t]){0,80}?`
    : `[^\\t]{0,80}?`;
  const cardRx = new RegExp(`(?:${labelRx.source})${cardGap}${pctToken}`, 'gi');
  for (const m of nonTabText.matchAll(cardRx)) {
    const val = Number(m[1]);
    if (Number.isFinite(val)) {
      results.push(val);
    }
  }
  return results;
}

export function extractLabeledPercentage(
  text: string,
  labelRx: RegExp,
  oppositeLabelRx?: RegExp
): number | null {
  const matches = extractAllLabeledPercentages(text, labelRx, oppositeLabelRx);
  return matches[0] ?? null;
}

/**
 * Extract all `건` counts associated with `labelRx` without crossing `oppositeLabelRx`,
 * allowing `"건수"` labels while rejecting denominator phrases like `(일평균 30건 기준)`
 * and preventing `cardRx` from bridging across tab-delimited table rows.
 */
export function extractAllLabeledCounts(
  text: string,
  labelRx: RegExp,
  oppositeLabelRx?: RegExp
): number[] {
  const results: number[] = [];
  const lineGap = oppositeLabelRx
    ? `(?:(?!(?:${oppositeLabelRx.source}))[^\\n]){0,80}?`
    : `[^\\n]{0,80}?`;
  const countToken = `(?<!일평균\\s*)(?<!\\/)\\b(\\d+(?:\\.\\d+)?)(?:\\s*\\/\\s*\\d+\\s*건?(?!\\s*(?:기준|중|규모))|\\s*건(?!\\s*(?:기준|중|규모)))`;
  const lineRx = new RegExp(`(?:${labelRx.source})${lineGap}${countToken}`, 'gi');

  for (const line of text.split(/\r?\n/)) {
    for (const m of line.matchAll(lineRx)) {
      const val = Number(m[1]);
      if (Number.isFinite(val)) {
        results.push(val);
      }
    }
  }
  if (results.length > 0) {
    return results;
  }

  const nonTabText = text
    .split(/\r?\n/)
    .filter((line) => !line.includes('\t'))
    .join('\n');
  const cardGap = oppositeLabelRx
    ? `(?:(?!(?:${oppositeLabelRx.source}))[^\\t]){0,80}?`
    : `[^\\t]{0,80}?`;
  const cardRx = new RegExp(`(?:${labelRx.source})${cardGap}${countToken}`, 'gi');
  for (const m of nonTabText.matchAll(cardRx)) {
    const val = Number(m[1]);
    if (Number.isFinite(val)) {
      results.push(val);
    }
  }
  return results;
}

/**
 * Extract column-aligned auto/escalation metrics from HTML tables inside a dashboard panel
 * across ALL columns whose header matches `headerRx`.
 */
export async function extractTableColumnValues(
  panel: Locator,
  headerRx: RegExp
): Promise<{ percentages: number[]; counts: number[] }> {
  const tables = panel.locator('table');
  const tableCount = await tables.count();
  const percentages: number[] = [];
  const counts: number[] = [];

  for (let t = 0; t < tableCount; t++) {
    const table = tables.nth(t);
    const headers = table.locator('thead th');
    const headerCount = await headers.count();
    const targetCols: number[] = [];
    for (let c = 0; c < headerCount; c++) {
      const hText = (await headers.nth(c).innerText()).trim();
      if (headerRx.test(hText)) {
        targetCols.push(c);
      }
    }
    if (targetCols.length > 0) {
      const rows = table.locator('tbody tr');
      const rowCount = await rows.count();
      for (const targetCol of targetCols) {
        for (let r = 0; r < rowCount; r++) {
          const cell = rows.nth(r).locator('td, th').nth(targetCol);
          if ((await cell.count()) > 0) {
            const cellText = (await cell.innerText()).trim();
            percentages.push(...extractPercentages(cellText));
            for (const m of cellText.matchAll(
              /(?<!일평균\s*)(?<!\/)\b(\d+(?:\.\d+)?)(?:\s*\/\s*\d+\s*건?(?!\s*(?:기준|중|규모))|\s*건(?!\s*(?:기준|중|규모)))/g
            )) {
              counts.push(Number(m[1]));
            }
          }
        }
      }
    }
  }
  return { percentages, counts };
}

/**
 * Extract normalized percentage rates (0..100) from a specific metric section (`utteranceEval`, `workload30`)
 * separated into baseline and tuned buckets when available.
 */
export function extractSectionArmRates(
  section: unknown,
  keyPattern: RegExp
): { baseline: number[]; tuned: number[]; all: number[] } {
  const toPct = (nums: number[]): number[] => [
    ...new Set(nums.map((n) => (n <= 1 ? Number((n * 100).toFixed(1)) : Number(n.toFixed(1))))),
  ];

  const collectShallow = (node: unknown): number[] => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) {
      return [];
    }
    const vals: number[] = [];
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && keyPattern.test(k) && !/count$/i.test(k)) {
        vals.push(v);
      }
    }
    return vals;
  };

  if (section && typeof section === 'object' && !Array.isArray(section)) {
    const obj = section as Record<string, unknown>;
    const baseline = toPct(collectShallow(obj.baseline));
    const tuned = toPct(collectShallow(obj.tuned));
    if (baseline.length > 0 || tuned.length > 0) {
      return { baseline, tuned, all: [...baseline, ...tuned] };
    }
  }

  const all = toPct(findNumbersByKeyPattern(section, keyPattern));
  return { baseline: [], tuned: [], all };
}

/**
 * Anti-fabrication guard: verifies 2026-11-30 ~ 2026-12-01 honesty and rejects
 * backdated 2023/2024/2025 dates, fake club names, and fake production log claims.
 */
export function assertHonestProvenanceText(
  text: string,
  options?: { requireBothDates?: boolean }
): void {
  if (options?.requireBothDates) {
    expect(text).toContain('2026-11-30');
    expect(text).toContain('2026-12-01');
  } else {
    expect(text).toMatch(/2026-11-30|2026-12-01/);
  }

  expect(text).not.toMatch(/\b(2023|2024|2025)\b/);
  expect(text).not.toMatch(
    /멋쟁이사자|멋사|\bSOPT\b|\bYAPP\b|\bGDSC\b|넥스터즈|디프만|프로그라피|구름톤/i
  );
  expect(text).not.toMatch(/과거\s*실제\s*운영\s*로그|실제\s*동아리\s*운영\s*DB/);
}

/**
 * Execute `npm run eval` in PROJECT_ROOT (Windows & POSIX safe).
 * MUST ONLY be called from `test.describe.serial` blocks.
 */
export async function runEvalCli(): Promise<{ stdout: string; stderr: string }> {
  return execAsync('npm run eval', {
    cwd: PROJECT_ROOT,
    timeout: 60_000,
    maxBuffer: 10 * 1024 * 1024,
  });
}

export async function readEvalArtifacts(): Promise<{
  jsonRaw: string;
  json: Record<string, unknown>;
  markdown: string;
}> {
  const [jsonRaw, markdown] = await Promise.all([
    fs.readFile(EVAL_REPORT_JSON_PATH, 'utf-8'),
    fs.readFile(EVAL_REPORT_MD_PATH, 'utf-8'),
  ]);
  const json = JSON.parse(jsonRaw) as Record<string, unknown>;
  return { jsonRaw, json, markdown };
}

/**
 * Recursively collect objects inside eval-report.json that look like metric sections
 * (containing `sampleSize` or `conditions`).
 */
export function collectMetadataSections(root: unknown): Array<Record<string, unknown>> {
  const found: Array<Record<string, unknown>> = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        visit(item);
      }
      return;
    }
    const obj = node as Record<string, unknown>;
    if ('sampleSize' in obj || 'conditions' in obj || 'datasetLabel' in obj) {
      found.push(obj);
    }
    for (const val of Object.values(obj)) {
      visit(val);
    }
  };
  visit(root);
  return found;
}

/**
 * Recursively collect all finite numbers stored under keys matching a pattern.
 */
export function findNumbersByKeyPattern(root: unknown, keyPattern: RegExp): number[] {
  const results: number[] = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        visit(item);
      }
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && keyPattern.test(k)) {
        results.push(v);
      } else {
        visit(v);
      }
    }
  };
  visit(root);
  return results;
}
