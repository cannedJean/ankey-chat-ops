import { expect, test } from '@playwright/test';
import {
  AB_VARIANT_A_LABEL_RX,
  AB_VARIANT_B_LABEL_RX,
  EXACT_FALLBACK_COPY,
  EXACT_SCHEDULE_HOOK_COPY,
  INTENT_SEMANTIC_ORACLES,
  assertHonestProvenanceText,
  clickQuickReply,
  collectMetadataSections,
  exportSessionLogsJson,
  extractPercentages,
  extractSampleSize,
  extractSectionArmRates,
  getBotMessages,
  getQueueItems,
  getUserMessages,
  openApp,
  openDashboardPanel,
  readEvalArtifacts,
  runEvalCli,
  sendChatText,
  sendWithKoreanImeGuard,
  setAbVariant,
  setAbVariantIfVisible,
  setKnowledgeMode,
  setToneMode,
  triggerQuickReplyOrText,
} from './helpers/ui';

test.describe('Tier 3 — Cross-Feature Pairwise Combinations (T3-01..T3-12, T3-14)', () => {
  test('T3-01: Core Intent (일정) x Tone Switch (v1_stiff <-> v2_mascot) [F1, F4]', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v1_stiff');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const v1Reply = await triggerQuickReplyOrText(page, /일정/, '일정 안내');
    expect(v1Reply.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(v1Reply.botText).not.toContain('긴장되시죠?');

    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const v2Reply = await triggerQuickReplyOrText(page, /일정/, '일정 안내');
    expect(v2Reply.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(v2Reply.botText).not.toBe(v1Reply.botText);
    expect(v2Reply.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    guards.assertNoErrors();
  });

  test('T3-02: Knowledge Toggle (baseline <-> tuned) x "돈 내야 하나요?" + Operator Queue Differential [F2, F5]', async ({
    page,
  }) => {
    const guards = await openApp(page);

    await setKnowledgeMode(page, 'baseline');
    const q0 = await getQueueItems(page).count();

    const baseReply = await sendChatText(page, '돈 내야 하나요?');
    expect(baseReply.botText).toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(q0 + 1);

    await setKnowledgeMode(page, 'tuned');
    const tunedReply = await sendChatText(page, '돈 내야 하나요?');
    expect(tunedReply.botText).not.toContain('아직 모르는 내용이에요');
    expect(tunedReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    await expect(getQueueItems(page)).toHaveCount(q0 + 1);
    guards.assertNoErrors();
  });

  test('T3-03: Core Intent -> Follow-up Hook Chips -> JSON Log Export [F1, F3, F8]', async ({
    page,
  }, testInfo) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const sched = await clickQuickReply(page, /일정/);
    expect(sched.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);

    const tips = await clickQuickReply(page, /기출/);
    expect(tips.botText).toMatch(INTENT_SEMANTIC_ORACLES.interviewTips);

    const apply = await triggerQuickReplyOrText(page, /지원서|링크/, '지원서 작성 링크 알려주세요');
    expect(apply.botText).toMatch(INTENT_SEMANTIC_ORACLES.applyLink);

    const { rawText, parsed } = await exportSessionLogsJson(page, testInfo);
    expect(parsed).not.toBeNull();
    expect(rawText).toMatch(/일정/);
    expect(rawText).toMatch(/기출/);
    guards.assertNoErrors();
  });

  test('T3-04: A/B Selector (variant_a_dry <-> variant_b_hook) x Live Chat Hooks & Dashboard Panel [F3, F4, F7]', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');

    await setAbVariant(page, 'variant_a_dry');
    const replyA = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');
    expect(replyA.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);

    await setAbVariant(page, 'variant_b_hook');
    const replyB = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');
    expect(replyB.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(replyB.botText).not.toBe(replyA.botText);
    expect(replyB.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);

    const hasHookChips =
      (await page
        .getByTestId('quick-replies')
        .getByRole('button', { name: /기출|지원서|면접/ })
        .count()) >= 1;
    expect(hasHookChips).toBe(true);

    const panel = await openDashboardPanel(page, 'panel-ab-experiment');
    const panelText = await panel.innerText();
    expect(panelText).toMatch(AB_VARIANT_A_LABEL_RX);
    expect(panelText).toMatch(AB_VARIANT_B_LABEL_RX);
    expect(panelText).not.toMatch(/\b(NaN|undefined|null)\b/);
    guards.assertNoErrors();
  });

  test('T3-05: Fallback -> Quick Menu Recovery -> Valid Intent -> JSON Log Export [F1, F5, F8]', async ({
    page,
  }, testInfo) => {
    const guards = await openApp(page);

    const fb = await sendChatText(page, '동방 위치가 어디예요?');
    expect(fb.botText).toContain(EXACT_FALLBACK_COPY);
    await expect(page.getByTestId('operator-queue')).toContainText('동방 위치가 어디예요?');

    const eligBtn = page.getByTestId('quick-replies').getByRole('button', { name: '지원자격 안내' });
    await expect(eligBtn).toBeVisible();
    const recovered = await clickQuickReply(page, '지원자격 안내');
    expect(recovered.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(recovered.botText).not.toContain(EXACT_FALLBACK_COPY);

    const { rawText } = await exportSessionLogsJson(page, testInfo);
    expect(rawText).toContain('동방 위치가 어디예요?');
    expect(rawText).toContain('지원자격 안내');
    guards.assertNoErrors();
  });

  test('T3-06: Negation/Exclusion ("일정 말고 회비 알려줘") x tuned Mode x Tone (v1 <-> v2) [F2, F4, F5]', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');
    const q0 = await getQueueItems(page).count();

    await setToneMode(page, 'v1_stiff');
    const replyV1 = await sendChatText(page, '일정 말고 회비 알려줘');
    expect(replyV1.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(replyV1.botText).not.toContain('면접은 O일이에요!');
    expect(replyV1.botText).not.toContain(EXACT_FALLBACK_COPY);

    await setToneMode(page, 'v2_mascot');
    const replyV2 = await sendChatText(page, '일정 말고 회비 알려줘');
    expect(replyV2.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(replyV2.botText).not.toContain('면접은 O일이에요!');
    expect(replyV2.botText).not.toContain(EXACT_FALLBACK_COPY);
    expect(replyV2.botText).not.toBe(replyV1.botText);
    await expect(getQueueItems(page)).toHaveCount(q0);
    guards.assertNoErrors();
  });

  test('T3-07: False-Positive Substring Trap ("활동복 사이즈") x tuned Mode x Operator Queue [F2, F5]', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');
    const q0 = await getQueueItems(page).count();

    const { botText } = await sendChatText(page, '활동복 사이즈');
    expect(botText).toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(q0 + 1);
    await expect(page.getByTestId('operator-queue')).toContainText('활동복 사이즈');
    guards.assertNoErrors();
  });

  test('T3-08: Dashboard Tab Cycling Preserves Live Chat & Operator Queue State [F1, F5, F6, F7, F8, F9]', async ({
    page,
  }) => {
    const guards = await openApp(page);

    await clickQuickReply(page, '활동비 안내');
    await sendChatText(page, '노트북 꼭 맥북이어야 하나요?');

    const userCount = await getUserMessages(page).count();
    const botCount = await getBotMessages(page).count();
    const queueCount = await getQueueItems(page).count();
    expect(queueCount).toBeGreaterThanOrEqual(1);

    for (const panelId of [
      'panel-utterance-eval',
      'panel-ab-experiment',
      'panel-funnel-failures',
      'panel-workload-30',
    ] as const) {
      const panel = await openDashboardPanel(page, panelId);
      await expect(panel).toBeVisible();
      expect((await panel.innerText()).trim().length).toBeGreaterThan(10);
    }

    await expect(getUserMessages(page)).toHaveCount(userCount);
    await expect(getBotMessages(page)).toHaveCount(botCount);
    await expect(getQueueItems(page)).toHaveCount(queueCount);
    await expect(page.getByTestId('operator-queue')).toContainText('노트북 꼭 맥북이어야 하나요?');
    guards.assertNoErrors();
  });

  test('T3-09: Colloquial Synonym ("참가비 있어요?") x tuned Mode x Tone (v1 <-> v2) [F2, F4]', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    await setToneMode(page, 'v1_stiff');
    const replyV1 = await sendChatText(page, '참가비 있어요?');
    expect(replyV1.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(replyV1.botText).not.toContain(EXACT_FALLBACK_COPY);

    await setToneMode(page, 'v2_mascot');
    const replyV2 = await sendChatText(page, '참가비 있어요?');
    expect(replyV2.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(replyV2.botText).not.toContain(EXACT_FALLBACK_COPY);
    expect(replyV2.botText).not.toBe(replyV1.botText);
    guards.assertNoErrors();
  });

  test('T3-10: Operator Queue Triage + Funnel/Failure Table Alignment [F5, F8]', async ({
    page,
  }) => {
    const guards = await openApp(page);

    await sendChatText(page, '면접 복장은 자유인가요?');
    const items = getQueueItems(page);
    await expect(items).toHaveCount(1);
    const firstItem = items.first();
    await expect(firstItem).toContainText('면접 복장은 자유인가요?');

    const triageBtn = firstItem.getByRole('button', { name: /검수|확인|완료|처리/ }).first();
    if ((await triageBtn.count()) > 0 && (await triageBtn.isVisible())) {
      await triageBtn.click();
      await expect(firstItem).toContainText('면접 복장은 자유인가요?');
    }

    const panel = await openDashboardPanel(page, 'panel-funnel-failures');
    await expect(panel).toBeVisible();
    expect(await panel.innerText()).toMatch(/이탈|퍼널|실패/);
    guards.assertNoErrors();
  });

  test('T3-11: Cross-Panel Quantitative Integrity & Honesty Provenance [F6, F7, F9, F10]', async ({
    page,
  }) => {
    const guards = await openApp(page);

    const bannerText = await page.getByTestId('honesty-banner').innerText();
    assertHonestProvenanceText(bannerText, { requireBothDates: true });

    const evalPanel = await openDashboardPanel(page, 'panel-utterance-eval');
    const evalText = await evalPanel.innerText();
    expect(extractSampleSize(evalText) ?? 0).toBeGreaterThanOrEqual(40);
    expect(evalText).not.toMatch(/\b(NaN|undefined|null)\b/);

    const abPanel = await openDashboardPanel(page, 'panel-ab-experiment');
    const abText = await abPanel.innerText();
    expect(abText).toMatch(AB_VARIANT_A_LABEL_RX);
    expect(abText).toMatch(AB_VARIANT_B_LABEL_RX);
    expect(abText).not.toMatch(/\b(NaN|undefined|null)\b/);

    const workPanel = await openDashboardPanel(page, 'panel-workload-30');
    const workText = await workPanel.innerText();
    expect(workText).toContain('30');
    expect(workText).not.toMatch(/\b(NaN|undefined|null)\b/);
    guards.assertNoErrors();
  });

  test('T3-12: Gibberish ("ㅁㄴㅇㄹ") -> Fallback -> Schedule Recovery -> Follow-up Chip Chain [F1, F3, F4, F5]', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const fb = await sendChatText(page, 'ㅁㄴㅇㄹ');
    expect(fb.botText).toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(1);

    const sched = await clickQuickReply(page, '일정 안내');
    expect(sched.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);

    const tips = await clickQuickReply(page, /기출/);
    expect(tips.botText).toMatch(INTENT_SEMANTIC_ORACLES.interviewTips);
    expect(tips.botText).not.toContain(EXACT_FALLBACK_COPY);
    guards.assertNoErrors();
  });

  test('T3-14: Korean IME Composition Guard + Typo/Spacing ("활동비얼마", "비전공자도 지원 가능한가요?") [F1, F2, F10]', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const imeQuery = '비전공자도 지원 가능한가요?';
    const r1 = await sendWithKoreanImeGuard(page, imeQuery);
    await expect(r1.userTurn).toContainText(imeQuery);
    expect(r1.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(r1.botText).not.toContain(EXACT_FALLBACK_COPY);

    const r2 = await sendChatText(page, '활동비얼마');
    expect(r2.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(r2.botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });
});

test.describe.serial('Tier 3 — CLI Eval Parity (T3-13)', () => {
  test('T3-13: CLI npm run eval <-> Web Dashboard 1:1 Parity [F6, F7, F8, F9, F10]', async ({
    page,
  }) => {
    await runEvalCli();
    const { jsonRaw, json, markdown } = await readEvalArtifacts();

    assertHonestProvenanceText(markdown);
    assertHonestProvenanceText(jsonRaw);

    const sections = collectMetadataSections(json);
    const uttSec =
      (json.utteranceEval as Record<string, unknown> | undefined) ??
      sections.find((s) => typeof s.sampleSize === 'number' && s.sampleSize >= 40);
    const workSec =
      (json.workload30 as Record<string, unknown> | undefined) ??
      sections.find((s) => s.sampleSize === 30);
    expect(uttSec).toBeDefined();
    expect(workSec).toBeDefined();

    const uttCliRates = extractSectionArmRates(uttSec, /accuracyRate/i);
    const workCliRates = extractSectionArmRates(
      workSec,
      /autoResolvedRate|accurateAutoResolvedRate|operatorEscalationRate|deflect|handoff|escalat/i
    );
    expect(uttCliRates.all.length).toBeGreaterThanOrEqual(2);
    expect(workCliRates.all.length).toBeGreaterThanOrEqual(2);

    const guards = await openApp(page);
    const evalPanel = await openDashboardPanel(page, 'panel-utterance-eval');
    const evalUiPcts = extractPercentages(await evalPanel.innerText());
    expect(
      uttCliRates.all.every((c) => evalUiPcts.some((u) => Math.abs(u - c) <= 0.1)),
      'UI utterance panel must match CLI utteranceEval baseline & tuned accuracy rates within 0.1%'
    ).toBe(true);

    await openDashboardPanel(page, 'panel-ab-experiment');
    const workPanel = await openDashboardPanel(page, 'panel-workload-30');
    const workText = await workPanel.innerText();
    expect(workText).toContain('30');
    const workUiPcts = extractPercentages(workText);
    if (workCliRates.baseline.length > 0 && workCliRates.tuned.length > 0) {
      expect(
        workCliRates.baseline.some((c) => workUiPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 baseline rate within 0.1%'
      ).toBe(true);
      expect(
        workCliRates.tuned.some((c) => workUiPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 tuned rate within 0.1%'
      ).toBe(true);
    } else {
      expect(
        workCliRates.all.some((c) => workUiPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 rate within 0.1%'
      ).toBe(true);
    }
    guards.assertNoErrors();
  });
});
