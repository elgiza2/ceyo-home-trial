/** Scheduled privileged endpoints must fail closed when their secret is absent. */
export function operatorAuthorized(expected: string | undefined, supplied: string | null): boolean {
  const want = expected?.trim() ?? "";
  if (!want || supplied === null) return false;
  // Constant-time compare: these secrets gate card charges / reconcile.
  if (supplied.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= supplied.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}
