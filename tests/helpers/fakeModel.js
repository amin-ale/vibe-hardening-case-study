const RULES = [
  [/coffee|cafe|restaurant|diner|grill|bar\b|bistro|starbucks/i, 'Meals'],
  [/uber|lyft|air|airline|flight|hotel|marriott|taxi|rail|transit/i, 'Travel'],
  [/aws|amazon web|github|figma|notion|slack|vercel|openai|anthropic|saas|subscription/i, 'Software'],
  [/staples|office|paper|stationery|desk|chair/i, 'Office'],
  [/hydro|electric|water|gas company|internet|comcast|utility/i, 'Utilities'],
  [/ads|advertis|marketing|campaign|billboard/i, 'Marketing'],
  [/apple store|dell|lenovo|laptop|monitor|keyboard|hardware/i, 'Hardware'],
  [/law|legal|accounting|consult|notary|attorney/i, 'Professional Services']
];

export function createFakeModel() {
  const calls = [];
  const model = async ({ system, user }) => {
    calls.push({ system, user });
    for (const [pattern, category] of RULES) {
      if (pattern.test(user)) return category;
    }
    return 'Uncategorized';
  };
  model.calls = calls;
  return model;
}

export function createRogueModel(output) {
  const calls = [];
  const model = async ({ system, user }) => {
    calls.push({ system, user });
    return output;
  };
  model.calls = calls;
  return model;
}
