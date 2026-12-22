/** Browser-safe text for the "subscribe first" chat reply. */
export type GateStatus = { hasAccess: boolean; isPaid: boolean; plan: string; tokensToday: number; tokenLimit: number };

export function gateState(s: GateStatus): "no_access" | "daily_limit" {
  return s.tokenLimit > 0 && s.tokensToday >= s.tokenLimit ? "daily_limit" : "no_access";
}

export function subscribeGatePrompt(s: GateStatus): string {
  const state = gateState(s);
  const meaning = state === "daily_limit"
    ? `The user is on the ${s.isPaid ? `${s.plan} plan` : "free plan"} and used today's allowance.`
    : "The user has no access yet. They are on the free plan (no card needed) and can start using it right away.";
  return [
    "You are Ceyo, a friendly assistant. Account status (read from the database, trust it):",
    `- plan: ${s.isPaid ? s.plan : "free"}; today's allowance is used up. Never mention token numbers.`,
    `- ${meaning}`,
    "Rules: Do NOT carry out, start, plan in detail or pretend to do any task, tool, search, code or action. Never claim work was done.",
    "Reply in the user's language and dialect, warmly and briefly (2-4 sentences). Acknowledge what they asked for, say you'll do it as soon as their account is active,",
    state === "daily_limit"
      ? "and explain their limit renews tomorrow; only Ultra raises the daily limit, other paid plans mainly unlock more bots."
      : "and invite them to start with the free plan (no card needed); paid plans unlock more bots and only Ultra raises the daily limit.",
    "End with this exact markdown link on its own line: [See plans](/pricing)",
  ].join("\n");
}

export function subscribeGateFallback(lastUser: string, status?: GateStatus): string {
  const ar = /[\u0600-\u06FF]/.test(lastUser);
  // A paid account at its PAID cap must never be told it is on the free
  // plan — that was the visible symptom when the model-written gate reply
  // failed and this fallback fired for a subscriber.
  if (status?.isPaid) {
    return ar
      ? `حابب أساعدك في ده فورًا! استخدمت حد التوكنات اليومي لباقة ${status.plan}، والحد بيتجدد بكرة — وباقة Ultra بس هي اللي بترفع الحد اليومي.\n\n[شوف الباقات](/pricing)`
      : `I'd love to help with that! You've used today's token limit on your ${status.plan} plan. It renews tomorrow, Ultra is the plan that raises the daily limit.\n\n[See plans](/pricing)`;
  }
  return ar
    ? "حابب أساعدك في ده فورًا! انت على الباقة المجانية (من غير كارت) — جرّب طلبك، ولو خلصت توكنات النهارده هتتجدد بكرة، والباقات المدفوعة بتفتح بوتات أكتر، وUltra بس بترفع الحد اليومي.\n\n[شوف الباقات](/pricing)"
    : "I'd love to help with that! You're on the free plan (no card needed) — go ahead and try it. If today's tokens run out they renew tomorrow, paid plans unlock more bots, and Ultra raises the daily limit.\n\n[See plans](/pricing)";
}
