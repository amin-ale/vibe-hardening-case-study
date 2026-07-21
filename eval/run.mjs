import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { categorize } from '../server/lib/categorizer.js';
import { createFakeModel } from '../tests/helpers/fakeModel.js';

const datasetPath = fileURLToPath(new URL('./dataset.json', import.meta.url));

export async function runEval({ model } = {}) {
  const dataset = JSON.parse(readFileSync(datasetPath, 'utf8'));
  const usedModel = model || createFakeModel();
  const results = [];
  for (const item of dataset) {
    const { category } = await categorize({ vendor: item.vendor, description: item.description, model: usedModel });
    results.push({ ...item, predicted: category, correct: category === item.expected });
  }
  const correct = results.filter((result) => result.correct).length;
  return { total: results.length, correct, accuracy: correct / results.length, results };
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const report = await runEval();
  const failures = report.results.filter((result) => !result.correct);
  for (const failure of failures) {
    console.log(`MISS  ${failure.vendor} -> predicted ${failure.predicted}, expected ${failure.expected}`);
  }
  console.log(`eval: ${report.correct}/${report.total} correct (accuracy ${(report.accuracy * 100).toFixed(1)}%)`);
}
