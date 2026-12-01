import { expect, test } from '@playwright/test';
import {
  AB_VARIANT_A_LABEL_RX,
  AB_VARIANT_B_LABEL_RX,
  CORE_MENU_LABELS,
  EXACT_FALLBACK_COPY,
  EXACT_SCHEDULE_HOOK_COPY,
  INTENT_SEMANTIC_ORACLES,
  assertHonestProvenanceText,
  assertNoHorizontalOverflow,
  clickQuickReply,
  collectMetadataSections,
  exportSessionLogsJson,
  extractAllLabeledCounts,
  extractAllLabeledPercentages,
  extractLabeledPercentage,
  extractPercentages,
  extractSampleSize,
  extractSectionArmRates,
  extractTableColumnValues,
  findNumbersByKeyPattern,
  getChatInput,
  getQueueItems,
  openApp,
  openDashboardPanel,
  readEvalArtifacts,
  runEvalCli,
  sendChatText,
  setAbVariant,
  setAbVariantIfVisible,
  setKnowledgeMode,
  setToneMode,
  triggerQuickReplyOrText,
} from './helpers/ui';

test.describe('Tier 1 — F1: 3 Core Intents + Button Menu & Free Text (6 tests)', () => {
  test('T1-F1-01: Core 3 quick-reply buttons render on initial load', async ({ page }) => {
    const guards = await openApp(page);
    const quickReplies = page.getByTestId('quick-replies');
    await expect(quickReplies).toBeVisible();

    for (const label of CORE_MENU_LABELS) {
      const btn = quickReplies.getByRole('button', { name: label });
      await expect(btn).toBeVisible();
      await expect(btn).toBeEnabled();
    }
    guards.assertNoErrors();
  });

  test('T1-F1-02: Clicking 일정 안내 button produces schedule response', async ({ page }) => {
    const guards = await openApp(page);
    const { userTurn, botText } = await clickQuickReply(page, '일정 안내');

    await expect(userTurn).toContainText('일정 안내');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T1-F1-03: Clicking 활동비 안내 button produces fee response', async ({ page }) => {
    const guards = await openApp(page);
    const { userTurn, botText } = await clickQuickReply(page, '활동비 안내');

    await expect(userTurn).toContainText('활동비 안내');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T1-F1-04: Clicking 지원자격 안내 button produces eligibility response', async ({ page }) => {
    const guards = await openApp(page);
    const { userTurn, botText } = await clickQuickReply(page, '지원자격 안내');

    await expect(userTurn).toContainText('지원자격 안내');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T1-F1-05: Free-text Enter submission classifies schedule query', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { userTurn, botText } = await sendChatText(page, '모집 일정 알려주세요', 'enter');
    await expect(userTurn).toContainText('모집 일정 알려주세요');
    await expect(getChatInput(page)).toHaveValue('');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T1-F1-06: Free-text Send button classifies fee and eligibility queries', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const feeReply = await sendChatText(page, '활동비 얼마인가요?', 'button');
    expect(feeReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(feeReply.botText).not.toContain(EXACT_FALLBACK_COPY);

    const eligReply = await sendChatText(page, '지원자격이 궁금해요', 'button');
    expect(eligReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(eligReply.botText).not.toContain(EXACT_FALLBACK_COPY);

    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F2: 40+ Similar Utterances & @회비_동의어 NLU (5 tests)', () => {
  test('T1-F2-01: Tuned mode recognizes "돈 내야 하나요?" via @회비_동의어', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '돈 내야 하나요?');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T1-F2-02: Tuned mode recognizes "참가비 있어요?" via @회비_동의어', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '참가비 있어요?');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T1-F2-03: Baseline fails vs Tuned succeeds on "돈 내야 하나요?"', async ({ page }) => {
    const guards = await openApp(page);

    await setKnowledgeMode(page, 'baseline');
    const baselineReply = await sendChatText(page, '돈 내야 하나요?');
    expect(baselineReply.botText).toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(1);

    await setKnowledgeMode(page, 'tuned');
    const tunedReply = await sendChatText(page, '돈 내야 하나요?');
    expect(tunedReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(tunedReply.botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(1);
    guards.assertNoErrors();
  });

  test('T1-F2-04: Tuned mode recognizes colloquial schedule expressions', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const r1 = await sendChatText(page, '언제까지 서류 내야 하나요?');
    expect(r1.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(r1.botText).not.toContain(EXACT_FALLBACK_COPY);

    const r2 = await sendChatText(page, '면접 날짜 언제예요?');
    expect(r2.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(r2.botText).not.toContain(EXACT_FALLBACK_COPY);

    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T1-F2-05: Tuned mode recognizes colloquial eligibility expressions', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const r1 = await sendChatText(page, '비전공자도 지원 가능한가요?');
    expect(r1.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(r1.botText).not.toContain(EXACT_FALLBACK_COPY);

    const r2 = await sendChatText(page, '휴학생도 뽑나요?');
    expect(r2.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(r2.botText).not.toContain(EXACT_FALLBACK_COPY);

    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F3: Multi-Turn Follow-Up Hooks (5 tests)', () => {
  test('T1-F3-01: Schedule response in v2_mascot emits exact follow-up hook', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const { botText } = await clickQuickReply(page, '일정 안내');
    expect(botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    guards.assertNoErrors();
  });

  test('T1-F3-02: Schedule response exposes follow-up quick-reply chips', async ({ page }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await clickQuickReply(page, '일정 안내');
    const quickReplies = page.getByTestId('quick-replies');
    await expect(quickReplies.getByRole('button', { name: /기출|면접/ })).toBeVisible();
    await expect(quickReplies.getByRole('button', { name: /지원서|링크/ })).toBeVisible();
    guards.assertNoErrors();
  });

  test('T1-F3-03: Clicking interview-tips follow-up chip delivers tips & keeps flow alive', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await clickQuickReply(page, '일정 안내');
    const tipReply = await clickQuickReply(page, /기출|면접/);
    expect(tipReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.interviewTips);
    expect(tipReply.botText).not.toContain(EXACT_FALLBACK_COPY);

    const nextButtons = page.getByTestId('quick-replies').getByRole('button');
    expect(await nextButtons.count()).toBeGreaterThanOrEqual(1);
    guards.assertNoErrors();
  });

  test('T1-F3-04: Clicking application-link follow-up chip delivers CTA guidance', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await clickQuickReply(page, '일정 안내');
    const linkReply = await clickQuickReply(page, /지원서|링크/);
    expect(linkReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.applyLink);
    expect(linkReply.botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T1-F3-05: Fee and eligibility responses also provide follow-up chips (no dead end)', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await triggerQuickReplyOrText(page, '활동비 안내', '활동비 안내');
    const feeChips = page.getByTestId('quick-replies').getByRole('button');
    expect(await feeChips.count()).toBeGreaterThanOrEqual(1);

    await triggerQuickReplyOrText(page, '지원자격 안내', '지원자격 안내');
    const eligChips = page.getByTestId('quick-replies').getByRole('button');
    expect(await eligChips.count()).toBeGreaterThanOrEqual(1);

    const nextReply = await clickQuickReply(page, /기출|지원서|링크|일정|활동비|면접/);
    expect(nextReply.botText).not.toContain(EXACT_FALLBACK_COPY);
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F4: 2 Tone Modes Comparison (v1_stiff vs v2_mascot) (5 tests)', () => {
  test('T1-F4-01: Tone toggle controls (v1_stiff, v2_mascot) are visible and interactive', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const v1Btn = page.getByTestId('toggle-tone-v1');
    const v2Btn = page.getByTestId('toggle-tone-v2');

    await expect(v1Btn).toBeVisible();
    await expect(v1Btn).toBeEnabled();
    await expect(v2Btn).toBeVisible();
    await expect(v2Btn).toBeEnabled();

    await v1Btn.click();
    await v2Btn.click();
    guards.assertNoErrors();
  });

  test('T1-F4-02: Same schedule intent produces distinct v1_stiff vs v2_mascot replies', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await setToneMode(page, 'v1_stiff');
    const v1Reply = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    await setToneMode(page, 'v2_mascot');
    const v2Reply = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    expect(v1Reply.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(v2Reply.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(v1Reply.botText).not.toBe(v2Reply.botText);
    expect(v1Reply.botText).not.toContain('긴장되시죠?');
    expect(v2Reply.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    guards.assertNoErrors();
  });

  test('T1-F4-03: Same fee intent produces distinct v1_stiff vs v2_mascot replies', async ({
    page,
  }) => {
    const guards = await openApp(page);

    await setToneMode(page, 'v1_stiff');
    const v1Reply = await triggerQuickReplyOrText(page, '활동비 안내', '활동비 안내');

    await setToneMode(page, 'v2_mascot');
    const v2Reply = await triggerQuickReplyOrText(page, '활동비 안내', '활동비 안내');

    expect(v1Reply.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(v2Reply.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(v1Reply.botText).not.toContain(EXACT_FALLBACK_COPY);
    expect(v2Reply.botText).not.toContain(EXACT_FALLBACK_COPY);
    expect(v1Reply.botText).not.toBe(v2Reply.botText);
    guards.assertNoErrors();
  });

  test('T1-F4-04: Same eligibility intent produces distinct v1_stiff vs v2_mascot replies', async ({
    page,
  }) => {
    const guards = await openApp(page);

    await setToneMode(page, 'v1_stiff');
    const v1Reply = await triggerQuickReplyOrText(page, '지원자격 안내', '지원자격 안내');

    await setToneMode(page, 'v2_mascot');
    const v2Reply = await triggerQuickReplyOrText(page, '지원자격 안내', '지원자격 안내');

    expect(v1Reply.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(v2Reply.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(v1Reply.botText).not.toContain(EXACT_FALLBACK_COPY);
    expect(v2Reply.botText).not.toContain(EXACT_FALLBACK_COPY);
    expect(v1Reply.botText).not.toBe(v2Reply.botText);
    guards.assertNoErrors();
  });

  test('T1-F4-05: Reversible tone toggling (v1 -> v2 -> v1) updates subsequent replies', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await setToneMode(page, 'v1_stiff');
    const r1 = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    await setToneMode(page, 'v2_mascot');
    const r2 = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    await setToneMode(page, 'v1_stiff');
    const r3 = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    expect(r1.botText).not.toBe(r2.botText);
    expect(r2.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    expect(r3.botText).toBe(r1.botText);
    expect(r3.botText).not.toContain('긴장되시죠?');
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F5: Unrecognized Fallback & Operator Queue (5 tests)', () => {
  test('T1-F5-01: Unrecognized query outputs exact verbatim fallback copy', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '동아리방 위치가 어디인가요?');
    expect(botText).toContain(EXACT_FALLBACK_COPY);
    guards.assertNoErrors();
  });

  test('T1-F5-02: Fallback records failed query in operator queue', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    await sendChatText(page, '동아리방 위치가 어디인가요?');
    await expect(page.getByTestId('operator-queue')).toBeVisible();
    const items = getQueueItems(page);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText('동아리방 위치가 어디인가요?');
    guards.assertNoErrors();
  });

  test('T1-F5-03: Fallback re-exposes core 3 quick-reply menu buttons', async ({ page }) => {
    const guards = await openApp(page);
    await sendChatText(page, '주차 지원 되나요?');

    const quickReplies = page.getByTestId('quick-replies');
    for (const label of CORE_MENU_LABELS) {
      await expect(quickReplies.getByRole('button', { name: label })).toBeVisible();
    }
    guards.assertNoErrors();
  });

  test('T1-F5-04: User recovers cleanly from fallback via re-exposed menu button', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await sendChatText(page, '주차 지원 되나요?');
    await expect(getQueueItems(page)).toHaveCount(1);

    const recovered = await clickQuickReply(page, '활동비 안내');
    expect(recovered.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(recovered.botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(1);
    guards.assertNoErrors();
  });

  test('T1-F5-05: Multiple unrecognized queries accumulate in operator queue', async ({ page }) => {
    const guards = await openApp(page);

    const r1 = await sendChatText(page, '동아리방 어디예요?');
    const r2 = await sendChatText(page, '수료증 발급되나요?');

    expect(r1.botText).toContain(EXACT_FALLBACK_COPY);
    expect(r2.botText).toContain(EXACT_FALLBACK_COPY);

    const items = getQueueItems(page);
    await expect(items).toHaveCount(2);
    const queueText = await page.getByTestId('operator-queue').innerText();
    expect(queueText).toContain('동아리방 어디예요?');
    expect(queueText).toContain('수료증 발급되나요?');
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F6: 40+ Utterance Before/After Recognition UI (4 tests)', () => {
  test('T1-F6-01: Renders 40+ before/after utterance eval panel', async ({ page }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    await expect(panel).toBeVisible();

    const text = await panel.innerText();
    expect(text).toMatch(/개선\s*전|Baseline|초기/i);
    expect(text).toMatch(/개선\s*후|Tuned|확장/i);
    expect(extractPercentages(text).length).toBeGreaterThanOrEqual(2);
    guards.assertNoErrors();
  });

  test('T1-F6-02: Displays sample size N >= 40 and dataset/condition metadata', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    const text = await panel.innerText();

    const sampleSize = extractSampleSize(text);
    expect(sampleSize).not.toBeNull();
    expect(sampleSize ?? 0).toBeGreaterThanOrEqual(40);
    expect(text).toMatch(/조건|데이터셋|측정|표본|발화셋|시뮬레이션/i);
    guards.assertNoErrors();
  });

  test('T1-F6-03: Shows tuned accuracy strictly higher than baseline accuracy', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    const text = await panel.innerText();

    const baseline = extractLabeledPercentage(
      text,
      /개선\s*전|Baseline|초기/i,
      /개선\s*후|Tuned|확장|적용\s*후/i
    );
    const tuned = extractLabeledPercentage(
      text,
      /개선\s*후|Tuned|확장|적용\s*후/i,
      /개선\s*전|Baseline|초기/i
    );

    expect(baseline, 'Panel must display Baseline accuracy percentage').not.toBeNull();
    expect(tuned, 'Panel must display Tuned accuracy percentage').not.toBeNull();
    expect(baseline!).toBeGreaterThanOrEqual(0);
    expect(tuned!).toBeLessThanOrEqual(100);
    expect(tuned!).toBeGreaterThan(baseline!);
    guards.assertNoErrors();
  });

  test('T1-F6-04: Shows intent breakdown or before/after misclassification examples', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    const text = await panel.innerText();

    expect(text).toContain('일정');
    expect(text).toContain('활동비');
    expect(text).toContain('지원자격');
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F7: 2-Variant A/B Copy Experiment UI (4 tests)', () => {
  test('T1-F7-01: A/B copy selector controls are interactive in live lab', async ({ page }) => {
    const guards = await openApp(page);
    const btnA = page.getByTestId('toggle-ab-a');
    const btnB = page.getByTestId('toggle-ab-b');

    await expect(btnA).toBeVisible();
    await expect(btnA).toBeEnabled();
    await expect(btnB).toBeVisible();
    await expect(btnB).toBeEnabled();

    await setAbVariant(page, 'variant_a_dry');
    await setAbVariant(page, 'variant_b_hook');
    guards.assertNoErrors();
  });

  test('T1-F7-02: Variant A vs Variant B produces distinct response copy for schedule query', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');

    await setAbVariant(page, 'variant_a_dry');
    const replyA = await triggerQuickReplyOrText(page, /일정/, '일정 안내');

    await setAbVariant(page, 'variant_b_hook');
    const replyB = await triggerQuickReplyOrText(page, /일정/, '일정 안내');

    expect(replyA.botText).not.toBe(replyB.botText);
    const hasHookOrChip =
      replyB.botText.includes(EXACT_SCHEDULE_HOOK_COPY) ||
      (await page.getByTestId('quick-replies').getByRole('button', { name: /기출/ }).isVisible());
    expect(hasHookOrChip).toBe(true);
    guards.assertNoErrors();
  });

  test('T1-F7-03: A/B experiment dashboard panel displays Variant A vs B metrics', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-ab-experiment');
    await expect(panel).toBeVisible();

    const text = await panel.innerText();
    expect(text).toMatch(AB_VARIANT_A_LABEL_RX);
    expect(text).toMatch(AB_VARIANT_B_LABEL_RX);
    expect(extractPercentages(text).length).toBeGreaterThanOrEqual(2);
    guards.assertNoErrors();
  });

  test('T1-F7-04: Variant B outperforms Variant A with sample size and conditions', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-ab-experiment');
    const text = await panel.innerText();

    const sampleSize = extractSampleSize(text);
    expect(sampleSize).not.toBeNull();
    expect(sampleSize ?? 0).toBeGreaterThan(0);
    expect(text).toMatch(/조건|표본|시나리오|지속|전환/i);

    const rateA = extractLabeledPercentage(text, AB_VARIANT_A_LABEL_RX, AB_VARIANT_B_LABEL_RX);
    const rateB = extractLabeledPercentage(text, AB_VARIANT_B_LABEL_RX, AB_VARIANT_A_LABEL_RX);
    expect(rateA, 'A/B panel must display Variant A percentage').not.toBeNull();
    expect(rateB, 'A/B panel must display Variant B percentage').not.toBeNull();
    expect(rateA!).toBeGreaterThanOrEqual(0);
    expect(rateB!).toBeLessThanOrEqual(100);
    expect(rateB!).toBeGreaterThan(rateA!);
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F8: Log Export & Funnel/Failure Table UI (5 tests)', () => {
  test('T1-F8-01: Funnel & failures panel displays stage-by-stage drop-off breakdown', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-funnel-failures');
    await expect(panel).toBeVisible();

    const text = await panel.innerText();
    expect(text).toMatch(/진입|핵심|꼬리물기|전환|이탈/);
    expect(text).toMatch(/\d+/);
    guards.assertNoErrors();
  });

  test('T1-F8-02: Failure query table lists unrecognized queries, failure types, and fixes', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-funnel-failures');
    const text = await panel.innerText();

    expect(text).toMatch(/실패|미인식|오분류|Fallback|유형|개선/i);
    expect(text).toMatch(/동의어|추가|학습|규칙|보완|확장|안내/i);
    guards.assertNoErrors();
  });

  test('T1-F8-03: export-logs-json downloads a valid .json file', async ({ page }, testInfo) => {
    const guards = await openApp(page);
    const { filename, parsed } = await exportSessionLogsJson(page, testInfo);

    expect(filename.toLowerCase()).toMatch(/\.json$/);
    expect(parsed).not.toBeNull();
    expect(typeof parsed).toBe('object');
    guards.assertNoErrors();
  });

  test('T1-F8-04: Live chat turns and fallback queue items appear in exported JSON log', async ({
    page,
  }, testInfo) => {
    const guards = await openApp(page);
    await clickQuickReply(page, /일정/);
    await sendChatText(page, '주차장 위치 알려주세요');

    const { rawText, parsed } = await exportSessionLogsJson(page, testInfo);
    expect(rawText).toContain('주차장 위치 알려주세요');
    expect(rawText).toContain(EXACT_FALLBACK_COPY);

    const obj = parsed as Record<string, unknown>;
    const session = (
      obj.session && typeof obj.session === 'object' ? obj.session : obj
    ) as Record<string, unknown>;
    expect(Array.isArray(session.turns), 'Exported JSON must include session.turns array').toBe(
      true
    );
    expect(
      Array.isArray(session.operatorQueue),
      'Exported JSON must include session.operatorQueue array'
    ).toBe(true);
    const serializedQueue = JSON.stringify(session.operatorQueue);
    expect(serializedQueue).toContain('주차장 위치 알려주세요');
    guards.assertNoErrors();
  });

  test('T1-F8-05: Panel updates/remains consistent across knowledge mode toggles', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'baseline');
    const panel = await openDashboardPanel(page, 'panel-funnel-failures');
    await expect(panel).toBeVisible();
    const baselineText = (await panel.innerText()).trim();
    expect(baselineText.length).toBeGreaterThan(20);
    expect(baselineText).toMatch(/이탈|퍼널|실패/);
    expect(baselineText).toMatch(/\d+/);
    expect(baselineText).not.toMatch(/\b(NaN|Infinity|undefined|null)\b/);

    await setKnowledgeMode(page, 'tuned');
    await expect(panel).toBeVisible();
    const tunedText = (await panel.innerText()).trim();
    expect(tunedText.length).toBeGreaterThan(20);
    expect(tunedText).toMatch(/이탈|퍼널|실패/);
    expect(tunedText).toMatch(/\d+/);
    expect(tunedText).not.toMatch(/\b(NaN|Infinity|undefined|null)\b/);
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F9: 30-Inquiry/Day Workload Deflection UI (4 tests)', () => {
  test('T1-F9-01: Workload panel displays 30-inquiry/day simulation baseline', async ({ page }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    await expect(panel).toBeVisible();

    const text = await panel.innerText();
    expect(text).toMatch(/30\s*건|일평균\s*30/);
    guards.assertNoErrors();
  });

  test('T1-F9-02: Displays automated deflection rate vs operator handoff rate', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    const text = await panel.innerText();

    expect(text).toMatch(/자동|절감|봇\s*처리/);
    expect(text).toMatch(/운영진|전달|에스컬레이션|직접/);
    expect(extractPercentages(text).length).toBeGreaterThanOrEqual(2);
    guards.assertNoErrors();
  });

  test('T1-F9-03: Reflects ~70% core-intent distribution and baseline vs tuned deflection lift', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    const text = await panel.innerText();

    expect(text).toMatch(/70\s*%|3대\s*핵심|개선\s*전|개선\s*후|Baseline|Tuned/i);
    const pcts = extractPercentages(text);
    expect(pcts.length).toBeGreaterThanOrEqual(2);
    guards.assertNoErrors();
  });

  test('T1-F9-04: Daily counts/rates in workload panel are arithmetically coherent', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    const text = await panel.innerText();

    const pcts = extractPercentages(text);
    expect(pcts.length).toBeGreaterThanOrEqual(2);
    for (const p of pcts) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(100);
    }

    const autoLabel = /자동|절감|봇\s*처리/;
    const escLabel = /운영진|전달|에스컬레이션|직접\s*(?:전달|응대|처리|연결)/;

    const hasTableHeaders = (await panel.locator('table thead th').count()) > 0;
    const autoCol = hasTableHeaders
      ? await extractTableColumnValues(panel, autoLabel)
      : { percentages: [], counts: [] };
    const escCol = hasTableHeaders
      ? await extractTableColumnValues(panel, escLabel)
      : { percentages: [], counts: [] };

    const autoPcts =
      autoCol.percentages.length > 0
        ? autoCol.percentages
        : extractAllLabeledPercentages(text, autoLabel, escLabel);
    const escPcts =
      escCol.percentages.length > 0
        ? escCol.percentages
        : extractAllLabeledPercentages(text, escLabel, autoLabel);
    const autoCounts =
      autoCol.counts.length > 0
        ? autoCol.counts
        : extractAllLabeledCounts(text, autoLabel, escLabel);
    const escCounts =
      escCol.counts.length > 0
        ? escCol.counts
        : extractAllLabeledCounts(text, escLabel, autoLabel);

    const hasAnchoredPctSum = autoPcts.some((a) =>
      escPcts.some((e) => Math.abs(a + e - 100) <= 0.6)
    );
    const hasAnchoredCountSum = autoCounts.some((a) =>
      escCounts.some((e) => Math.abs(a + e - 30) <= 0.6)
    );

    expect(
      hasAnchoredPctSum || hasAnchoredCountSum,
      'Auto-deflection + operator escalation must sum to ~100% or ~30건'
    ).toBe(true);
    guards.assertNoErrors();
  });
});

test.describe('Tier 1 — F10: Honesty, Provenance & Editorial UI (5 tests)', () => {
  test('T1-F10-01: Honesty banner is visible and displays 2026-11-30 ~ 2026-12-01', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const banner = page.getByTestId('honesty-banner');
    await expect(banner).toBeVisible();

    const text = await banner.innerText();
    expect(text).toContain('2026-11-30');
    expect(text).toContain('2026-12-01');
    guards.assertNoErrors();
  });

  test('T1-F10-02: Honesty banner explicitly states post-application showcase provenance', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const text = await page.getByTestId('honesty-banner').innerText();

    expect(text).toMatch(/지원\s*후|면접\s*대비|시뮬레이션|실증|재현/);
    assertHonestProvenanceText(text, { requireBothDates: true });
    guards.assertNoErrors();
  });

  test('T1-F10-03: Document metadata (lang="ko", non-empty title) and clean hydration', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const lang = await page.locator('html').getAttribute('lang');
    expect(lang).toMatch(/^ko/i);

    const title = await page.title();
    expect(title.trim().length).toBeGreaterThan(0);
    guards.assertNoErrors();
  });

  test('T1-F10-04: Separates live interactive chat pane from benchmark simulation dashboard', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await sendChatText(page, '활동비 얼마인가요?');
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');

    await expect(page.getByTestId('chat-messages')).toBeVisible();
    await expect(panel).toBeVisible();
    expect(await panel.innerText()).toMatch(/표본|조건|데이터셋|시뮬레이션|평가/);
    guards.assertNoErrors();
  });

  test('T1-F10-06: Desktop (1440x900) editorial layout renders with zero horizontal overflow', async ({
    page,
  }) => {
    const guards = await openApp(page, { viewport: { width: 1440, height: 900 } });
    await assertNoHorizontalOverflow(page);
    await expect(page.getByTestId('honesty-banner')).toBeVisible();
    await expect(page.getByTestId('chat-messages')).toBeVisible();
    guards.assertNoErrors();
  });
});

test.describe.serial('Tier 1 — F6-F10 CLI Eval & Artifact Verification (8 tests)', () => {
  test('T1-F6-05: npm run eval executes cleanly and writes both report artifacts', async () => {
    await runEvalCli();
    const { jsonRaw, json, markdown } = await readEvalArtifacts();

    expect(jsonRaw.trim().length).toBeGreaterThan(0);
    expect(markdown.trim().length).toBeGreaterThan(0);
    expect(typeof json).toBe('object');
  });

  test('T1-F6-06: CLI utterance eval metrics report N >= 40, conditions, and UI parity', async ({
    page,
  }) => {
    await runEvalCli();
    const { json } = await readEvalArtifacts();

    const sections = collectMetadataSections(json);
    const utteranceSection = sections.find(
      (s) => typeof s.sampleSize === 'number' && s.sampleSize >= 40
    );
    expect(utteranceSection).toBeDefined();
    expect(String(utteranceSection?.conditions ?? '')).not.toBe('');
    expect(String(utteranceSection?.generatedAt ?? '')).toMatch(/2026-11-30|2026-12-01/);

    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    const uiText = await panel.innerText();
    const uiSample = extractSampleSize(uiText);
    expect(uiSample ?? 0).toBeGreaterThanOrEqual(40);
    guards.assertNoErrors();
  });

  test('T1-F7-05: CLI eval-report.json includes A/B experiment metrics & metadata', async () => {
    await runEvalCli();
    const { json, jsonRaw } = await readEvalArtifacts();

    expect(jsonRaw).toMatch(/variant_a|variantA|A안/i);
    expect(jsonRaw).toMatch(/variant_b|variantB|B안/i);
    const sections = collectMetadataSections(json);
    expect(sections.length).toBeGreaterThanOrEqual(2);
    for (const sec of sections) {
      if (typeof sec.sampleSize === 'number') {
        expect(sec.sampleSize).toBeGreaterThan(0);
      }
      if ('conditions' in sec) {
        expect(String(sec.conditions)).not.toBe('');
      }
    }
  });

  test('T1-F7-06: CLI EVALUATION.md summarizes A/B copy comparison with N and conditions', async () => {
    await runEvalCli();
    const { markdown } = await readEvalArtifacts();

    expect(markdown).toMatch(/A\/B|A·B|Variant\s*A/i);
    expect(markdown).toMatch(/Variant\s*B|B안|문구\s*B/i);
    expect(markdown).toMatch(/%/);
    expect(markdown).toMatch(/조건|표본|N\s*[:=]/i);
  });

  test('T1-F8-06: CLI artifacts include funnel drop-off and failed-query analysis with metadata', async () => {
    await runEvalCli();
    const { jsonRaw, markdown } = await readEvalArtifacts();

    expect(jsonRaw).toMatch(/funnel|stage|dropoff|drop_off|fail/i);
    expect(markdown).toMatch(/이탈|퍼널|실패/);
    expect(markdown).toMatch(/조건|표본|N\s*[:=]/i);
  });

  test('T1-F9-05: CLI eval-report.json outputs 30/day workload simulation with sampleSize', async () => {
    await runEvalCli();
    const { json } = await readEvalArtifacts();

    const sections = collectMetadataSections(json);
    const workloadSection = sections.find((s) => s.sampleSize === 30);
    expect(
      workloadSection,
      'eval-report.json must contain a metric section with sampleSize === 30'
    ).toBeDefined();
    expect(String(workloadSection?.conditions ?? '').trim().length).toBeGreaterThan(0);

    const rates = findNumbersByKeyPattern(workloadSection, /rate|deflect|auto|handoff|escalat/i);
    expect(rates.length).toBeGreaterThanOrEqual(2);
  });

  test('T1-F9-06: CLI EVALUATION.md documents 30/day deflection metrics matching UI', async ({
    page,
  }) => {
    await runEvalCli();
    const { json, markdown } = await readEvalArtifacts();
    expect(markdown).toContain('30');

    const workloadSection =
      (json.workload30 as Record<string, unknown> | undefined) ??
      collectMetadataSections(json).find((s) => s.sampleSize === 30);
    expect(workloadSection).toBeDefined();
    const cliRates = extractSectionArmRates(
      workloadSection,
      /autoResolvedRate|accurateAutoResolvedRate|operatorEscalationRate|deflect|handoff|escalat/i
    );
    expect(cliRates.all.length).toBeGreaterThanOrEqual(2);

    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    const uiPcts = extractPercentages(await panel.innerText());

    if (cliRates.baseline.length > 0 && cliRates.tuned.length > 0) {
      expect(
        cliRates.baseline.some((c) => uiPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 baseline rate within 0.1%'
      ).toBe(true);
      expect(
        cliRates.tuned.some((c) => uiPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 tuned rate within 0.1%'
      ).toBe(true);
    } else {
      expect(
        cliRates.all.some((c) => uiPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 rate within 0.1%'
      ).toBe(true);
    }
    guards.assertNoErrors();
  });

  test('T1-F10-05: CLI EVALUATION.md and eval-report.json carry honest 2026-11-30 ~ 2026-12-01 provenance', async () => {
    await runEvalCli();
    const { jsonRaw, markdown } = await readEvalArtifacts();

    assertHonestProvenanceText(markdown);
    assertHonestProvenanceText(jsonRaw);
    expect(markdown).toMatch(/조건|표본|N\s*[:=]/i);
  });
});
