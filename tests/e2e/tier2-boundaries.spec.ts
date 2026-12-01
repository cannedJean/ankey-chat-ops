import { expect, test } from '@playwright/test';
import {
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
  getBotMessages,
  getChatInput,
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

test.describe('Tier 2 — F1 Boundaries: Core Intents & Input Mechanics (5 tests)', () => {
  test('T2-F1-01: Korean IME Enter guard blocks composing Enter and submits after compositionend', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { userTurn, botText } = await sendWithKoreanImeGuard(page, '일정');
    await expect(userTurn).toContainText('일정');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F1-02: Leading/trailing and excessive whitespace classifies cleanly', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '   일정    알려주세요   ');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F1-03: Zero-space concatenated queries classify fee and eligibility', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const feeReply = await sendChatText(page, '활동비얼마에요');
    expect(feeReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(feeReply.botText).not.toContain(EXACT_FALLBACK_COPY);

    const eligReply = await sendChatText(page, '지원자격알려주세요');
    expect(eligReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(eligReply.botText).not.toContain(EXACT_FALLBACK_COPY);

    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F1-04: >500-char preamble before core intent stays responsive and classifies fee', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const longQuery = `${'안녕하세요! '.repeat(70)}활동비가 얼마인지 알려주세요`;
    expect(longQuery.length).toBeGreaterThan(500);

    const { botText } = await sendChatText(page, longQuery);
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F1-05: Rapid consecutive quick-reply turns maintain strict 1:1 pairing and order', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const initialUserCount = await getUserMessages(page).count();
    const initialBotCount = await getBotMessages(page).count();

    const r1 = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');
    const r2 = await triggerQuickReplyOrText(page, '활동비 안내', '활동비 안내');
    const r3 = await triggerQuickReplyOrText(page, '지원자격 안내', '지원자격 안내');

    await expect(getUserMessages(page)).toHaveCount(initialUserCount + 3);
    await expect(getBotMessages(page)).toHaveCount(initialBotCount + 3);

    expect(r1.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(r2.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(r3.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F2 Boundaries: Typos, Negation/Exclusion & Substring Guards (7 tests)', () => {
  test('T2-F2-01: Korean typos in intent keywords resolve without fallback in tuned mode', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const r1 = await sendChatText(page, '활도비 얼마예요?');
    expect(r1.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(r1.botText).not.toContain(EXACT_FALLBACK_COPY);

    const r2 = await sendChatText(page, '참가비잇어요?');
    expect(r2.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(r2.botText).not.toContain(EXACT_FALLBACK_COPY);

    const r3 = await sendChatText(page, '일정알려조');
    expect(r3.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(r3.botText).not.toContain(EXACT_FALLBACK_COPY);

    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F2-02: Collapsed and over-spaced @회비_동의어 resolve to fee', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const r1 = await sendChatText(page, '돈내야하나요?');
    expect(r1.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(r1.botText).not.toContain(EXACT_FALLBACK_COPY);

    const r2 = await sendChatText(page, '회 비 있 나 요');
    expect(r2.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(r2.botText).not.toContain(EXACT_FALLBACK_COPY);

    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F2-03: Negation/exclusion "일정 말고 회비" resolves to fee, not schedule', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '일정 말고 회비');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    expect(botText).not.toContain('면접은 O일이에요');
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F2-04: Reverse negation "활동비 말고 일정 알려주세요" resolves to schedule', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '활동비 말고 일정 알려주세요');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F2-05: Substring false-positive guard rejects "활동복 사이즈" to fallback', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '활동복 사이즈');
    expect(botText).toContain(EXACT_FALLBACK_COPY);
    const items = getQueueItems(page);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText('활동복 사이즈');
    guards.assertNoErrors();
  });

  test('T2-F2-06: Substring/adjacent trap rejects "회식" to fallback', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '회식');
    expect(botText).toContain(EXACT_FALLBACK_COPY);
    const items = getQueueItems(page);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText('회식');
    guards.assertNoErrors();
  });

  test('T2-F2-07: Punctuation and noise around valid intent "??!! 돈 내야 하나요??!!"', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '??!! 돈 내야 하나요??!!');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F3 Boundaries: Follow-up Chains & Hooks (5 tests)', () => {
  test('T2-F3-01: Follow-up hook still fires after baseline -> tuned recovery', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'baseline');
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const fallback = await sendChatText(page, '돈 내야 하나요?');
    expect(fallback.botText).toContain(EXACT_FALLBACK_COPY);

    await setKnowledgeMode(page, 'tuned');
    const sched = await sendChatText(page, '면접 일정 언제에요?');
    expect(sched.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    expect(
      await page.getByTestId('quick-replies').getByRole('button').count()
    ).toBeGreaterThanOrEqual(1);
    guards.assertNoErrors();
  });

  test('T2-F3-02: Free-text follow-up request for interview tips', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');
    await setToneMode(page, 'v2_mascot');

    await clickQuickReply(page, '일정 안내');
    const tipReply = await sendChatText(page, '작년 기출 질문 알려주세요');
    expect(tipReply.botText).toMatch(INTENT_SEMANTIC_ORACLES.interviewTips);
    expect(tipReply.botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F3-03: Multi-step follow-up chain across 4 consecutive turns', async ({ page }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const t1 = await clickQuickReply(page, '일정 안내');
    const t2 = await clickQuickReply(page, /기출|면접/);
    const t3 = await triggerQuickReplyOrText(page, /지원서|링크/, '지원서 작성 링크 알려주세요');
    const t4 = await triggerQuickReplyOrText(page, '활동비 안내', '활동비 안내');

    for (const t of [t1, t2, t3, t4]) {
      expect(t.botText).not.toContain(EXACT_FALLBACK_COPY);
    }
    await expect(page.getByTestId('quick-replies')).toBeVisible();
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F3-04: v1_stiff vs v2_mascot follow-up hook boundary', async ({ page }) => {
    const guards = await openApp(page);
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await setToneMode(page, 'v1_stiff');
    const v1Reply = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    await setToneMode(page, 'v2_mascot');
    const v2Reply = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    expect(v1Reply.botText).not.toContain('긴장되시죠?');
    expect(v2Reply.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    guards.assertNoErrors();
  });

  test('T2-F3-05: Direct free-text request for application link', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '지원서 작성 링크 어디서 보나요?');
    expect(botText).toMatch(INTENT_SEMANTIC_ORACLES.applyLink);
    expect(botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F4 Boundaries: Tone Switch Edge Cases (5 tests)', () => {
  test('T2-F4-01: Toggling tone on empty session (0 turns) emits zero turns and zero errors', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const initialUsers = await getUserMessages(page).count();

    await setToneMode(page, 'v1_stiff');
    await setToneMode(page, 'v2_mascot');
    await setToneMode(page, 'v1_stiff');

    await expect(getUserMessages(page)).toHaveCount(initialUsers);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('T2-F4-02: Tone switch immediately after fallback turn applies to next turn', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await setToneMode(page, 'v1_stiff');
    const fb = await sendChatText(page, '알 수 없는 질문입니다');
    expect(fb.botText).toContain(EXACT_FALLBACK_COPY);

    await setToneMode(page, 'v2_mascot');
    const sched = await clickQuickReply(page, '일정 안내');
    expect(sched.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    guards.assertNoErrors();
  });

  test('T2-F4-03: Idempotent double-click on active tone toggle produces clean response', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await setToneMode(page, 'v2_mascot');
    await setToneMode(page, 'v2_mascot');

    const { botText } = await clickQuickReply(page, '일정 안내');
    expect(botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    guards.assertNoErrors();
  });

  test('T2-F4-04: All 3 core intents differ between v1_stiff and v2_mascot in same session', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await setToneMode(page, 'v1_stiff');
    const v1Sched = (await triggerQuickReplyOrText(page, '일정 안내', '일정 안내')).botText;
    const v1Fee = (await triggerQuickReplyOrText(page, '활동비 안내', '활동비 안내')).botText;
    const v1Elig = (await triggerQuickReplyOrText(page, '지원자격 안내', '지원자격 안내')).botText;

    await setToneMode(page, 'v2_mascot');
    const v2Sched = (await triggerQuickReplyOrText(page, '일정 안내', '일정 안내')).botText;
    const v2Fee = (await triggerQuickReplyOrText(page, '활동비 안내', '활동비 안내')).botText;
    const v2Elig = (await triggerQuickReplyOrText(page, '지원자격 안내', '지원자격 안내')).botText;

    expect(v1Sched).not.toBe(v2Sched);
    expect(v1Fee).not.toBe(v2Fee);
    expect(v1Elig).not.toBe(v2Elig);

    expect(v1Sched).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(v2Sched).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(v1Fee).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(v2Fee).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(v1Elig).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(v2Elig).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    guards.assertNoErrors();
  });

  test('T2-F4-05: Keyboard activation (focus + Enter) switches tone controls', async ({ page }) => {
    const guards = await openApp(page);
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const v1Btn = page.getByTestId('toggle-tone-v1');
    const v2Btn = page.getByTestId('toggle-tone-v2');

    await v1Btn.focus();
    await page.keyboard.press('Enter');
    const r1 = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    await v2Btn.focus();
    await page.keyboard.press('Enter');
    const r2 = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    expect(r1.botText).not.toBe(r2.botText);
    expect(r2.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F5 Boundaries: Fallback, Empty Inputs & XSS Guards (6 tests)', () => {
  test('T2-F5-01: Korean jamo gibberish "ㅁㄴㅇㄹ" triggers fallback and queue entry', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, 'ㅁㄴㅇㄹ');
    expect(botText).toContain(EXACT_FALLBACK_COPY);
    const items = getQueueItems(page);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText('ㅁㄴㅇㄹ');
    guards.assertNoErrors();
  });

  test('T2-F5-02: Empty and whitespace-only inputs are ignored without creating turns or queue items', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const input = getChatInput(page);
    const sendBtn = page.getByTestId('chat-send');

    const initialUsers = await getUserMessages(page).count();
    const initialBots = await getBotMessages(page).count();

    for (const blank of ['', '   ', '\t\n']) {
      await input.click();
      await input.fill(blank);
      await input.press('Enter');
      if (await sendBtn.isEnabled()) {
        await sendBtn.click();
      }
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          })
      );
      await expect(getUserMessages(page)).toHaveCount(initialUsers);
      await expect(getBotMessages(page)).toHaveCount(initialBots);
      await expect(getQueueItems(page)).toHaveCount(0);
    }
    guards.assertNoErrors();
  });

  test('T2-F5-03: >500-char unrecognized query triggers fallback and preserves composer usability', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const longUnknown = '오늘 점심 메뉴 추천해주시고 근처 카페랑 날씨도 같이 알려주세요 '.repeat(15);
    expect(longUnknown.length).toBeGreaterThan(500);

    const { botText } = await sendChatText(page, longUnknown);
    expect(botText).toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(1);
    await expect(getChatInput(page)).toBeVisible();
    await expect(page.getByTestId('quick-replies')).toBeVisible();
    guards.assertNoErrors();
  });

  test('T2-F5-04: HTML/XSS-like payload renders safely as text without executing scripts', async ({
    page,
  }) => {
    const guards = await openApp(page);
    let dialogTriggered = false;
    page.on('dialog', async (dialog) => {
      dialogTriggered = true;
      await dialog.dismiss();
    });

    const payload = "<script>alert('xss')</script>";
    const { botText } = await sendChatText(page, payload);

    expect(dialogTriggered).toBe(false);
    expect(botText).toContain(EXACT_FALLBACK_COPY);
    const items = getQueueItems(page);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText(payload);
    guards.assertNoErrors();
  });

  test('T2-F5-05: Duplicate unrecognized queries in sequence record separate queue items cleanly', async ({
    page,
  }) => {
    const guards = await openApp(page);

    const r1 = await sendChatText(page, '학점 인정 되나요?');
    const r2 = await sendChatText(page, '학점 인정 되나요?');

    expect(r1.botText).toContain(EXACT_FALLBACK_COPY);
    expect(r2.botText).toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(2);
    guards.assertNoErrors();
  });

  test('T2-F5-06: Numeric-only gibberish "1234567890" triggers fallback and queue entry', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const { botText } = await sendChatText(page, '1234567890');
    expect(botText).toContain(EXACT_FALLBACK_COPY);
    const items = getQueueItems(page);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText('1234567890');
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F6 Boundaries: 40+ Utterance Eval Edge Cases (5 tests)', () => {
  test('T2-F6-01: Sample size lower-bound enforcement (N >= 40)', async ({ page }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    const text = await panel.innerText();

    const sampleSize = extractSampleSize(text);
    expect(sampleSize).not.toBeNull();
    expect(sampleSize ?? 0).toBeGreaterThanOrEqual(40);
    guards.assertNoErrors();
  });

  test('T2-F6-02: Finite percentage bounds [0, 100] and no NaN/undefined', async ({ page }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    const text = await panel.innerText();

    expect(text).not.toMatch(/\b(NaN|Infinity|undefined|null)\b/);
    const pcts = extractPercentages(text);
    expect(pcts.length).toBeGreaterThanOrEqual(2);
    for (const p of pcts) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(100);
    }
    guards.assertNoErrors();
  });

  test('T2-F6-03: Mandatory sample-size and measurement condition label on panel', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    const text = await panel.innerText();

    expect(text).toMatch(/N\s*[:=]|\d+\s*(?:건|개|문장|발화)/);
    expect(text).toMatch(/조건|데이터셋|측정|기준|시뮬레이션/);
    guards.assertNoErrors();
  });

  test('T2-F6-04: Non-trivial baseline (< 100%) and strictly positive tuning gain', async ({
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
    expect(baseline!).toBeLessThan(100);
    expect(tuned!).toBeLessThanOrEqual(100);
    expect(tuned! - baseline!).toBeGreaterThan(0);
    guards.assertNoErrors();
  });

  test('T2-F6-05: Mobile narrow viewport (375x812) renders panel without horizontal overflow', async ({
    page,
  }) => {
    const guards = await openApp(page, { viewport: { width: 375, height: 812 } });
    const panel = await openDashboardPanel(page, 'panel-utterance-eval');
    await expect(panel).toBeVisible();
    await assertNoHorizontalOverflow(page);
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F7 Boundaries: A/B Copy Experiment Edge Cases (5 tests)', () => {
  test('T2-F7-01: Rapid A/B variant toggling stability (A -> B -> A -> B)', async ({ page }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');

    await setAbVariant(page, 'variant_a_dry');
    await setAbVariant(page, 'variant_b_hook');
    await setAbVariant(page, 'variant_a_dry');
    await setAbVariant(page, 'variant_b_hook');

    const { botText } = await sendChatText(page, '일정 알려주세요');
    expect(botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    guards.assertNoErrors();
  });

  test('T2-F7-02: Both A and B variants gracefully handle all 3 core intents', async ({ page }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');

    for (const variant of ['variant_a_dry', 'variant_b_hook'] as const) {
      await setAbVariant(page, variant);
      const s = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');
      const f = await triggerQuickReplyOrText(page, '활동비 안내', '활동비 안내');
      const e = await triggerQuickReplyOrText(page, '지원자격 안내', '지원자격 안내');

      expect(s.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
      expect(f.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
      expect(e.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
      for (const reply of [s, f, e]) {
        expect(reply.botText).not.toContain(EXACT_FALLBACK_COPY);
      }
    }
    guards.assertNoErrors();
  });

  test('T2-F7-03: A/B metrics strictly bounded in [0, 100]% with explicit N & conditions', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-ab-experiment');
    const text = await panel.innerText();

    expect(text).not.toMatch(/\b(NaN|Infinity|undefined|null)\b/);
    const pcts = extractPercentages(text);
    expect(pcts.length).toBeGreaterThanOrEqual(2);
    for (const p of pcts) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(100);
    }
    expect(extractSampleSize(text) ?? 0).toBeGreaterThan(0);
    expect(text).toMatch(/조건|표본|시나리오|기준/);
    guards.assertNoErrors();
  });

  test('T2-F7-04: Variant A vs Variant B semantic differentiation on follow-up hook', async ({
    page,
  }) => {
    const guards = await openApp(page);
    await setToneMode(page, 'v2_mascot');

    await setAbVariant(page, 'variant_a_dry');
    const aReply = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    await setAbVariant(page, 'variant_b_hook');
    const bReply = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');

    expect(bReply.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    expect(aReply.botText).not.toBe(bReply.botText);
    guards.assertNoErrors();
  });

  test('T2-F7-05: Mobile viewport (375x812) A/B controls and panel zero overflow', async ({
    page,
  }) => {
    const guards = await openApp(page, { viewport: { width: 375, height: 812 } });
    await setAbVariant(page, 'variant_a_dry');
    await setAbVariant(page, 'variant_b_hook');
    const panel = await openDashboardPanel(page, 'panel-ab-experiment');
    await expect(panel).toBeVisible();
    await assertNoHorizontalOverflow(page);
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F8 Boundaries: Log Export & Funnel/Failure Table (6 tests)', () => {
  test('T2-F8-01: Empty session JSON export (0 user messages sent)', async ({ page }, testInfo) => {
    const guards = await openApp(page);
    const { filename, parsed } = await exportSessionLogsJson(page, testInfo);

    expect(filename.toLowerCase()).toMatch(/\.json$/);
    const obj = parsed as Record<string, unknown>;
    const session = (
      obj.session && typeof obj.session === 'object' ? obj.session : obj
    ) as Record<string, unknown>;
    expect(Array.isArray(session.turns), 'Exported JSON must contain turns array').toBe(true);
    expect(
      Array.isArray(session.operatorQueue),
      'Exported JSON must contain operatorQueue array'
    ).toBe(true);
    const turns = session.turns as unknown[];
    const userTurns = turns.filter(
      (t) => typeof t === 'object' && t !== null && (t as { role?: string }).role === 'user'
    );
    const queue = session.operatorQueue as unknown[];
    expect(userTurns.length).toBe(0);
    expect(queue.length).toBe(0);
    guards.assertNoErrors();
  });

  test('T2-F8-02: UTF-8 Korean, punctuation, and emoji round-trip in JSON export', async ({
    page,
  }, testInfo) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const feeQuery = '동아리 활동비 얼마에요?! 💸';
    const unknownQuery = '주차장 있어요? 🚗';

    await sendChatText(page, feeQuery);
    await sendChatText(page, unknownQuery);

    const { rawText } = await exportSessionLogsJson(page, testInfo);
    expect(rawText).toContain(feeQuery);
    expect(rawText).toContain(unknownQuery);
    expect(rawText).not.toContain('\uFFFD');
    guards.assertNoErrors();
  });

  test('T2-F8-03: Funnel stage numbers are non-negative and percentages bounded', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-funnel-failures');
    const text = await panel.innerText();

    expect(text).not.toMatch(/\b(NaN|Infinity|undefined|null)\b/);
    expect(text).not.toMatch(/-\d+(\.\d+)?\s*%(?![pP])/);
    for (const p of extractPercentages(text)) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(100);
    }
    guards.assertNoErrors();
  });

  test('T2-F8-04: Failure table rows contain complete diagnostic columns & metadata', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-funnel-failures');
    const text = await panel.innerText();

    expect(text).toMatch(/N\s*[:=]|\d+\s*(?:건|개|문장|발화)/);
    expect(text).toMatch(/조건|데이터셋|측정|시뮬레이션/);

    const rows = panel.locator('tbody tr');
    if ((await rows.count()) > 0) {
      const firstRowText = (await rows.first().innerText()).trim();
      expect(firstRowText.length).toBeGreaterThan(5);
    }
    guards.assertNoErrors();
  });

  test('T2-F8-05: Korean IME guard prevents duplicate turns in UI and JSON export', async ({
    page,
  }, testInfo) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');

    const query = '면접 일정 궁금해요';
    await sendWithKoreanImeGuard(page, query);

    const userTurns = getUserMessages(page);
    await expect(userTurns).toHaveCount(1);

    const { parsed } = await exportSessionLogsJson(page, testInfo);
    const obj = parsed as Record<string, unknown>;
    const session = (
      obj.session && typeof obj.session === 'object' ? obj.session : obj
    ) as Record<string, unknown>;
    expect(Array.isArray(session.turns), 'Exported JSON must contain turns array').toBe(true);
    expect(
      Array.isArray(session.operatorQueue),
      'Exported JSON must contain operatorQueue array'
    ).toBe(true);
    const matchingUsers = (session.turns as unknown[]).filter(
      (t) =>
        typeof t === 'object' &&
        t !== null &&
        (t as { role?: string; text?: string }).role === 'user' &&
        (t as { text?: string }).text === query
    );
    expect(matchingUsers.length).toBe(1);
    guards.assertNoErrors();
  });

  test('T2-F8-06: Narrow mobile viewport (375x812) failure table zero horizontal overflow', async ({
    page,
  }) => {
    const guards = await openApp(page, { viewport: { width: 375, height: 812 } });
    const panel = await openDashboardPanel(page, 'panel-funnel-failures');
    await expect(panel).toBeVisible();
    await assertNoHorizontalOverflow(page);
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F9 Boundaries: 30-Inquiry/Day Workload Edge Cases (5 tests)', () => {
  test('T2-F9-01: Explicit 30 inquiries/day scale and condition/sample-size labeling', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    const text = await panel.innerText();

    expect(text).toMatch(/30\s*건|일평균\s*30/);
    expect(text).toMatch(/가중치|시뮬레이션|조건|기준/);
    guards.assertNoErrors();
  });

  test('T2-F9-02: Daily volume conservation (auto + escalation == 30 or rates == 100%)', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    const text = await panel.innerText();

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

    const pctConserved = autoPcts.some((a) => escPcts.some((e) => Math.abs(a + e - 100) <= 0.6));
    const countConserved = autoCounts.some((a) =>
      escCounts.some((e) => Math.abs(a + e - 30) <= 0.6)
    );

    expect(
      pctConserved || countConserved,
      'Anchored auto-deflection + escalation must sum to ~100% or ~30건'
    ).toBe(true);
    guards.assertNoErrors();
  });

  test('T2-F9-03: Bounded deflection rates [0, 100]% and non-regression (tuned >= baseline)', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    const text = await panel.innerText();

    expect(text).not.toMatch(/\b(NaN|Infinity|undefined|null)\b/);
    const pcts = extractPercentages(text);
    expect(pcts.length).toBeGreaterThanOrEqual(2);
    for (const p of pcts) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(100);
    }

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
    expect(baseline, 'Workload panel must display Baseline deflection rate').not.toBeNull();
    expect(tuned, 'Workload panel must display Tuned deflection rate').not.toBeNull();
    expect(tuned!).toBeGreaterThanOrEqual(baseline!);
    guards.assertNoErrors();
  });

  test('T2-F9-04: Honest non-zero operator escalation floor (handoff > 0%)', async ({ page }) => {
    const guards = await openApp(page);
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    const text = await panel.innerText();

    const escLabel = /운영진|전달|에스컬레이션|직접\s*(?:전달|응대|처리|연결)/;
    const autoLabel = /자동|절감|봇\s*처리/;
    const hasTableHeaders = (await panel.locator('table thead th').count()) > 0;
    const escCol = hasTableHeaders
      ? await extractTableColumnValues(panel, escLabel)
      : { percentages: [], counts: [] };
    const escRates =
      escCol.percentages.length > 0
        ? escCol.percentages
        : extractAllLabeledPercentages(text, escLabel, autoLabel);

    expect(escRates.length, 'Workload panel must display operator escalation rate (%)').toBeGreaterThanOrEqual(
      1
    );
    for (const rate of escRates) {
      expect(rate).toBeGreaterThan(0);
      expect(rate).toBeLessThan(100);
    }
    guards.assertNoErrors();
  });

  test('T2-F9-05: Mobile viewport (375x812) workload KPI layout zero overflow', async ({
    page,
  }) => {
    const guards = await openApp(page, { viewport: { width: 375, height: 812 } });
    const panel = await openDashboardPanel(page, 'panel-workload-30');
    await expect(panel).toBeVisible();
    await assertNoHorizontalOverflow(page);
    guards.assertNoErrors();
  });
});

test.describe('Tier 2 — F10 Boundaries: Honesty, Anti-Fabrication & Multi-Viewport (5 tests)', () => {
  test('T2-F10-01: Zero backdated 2023/2024/2025 dates across entire visible DOM', async ({
    page,
  }) => {
    const guards = await openApp(page);
    let combinedText = await page.locator('body').innerText();
    for (const id of [
      'panel-utterance-eval',
      'panel-ab-experiment',
      'panel-funnel-failures',
      'panel-workload-30',
    ] as const) {
      const panel = await openDashboardPanel(page, id);
      combinedText += `\n${await panel.innerText()}`;
    }

    assertHonestProvenanceText(combinedText, { requireBothDates: true });
    guards.assertNoErrors();
  });

  test('T2-F10-02: Zero fake club names or fake historical production log claims across UI', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const bodyText = await page.locator('body').innerText();
    assertHonestProvenanceText(bodyText);
    guards.assertNoErrors();
  });

  test('T2-F10-03: Every one of the 4 metric panels independently discloses sample size & conditions', async ({
    page,
  }) => {
    const guards = await openApp(page);
    for (const panelId of [
      'panel-utterance-eval',
      'panel-ab-experiment',
      'panel-funnel-failures',
      'panel-workload-30',
    ] as const) {
      const panel = await openDashboardPanel(page, panelId);
      const text = await panel.innerText();
      const sampleSize = extractSampleSize(text);
      expect(sampleSize, `${panelId} must disclose numeric sample size`).not.toBeNull();
      expect(sampleSize ?? 0, `${panelId} sample size must be > 0`).toBeGreaterThan(0);
      expect(text, `${panelId} must disclose conditions/dataset`).toMatch(
        /조건|표본|데이터셋|시뮬레이션|기준|N\s*[:=]/i
      );
    }
    guards.assertNoErrors();
  });

  test('T2-F10-05: Multi-viewport zero-overflow check (375x812, 1280x800, 1440x900)', async ({
    page,
  }) => {
    for (const viewport of [
      { width: 375, height: 812 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ]) {
      const guards = await openApp(page, { viewport });
      await expect(page.getByTestId('honesty-banner')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      guards.assertNoErrors();
      guards.detach();
    }
  });

  test('T2-F10-06: State reset and zero-error stability across page reload', async ({ page }) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'baseline');
    await setToneMode(page, 'v1_stiff');
    await sendChatText(page, '알 수 없는 질문');
    await openDashboardPanel(page, 'panel-workload-30');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('honesty-banner')).toBeVisible();
    await expect(getChatInput(page)).toBeVisible();
    await expect(getUserMessages(page)).toHaveCount(0);
    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });
});

test.describe.serial('Tier 2 — F6-F10 CLI Reproducibility & Provenance Boundaries (4 tests)', () => {
  test('T2-F6-06: CLI npm run eval deterministic reproducibility across back-to-back runs', async () => {
    await runEvalCli();
    const run1 = await readEvalArtifacts();

    await runEvalCli();
    const run2 = await readEvalArtifacts();

    const sec1 = collectMetadataSections(run1.json).find(
      (s) => typeof s.sampleSize === 'number' && s.sampleSize >= 40
    );
    const sec2 = collectMetadataSections(run2.json).find(
      (s) => typeof s.sampleSize === 'number' && s.sampleSize >= 40
    );

    expect(sec1).toBeDefined();
    expect(sec2).toBeDefined();
    expect(sec1?.sampleSize).toBe(sec2?.sampleSize);

    const nums1 = findNumbersByKeyPattern(sec1, /accuracy|rate|correct/i);
    const nums2 = findNumbersByKeyPattern(sec2, /accuracy|rate|correct/i);
    expect(nums1.length).toBeGreaterThan(0);
    expect(nums1).toEqual(nums2);
  });

  test('T2-F7-06: CLI eval-report.json A/B section strict JSON & metadata integrity', async () => {
    await runEvalCli();
    const { json } = await readEvalArtifacts();
    const sections = collectMetadataSections(json);

    expect(sections.length).toBeGreaterThanOrEqual(2);
    for (const sec of sections) {
      if (typeof sec.sampleSize === 'number') {
        expect(Number.isFinite(sec.sampleSize)).toBe(true);
        expect(sec.sampleSize).toBeGreaterThan(0);
      }
      if ('conditions' in sec) {
        expect(String(sec.conditions).trim().length).toBeGreaterThan(0);
      }
    }
  });

  test('T2-F9-06: 1:1 parity between CLI eval-report.json 30/day metrics and UI panel', async ({
    page,
  }) => {
    await runEvalCli();
    const { json } = await readEvalArtifacts();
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

  test('T2-F10-04: Zero-fabrication audit on CLI eval-report.json and EVALUATION.md', async () => {
    await runEvalCli();
    const { jsonRaw, json, markdown } = await readEvalArtifacts();

    assertHonestProvenanceText(markdown);
    assertHonestProvenanceText(jsonRaw);

    const sections = collectMetadataSections(json);
    for (const sec of sections) {
      if ('generatedAt' in sec) {
        expect(String(sec.generatedAt)).toMatch(/2026-11-30|2026-12-01/);
      }
    }
  });
});
