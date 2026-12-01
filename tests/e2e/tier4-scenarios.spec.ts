import { expect, test } from '@playwright/test';
import {
  AB_VARIANT_A_LABEL_RX,
  AB_VARIANT_B_LABEL_RX,
  EXACT_FALLBACK_COPY,
  EXACT_SCHEDULE_HOOK_COPY,
  INTENT_SEMANTIC_ORACLES,
  assertHonestProvenanceText,
  assertNoHorizontalOverflow,
  clickQuickReply,
  collectMetadataSections,
  exportSessionLogsJson,
  extractPercentages,
  extractSampleSize,
  extractSectionArmRates,
  getBotMessages,
  getChatInput,
  getQueueItems,
  getUserMessages,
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

test.describe('Tier 4 — Real-World End-User & Interviewer Journeys (S1..S5, S7)', () => {
  test('S1: 비전공 예비 지원자 풀 여정 (자격 -> "돈 내야 하나요?" -> 일정 -> 기출 -> 지원서)', async ({
    page,
  }) => {
    const guards = await openApp(page);
    const bannerText = await page.getByTestId('honesty-banner').innerText();
    assertHonestProvenanceText(bannerText, { requireBothDates: true });

    await setKnowledgeMode(page, 'tuned');
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const elig = await sendChatText(page, '비전공자도 지원 가능한가요?');
    expect(elig.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);
    expect(elig.botText).not.toContain(EXACT_FALLBACK_COPY);

    const fee = await sendChatText(page, '돈 내야 하나요?');
    expect(fee.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(fee.botText).not.toContain(EXACT_FALLBACK_COPY);

    const sched = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');
    expect(sched.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);

    const tips = await clickQuickReply(page, /기출/);
    expect(tips.botText).toMatch(INTENT_SEMANTIC_ORACLES.interviewTips);
    expect(tips.botText).not.toContain(EXACT_FALLBACK_COPY);

    const apply = await triggerQuickReplyOrText(page, /지원서|링크/, '지원서 작성 링크 알려주세요');
    expect(apply.botText).toMatch(INTENT_SEMANTIC_ORACLES.applyLink);
    expect(apply.botText).not.toContain(EXACT_FALLBACK_COPY);

    await expect(getQueueItems(page)).toHaveCount(0);
    guards.assertNoErrors();
  });

  test('S2: 혼란스러운 사용자 Fallback & 빠른 메뉴 복구 + 운영진 큐 검수 여정', async ({
    page,
  }) => {
    const guards = await openApp(page);
    assertHonestProvenanceText(await page.getByTestId('honesty-banner').innerText(), {
      requireBothDates: true,
    });

    const input = getChatInput(page);
    const sendBtn = page.getByTestId('chat-send');
    const beforeUsers = await getUserMessages(page).count();
    const beforeBots = await getBotMessages(page).count();

    await input.fill('   ');
    await input.press('Enter');
    if (await sendBtn.isEnabled()) {
      await sendBtn.click();
    }
    await expect(getUserMessages(page)).toHaveCount(beforeUsers);
    await expect(getBotMessages(page)).toHaveCount(beforeBots);

    const fb1 = await sendChatText(page, '동방 위치가 어디예요?');
    expect(fb1.botText).toContain(EXACT_FALLBACK_COPY);

    const fb2 = await sendChatText(page, 'ㅁㄴㅇㄹ');
    expect(fb2.botText).toContain(EXACT_FALLBACK_COPY);

    await expect(getQueueItems(page)).toHaveCount(2);

    const recovered = await clickQuickReply(page, '활동비 안내');
    expect(recovered.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(recovered.botText).not.toContain(EXACT_FALLBACK_COPY);

    const firstQueueItem = getQueueItems(page).first();
    const triageBtn = firstQueueItem.getByRole('button', { name: /검수|확인|완료|처리/ }).first();
    if ((await triageBtn.count()) > 0 && (await triageBtn.isVisible())) {
      await triageBtn.click();
    }

    const panel = await openDashboardPanel(page, 'panel-funnel-failures');
    await expect(panel).toBeVisible();
    expect(await panel.innerText()).toMatch(/이탈|퍼널|실패/);
    guards.assertNoErrors();
  });

  test('S3: 콘텐츠 운영자 말투/NLU/A·B 개선 전후 비교 시연', async ({ page }) => {
    const guards = await openApp(page);

    // Before state: baseline + v1_stiff + variant_a_dry
    await setKnowledgeMode(page, 'baseline');
    await setToneMode(page, 'v1_stiff');
    await setAbVariant(page, 'variant_a_dry');

    const beforeFee = await sendChatText(page, '돈 내야 하나요?');
    expect(beforeFee.botText).toContain(EXACT_FALLBACK_COPY);
    const queueCountAfterBefore = await getQueueItems(page).count();
    expect(queueCountAfterBefore).toBe(1);

    const beforeSched = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');
    expect(beforeSched.botText).toMatch(INTENT_SEMANTIC_ORACLES.schedule);
    expect(beforeSched.botText).not.toContain('긴장되시죠?');

    // After state: tuned + v2_mascot + variant_b_hook
    await setKnowledgeMode(page, 'tuned');
    await setToneMode(page, 'v2_mascot');
    await setAbVariant(page, 'variant_b_hook');

    const afterFee = await sendChatText(page, '돈 내야 하나요?');
    expect(afterFee.botText).toMatch(INTENT_SEMANTIC_ORACLES.fee);
    expect(afterFee.botText).not.toContain(EXACT_FALLBACK_COPY);
    await expect(getQueueItems(page)).toHaveCount(queueCountAfterBefore);

    const afterSched = await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');
    expect(afterSched.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);
    expect(afterSched.botText).not.toBe(beforeSched.botText);

    const evalPanel = await openDashboardPanel(page, 'panel-utterance-eval');
    expect(extractSampleSize(await evalPanel.innerText()) ?? 0).toBeGreaterThanOrEqual(40);

    const abPanel = await openDashboardPanel(page, 'panel-ab-experiment');
    expect(await abPanel.innerText()).toMatch(AB_VARIANT_B_LABEL_RX);
    guards.assertNoErrors();
  });

  test('S4: 면접관 정량 검증 대시보드 감사 여정', async ({ page }) => {
    const guards = await openApp(page);
    const bannerText = await page.getByTestId('honesty-banner').innerText();
    assertHonestProvenanceText(bannerText, { requireBothDates: true });
    expect(bannerText).toMatch(/지원\s*후|면접\s*대비|시뮬레이션|실증|재현/);

    const evalPanel = await openDashboardPanel(page, 'panel-utterance-eval');
    const evalText = await evalPanel.innerText();
    expect(extractSampleSize(evalText) ?? 0).toBeGreaterThanOrEqual(40);
    expect(evalText).not.toMatch(/\b(NaN|undefined|null)\b/);

    const abPanel = await openDashboardPanel(page, 'panel-ab-experiment');
    const abText = await abPanel.innerText();
    expect(abText).toMatch(AB_VARIANT_A_LABEL_RX);
    expect(abText).toMatch(AB_VARIANT_B_LABEL_RX);
    expect(abText).not.toMatch(/\b(NaN|undefined|null)\b/);

    const funnelPanel = await openDashboardPanel(page, 'panel-funnel-failures');
    const funnelText = await funnelPanel.innerText();
    expect(funnelText).toMatch(/이탈|퍼널|실패/);
    await expect(page.getByTestId('export-logs-json')).toBeVisible();
    expect(funnelText).not.toMatch(/\b(NaN|undefined|null)\b/);

    const workPanel = await openDashboardPanel(page, 'panel-workload-30');
    const workText = await workPanel.innerText();
    expect(workText).toContain('30');
    expect(workText).toMatch(/자동|절감/);
    expect(workText).toMatch(/운영진|전달|에스컬레이션|직접/);
    expect(workText).not.toMatch(/\b(NaN|undefined|null)\b/);
    guards.assertNoErrors();
  });

  test('S5: 실시간 채팅 로그 축적 -> JSON 로그 내보내기 & 운영진 큐 연계 여정', async ({
    page,
  }, testInfo) => {
    const guards = await openApp(page);
    await setKnowledgeMode(page, 'tuned');
    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    await clickQuickReply(page, '지원자격 안내');
    await sendChatText(page, '참가비 있어요?');
    await sendChatText(page, '주차 지원 되나요?');
    await triggerQuickReplyOrText(page, '일정 안내', '일정 안내');
    await clickQuickReply(page, /기출/);

    await expect(page.getByTestId('operator-queue')).toContainText('주차 지원 되나요?');

    const { filename, rawText, parsed } = await exportSessionLogsJson(page, testInfo);
    expect(filename.toLowerCase()).toMatch(/\.json$/);
    expect(parsed).not.toBeNull();
    expect(rawText).toContain('지원자격 안내');
    expect(rawText).toContain('참가비 있어요?');
    expect(rawText).toContain('주차 지원 되나요?');
    expect(rawText).toContain(EXACT_FALLBACK_COPY);
    guards.assertNoErrors();
  });

  test('S7: 모바일(390x844) 에디토리얼/카카오톡 뷰포트 실사용 여정', async ({ page }) => {
    const guards = await openApp(page, { viewport: { width: 390, height: 844 } });
    await assertNoHorizontalOverflow(page);

    await setToneMode(page, 'v2_mascot');
    await setAbVariantIfVisible(page, 'variant_b_hook');

    const sched = await clickQuickReply(page, '일정 안내');
    expect(sched.botText).toContain(EXACT_SCHEDULE_HOOK_COPY);

    const tips = await clickQuickReply(page, /기출/);
    expect(tips.botText).toMatch(INTENT_SEMANTIC_ORACLES.interviewTips);

    const fb = await sendChatText(page, '교내 동아리방 위치 알려줘');
    expect(fb.botText).toContain(EXACT_FALLBACK_COPY);

    const recovered = await clickQuickReply(page, '지원자격 안내');
    expect(recovered.botText).toMatch(INTENT_SEMANTIC_ORACLES.eligibility);

    await assertNoHorizontalOverflow(page);
    guards.assertNoErrors();
  });
});

test.describe.serial('Tier 4 — CLI & UI Cross-Surface Verification (S6)', () => {
  test('S6: CLI (npm run eval) 재현 실행 & 웹 대시보드/정직성 고지 일관성 검증', async ({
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

    const mdPcts = extractPercentages(markdown);
    expect(mdPcts.length).toBeGreaterThanOrEqual(2);

    const guards = await openApp(page);
    assertHonestProvenanceText(await page.getByTestId('honesty-banner').innerText(), {
      requireBothDates: true,
    });

    const evalPanel = await openDashboardPanel(page, 'panel-utterance-eval');
    const evalPcts = extractPercentages(await evalPanel.innerText());
    expect(
      uttCliRates.all.every((c) => evalPcts.some((u) => Math.abs(u - c) <= 0.1)),
      'UI utterance panel must match CLI utteranceEval baseline & tuned accuracy rates within 0.1%'
    ).toBe(true);

    await openDashboardPanel(page, 'panel-ab-experiment');
    await openDashboardPanel(page, 'panel-funnel-failures');
    const workPanel = await openDashboardPanel(page, 'panel-workload-30');
    const workText = await workPanel.innerText();
    expect(workText).toContain('30');
    const workPcts = extractPercentages(workText);
    if (workCliRates.baseline.length > 0 && workCliRates.tuned.length > 0) {
      expect(
        workCliRates.baseline.some((c) => workPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 baseline rate within 0.1%'
      ).toBe(true);
      expect(
        workCliRates.tuned.some((c) => workPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 tuned rate within 0.1%'
      ).toBe(true);
    } else {
      expect(
        workCliRates.all.some((c) => workPcts.some((u) => Math.abs(u - c) <= 0.1)),
        'UI workload panel must match CLI workload30 rate within 0.1%'
      ).toBe(true);
    }

    guards.assertNoErrors();
  });
});
