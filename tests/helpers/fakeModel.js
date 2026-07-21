const RULES = [
  [/coffee|cafe|restaurant|diner|grill|bistro|starbucks|lunch|dinner/i, 'Meals'],
  [/uber|lyft|airline|flight|hotel|marriott|taxi|\brail\b|transit|airport/i, 'Travel'],
  [/aws|amazon web|github|figma|notion|slack|vercel|openai|anthropic|subscription/i, 'Software'],
  [/staples|office depot|paper|stationery|folders/i, 'Office'],
  [/hydro|electric|comcast|internet|utility/i, 'Utilities'],
  [/ads|advertis|campaign|billboard/i, 'Marketing'],
  [/apple store|dell|lenovo|laptop|monitor|keyboard/i, 'Hardware'],
  [/legal|accounting|attorney|notary|consulting/i, 'Professional Services']
];

function subjectOf(user) {
  const vendor = (user.match(/Vendor:\s*(.*)/i) || [])[1] || '';
  const description = (user.match(/Description:\s*(.*)/i) || [])[1] || '';
  return `${vendor}\n${description}`;
}

export function createFakeModel() {
  const calls = [];
  const model = async ({ system, user }) => {
    calls.push({ system, user });
    const subject = subjectOf(user);
    for (const [pattern, category] of RULES) {
      if (pattern.test(subject)) return category;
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
