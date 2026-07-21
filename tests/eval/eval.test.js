import { describe, it, expect } from 'vitest';
import { runEval } from '../../eval/run.mjs';

describe('AI categorization eval', () => {
  it('runs the full labeled dataset', async () => {
    const report = await runEval();
    expect(report.total).toBeGreaterThanOrEqual(20);
  });

  it('meets the accuracy threshold', async () => {
    const report = await runEval();
    expect(report.accuracy).toBeGreaterThanOrEqual(0.9);
  });
});
