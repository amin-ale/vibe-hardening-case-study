function extractBalanced(text, keywordRegex) {
  const found = keywordRegex.exec(text);
  if (!found) return null;
  let depth = 0;
  let start = -1;
  for (let i = found.index + found[0].length - 1; i < text.length; i += 1) {
    if (text[i] === '(') {
      if (depth === 0) start = i + 1;
      depth += 1;
    } else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(start, i).trim();
    }
  }
  return null;
}

function parsePolicy(statement) {
  const name = (statement.match(/create policy\s+"([^"]+)"/i) || statement.match(/create policy\s+(\w+)/i) || [])[1];
  const table = (statement.match(/\son\s+([\w.]+)/i) || [])[1]?.split('.').pop();
  const command = ((statement.match(/\sfor\s+(all|select|insert|update|delete)/i) || [])[1] || 'all').toLowerCase();
  const using = extractBalanced(statement, /using\s*\(/i);
  const withCheck = extractBalanced(statement, /with check\s*\(/i);
  return { name, table, command, using, withCheck };
}

export function parseMigrations(sqlTexts) {
  const statements = sqlTexts
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);

  const tables = new Set();
  const rlsEnabled = new Set();
  let policies = [];

  for (const statement of statements) {
    const lower = statement.toLowerCase();

    const createTable = lower.match(/^create table (?:if not exists )?(\w+)/);
    if (createTable) tables.add(createTable[1]);

    const enableRls = lower.match(/^alter table (\w+) enable row level security/);
    if (enableRls) rlsEnabled.add(enableRls[1]);

    if (lower.startsWith('create policy')) {
      policies.push(parsePolicy(statement));
    }

    if (lower.startsWith('drop policy')) {
      const name = (statement.match(/drop policy(?: if exists)?\s+"([^"]+)"/i) || [])[1];
      const table = (statement.match(/\son\s+([\w.]+)/i) || [])[1]?.split('.').pop();
      policies = policies.filter((policy) => !(policy.name === name && policy.table === table));
    }
  }

  return { tables, rlsEnabled, policies };
}

export function evaluatePredicate(expression, { authUid, row }) {
  const normalized = String(expression).replace(/\s+/g, ' ').trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;

  const match =
    normalized.match(/^auth\.uid\(\) = (\w+)$/) ||
    normalized.match(/^(\w+) = auth\.uid\(\)$/);
  if (match) {
    const column = match[1] === 'auth.uid()' ? match[2] : match[1];
    return authUid != null && row[column] === authUid;
  }

  throw new Error(`unsupported predicate: ${expression}`);
}

function expressionForCommand(policy, command) {
  return command === 'insert' ? policy.withCheck : policy.using;
}

export function canAccess({ policies, table, command, authUid, row }) {
  const relevant = policies.filter(
    (policy) => policy.table === table && (policy.command === command || policy.command === 'all')
  );
  if (relevant.length === 0) return false;
  return relevant.some((policy) => {
    const expression = expressionForCommand(policy, command);
    if (expression == null) return false;
    return evaluatePredicate(expression, { authUid, row }) === true;
  });
}

export function lintPolicies(parsed) {
  const problems = [];
  for (const table of parsed.tables) {
    if (!parsed.rlsEnabled.has(table)) {
      problems.push({ table, issue: 'row level security not enabled' });
      continue;
    }
    if (parsed.policies.filter((policy) => policy.table === table).length === 0) {
      problems.push({ table, issue: 'no policies defined' });
    }
  }
  return problems;
}
