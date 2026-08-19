// supabase-js reports failures as a VALUE on the result (`{ data, error }`), not as a thrown
// exception. `const { data } = await supabase...` therefore discards the failure and the handler
// carries on with `undefined`: a failed insert answers 201 with an empty body, a failed select
// answers "you have no expenses". A try/catch around the call catches nothing.
//
// These helpers turn that value back into a throw so the route's existing catch -> next(err)
// path reaches the 500 handler, and a gate that cannot read the database denies instead of
// silently reporting success.

export class SupabaseError extends Error {
  constructor(context, error) {
    // Log the code and message only. Postgres puts offending column VALUES in `details`/`hint`
    // (`Key (email)=(jane@corp.com) already exists`), and those land in logs — see V-18.
    const code = error?.code ? ` [${error.code}]` : '';
    super(`${context} failed${code}: ${error?.message || 'unknown supabase error'}`);
    this.name = 'SupabaseError';
    this.code = error?.code;
    this.context = context;
  }
}

// For reads where "no row" is a legitimate outcome the caller handles (a 404).
export function unwrap(context, result) {
  const { data, error } = result ?? {};
  if (error) throw new SupabaseError(context, error);
  return data;
}

// For writes that must produce exactly one row. A null row with no error still means the write
// did not land (RLS refusal, vanished row), so it must not be reported as success.
export function unwrapRequired(context, result) {
  const data = unwrap(context, result);
  if (data == null) throw new SupabaseError(context, { message: 'no row returned' });
  return data;
}
