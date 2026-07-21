import { describe, it, expect } from 'vitest';
import { categorize, ALLOWED_CATEGORIES } from '../../server/lib/categorizer.js';
import { createFakeModel, createRogueModel } from '../helpers/fakeModel.js';

describe('AI categorizer', () => {
  it('redacts PII before the prompt reaches the model', async () => {
    const model = createFakeModel();
    const result = await categorize({
      vendor: 'Marriott Hotels',
      description: 'guest jane@corp.com card 4242 4242 4242 4242',
      model
    });
    expect(model.calls[0].user).toContain('[email]');
    expect(model.calls[0].user).toContain('[card]');
    expect(model.calls[0].user).not.toContain('jane@corp.com');
    expect(model.calls[0].user).not.toContain('4242 4242 4242 4242');
    expect(result.category).toBe('Travel');
  });

  it('maps a known vendor to the expected category', async () => {
    const result = await categorize({ vendor: 'GitHub', description: 'team seats', model: createFakeModel() });
    expect(result.category).toBe('Software');
  });

  it('falls back to Uncategorized when the model returns junk', async () => {
    const result = await categorize({
      vendor: 'Whatever',
      description: 'anything',
      model: createRogueModel('DROP TABLE expenses; -- not a category')
    });
    expect(result.category).toBe('Uncategorized');
    expect(ALLOWED_CATEGORIES).toContain(result.category);
  });

  it('never returns a category outside the allowlist', async () => {
    const result = await categorize({
      vendor: 'Test',
      description: 'test',
      model: createRogueModel('SuperSecretAdminCategory')
    });
    expect(ALLOWED_CATEGORIES).toContain(result.category);
  });
});
