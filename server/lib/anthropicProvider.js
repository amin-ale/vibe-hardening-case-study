export function makeAnthropicModel({ apiKey, model = 'claude-opus-4-8', maxTokens = 64 }) {
  let clientPromise;

  async function client() {
    if (!clientPromise) {
      clientPromise = import('@anthropic-ai/sdk').then((mod) => new mod.default({ apiKey }));
    }
    return clientPromise;
  }

  return async function callModel({ system, user }) {
    const anthropic = await client();
    const response = await anthropic.messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }]
    });
    const block = response.content.find((b) => b.type === 'text');
    return block ? block.text : '';
  };
}
