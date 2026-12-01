import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AB_SCENARIOS,
  DAILY_WORKLOAD_30,
  EVAL_UTTERANCES,
} from '../../src/data/scenarios';
import { runFullEvaluation } from '../../src/engine/simulator';
import { normalizeKorean } from '../../src/engine/tokenizer';

describe('simulator: datasets, determinism, metrics & engine purity', () => {
  it('validates dataset sizes, unique IDs, and 70%/30% daily workload weights', () => {
    expect(EVAL_UTTERANCES.length).toBeGreaterThanOrEqual(45);
    expect(EVAL_UTTERANCES.length).toBe(48);
    expect(new Set(EVAL_UTTERANCES.map((u) => u.id)).size).toBe(EVAL_UTTERANCES.length);

    expect(AB_SCENARIOS.length).toBeGreaterThanOrEqual(30);
    expect(AB_SCENARIOS.length).toBe(32);
    expect(new Set(AB_SCENARIOS.map((p) => p.id)).size).toBe(AB_SCENARIOS.length);

    expect(DAILY_WORKLOAD_30).toHaveLength(30);
    const coreCount = DAILY_WORKLOAD_30.filter((w) => w.bucket === 'core_3_intents').length;
    const nonCoreCount = DAILY_WORKLOAD_30.filter((w) => w.bucket === 'long_tail_or_oos').length;
    expect(coreCount).toBe(21);
    expect(nonCoreCount).toBe(9);
  });

  it('produces deterministic reports with honest 2026-11-30 ~ 2026-12-01 attribution and provenance', () => {
    const fixedIso = '2026-11-30T14:00:00.000Z';
    const r1 = runFullEvaluation(fixedIso);
    const r2 = runFullEvaluation(fixedIso);
    expect(r1).toEqual(r2);

    expect(() => runFullEvaluation('not-a-date')).toThrow();

    expect(r1.metadata.buildPeriod).toBe('2026-11-30 ~ 2026-12-01');
    const serialized = JSON.stringify(r1);
    expect(serialized).not.toMatch(/\b2023\b|\b2024\b|\b2025\b/);

    for (const section of [
      r1.utteranceEval,
      r1.abExperiment,
      r1.funnelAndFailures,
      r1.workload30,
    ]) {
      expect(section.sampleSize).toBeGreaterThan(0);
      expect(section.conditions.length).toBeGreaterThan(10);
      expect(section.datasetLabel.length).toBeGreaterThan(5);
      expect(section.generatedAt).toBe(fixedIso);
    }
  });

  it('shows strong accuracy lift from baseline to tuned with zero regressions', () => {
    const report = runFullEvaluation('2026-11-30T14:00:00.000Z');
    const { baseline, tuned, improvedCases, regressedCases, remainingFailures } =
      report.utteranceEval;

    expect(tuned.accuracyRate).toBeGreaterThan(baseline.accuracyRate);
    expect(tuned.accuracyRate).toBeGreaterThanOrEqual(0.85);
    expect(tuned.accuracyRate).toBeLessThanOrEqual(0.96);
    expect(regressedCases).toHaveLength(0);
    expect(remainingFailures.length).toBeGreaterThanOrEqual(2);
    expect(improvedCases.length - regressedCases.length).toBe(
      tuned.correctCount - baseline.correctCount,
    );
  });

  it('shows clear A/B continuation and CTA lift plus consistent funnel monotonic counts', () => {
    const report = runFullEvaluation('2026-11-30T14:00:00.000Z');
    const { variantA, variantB } = report.abExperiment;

    expect(variantA.sessionsCount).toBe(AB_SCENARIOS.length);
    expect(variantB.sessionsCount).toBe(AB_SCENARIOS.length);
    expect(variantB.continuationRate).toBeGreaterThan(variantA.continuationRate);
    expect(variantB.ctaConversionRate).toBeGreaterThan(variantA.ctaConversionRate);
    expect(variantB.avgTurns).toBeGreaterThan(variantA.avgTurns);

    const stages = report.funnelAndFailures.funnelStages;
    const entry = stages.find((s) => s.stage === 'entry')!;
    const core = stages.find((s) => s.stage === 'core_intent')!;
    const hook = stages.find((s) => s.stage === 'followup_hook')!;
    const cta = stages.find((s) => s.stage === 'cta_completed')!;

    expect(entry.variantACount).toBe(AB_SCENARIOS.length);
    expect(entry.variantBCount).toBe(AB_SCENARIOS.length);
    expect(hook.variantACount).toBe(0);
    expect(entry.variantBCount).toBeGreaterThanOrEqual(core.variantBCount);
    expect(core.variantBCount).toBeGreaterThanOrEqual(hook.variantBCount);
    expect(hook.variantBCount).toBeGreaterThanOrEqual(cta.variantBCount);
    expect(report.funnelAndFailures.failedQueries.length).toBeGreaterThan(0);

    const { summaryCounts, failedQueries } = report.funnelAndFailures;
    expect(
      summaryCounts.resolvedByTuningCount +
        summaryCounts.remainingActionableCount +
        summaryCounts.validOosFallbackCount,
    ).toBe(summaryCounts.totalFailureObservations);
    expect(summaryCounts.remainingActionableCount).toBe(
      report.utteranceEval.remainingFailures.length,
    );

    const normKeys = failedQueries.map((f) => normalizeKorean(f.query));
    expect(new Set(normKeys).size).toBe(normKeys.length);

    const workloadTextCount = DAILY_WORKLOAD_30.filter((w) => w.inputType === 'text').length;
    expect(report.funnelAndFailures.sampleSize).toBe(
      AB_SCENARIOS.length * 2 + EVAL_UTTERANCES.length + workloadTextCount,
    );

    const eli02 = failedQueries.find((f) => f.id === 'u_eli_02');
    expect(eli02?.failureType).toBe('missed_colloquial');
    const oos03 = failedQueries.find((f) => f.id === 'u_oos_03');
    expect(oos03?.resolvedByTuning).toBe(false);
    expect(oos03?.reason).toContain('정상적으로 범위외(fallback)');
  });

  it('maintains 30-inquiry/day workload conservation invariants and 21/30 core split', () => {
    const report = runFullEvaluation('2026-11-30T14:00:00.000Z');
    const { baseline, tuned, breakdownByIntent } = report.workload30;

    for (const modeSummary of [baseline, tuned]) {
      expect(modeSummary.buttonResolvedCount + modeSummary.textAutoResolvedCount).toBe(
        modeSummary.autoResolvedCount,
      );
      expect(modeSummary.autoResolvedCount + modeSummary.operatorEscalatedCount).toBe(30);
      expect(modeSummary.accurateAutoResolvedCount + modeSummary.falsePositiveCount).toBe(
        modeSummary.autoResolvedCount,
      );
    }

    const coreBreakdownSum = breakdownByIntent
      .filter((b) => b.intent === 'schedule' || b.intent === 'fee' || b.intent === 'eligibility')
      .reduce((acc, b) => acc + b.count, 0);
    const nonCoreBreakdownSum = breakdownByIntent
      .filter((b) => b.intent !== 'schedule' && b.intent !== 'fee' && b.intent !== 'eligibility')
      .reduce((acc, b) => acc + b.count, 0);
    expect(coreBreakdownSum).toBe(21);
    expect(nonCoreBreakdownSum).toBe(9);

    const baseAutoSum = breakdownByIntent.reduce((acc, b) => acc + b.baselineAutoCount, 0);
    expect(baseAutoSum).toBe(baseline.accurateAutoResolvedCount);
    const feeBreakdown = breakdownByIntent.find((b) => b.intent === 'fee')!;
    expect(feeBreakdown.baselineAutoCount).toBe(3);

    expect(tuned.accurateAutoResolvedCount).toBeGreaterThan(baseline.accurateAutoResolvedCount);
    expect(tuned.falsePositiveCount).toBeLessThanOrEqual(baseline.falsePositiveCount);
  });

  it('enforces pure TypeScript engine boundary (zero DOM, node:*, or React imports in src/engine and src/data)', () => {
    const rootDir = path.resolve(__dirname, '../..');
    const dirs = [path.join(rootDir, 'src/engine'), path.join(rootDir, 'src/data')];

    for (const dir of dirs) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts'));
      expect(files.length).toBeGreaterThan(0);
      for (const file of files) {
        const content = fs.readFileSync(path.join(dir, file), 'utf-8');
        expect(content).not.toMatch(/from\s+['"]react['"]/);
        expect(content).not.toMatch(/from\s+['"]node:/);
        expect(content).not.toMatch(/\b(window|document|localStorage)\./);
      }
    }
  });
});
