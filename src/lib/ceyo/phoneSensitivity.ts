/**
 * Phone-task sensitivity: ordinary phone control executes immediately.
 * Only consequential/irreversible steps need approval — sending, calling,
 * deleting, paying/buying, installing/uninstalling, granting permissions,
 * sharing/posting, transferring, or changing security/settings.
 * Passwords/OTP/card entry is never approved here; the phone refuses it.
 */
const SENSITIVE = [
  /\b(send|reply|post|share|publish|forward|upload)\b/i,
  /\b(call|dial|video call)\b/i,
  /\b(delete|remove|erase|uninstall|clear data|factory reset)\b/i,
  /\b(pay|buy|purchase|checkout|order|transfer|withdraw|deposit|send money)\b/i,
  /\b(install|grant|allow permission|enable accessibility|disable|turn off|change password|sign out|log out|delete account)\b/i,
  /(^|\s|then\s+|وبعدين\s+)(ابعت|أبعت|ارسل|أرسل|رد على|انشر|شارك|اتصل|كلم|احذف|امسح|ادفع|اشتري|حوّل|ثبّت|اسمح|فعّل|عطّل|سجل خروج)(\s|$)/,
  /\btap\s+["“']?(send|delete|pay|buy|call|install|uninstall|allow|confirm|post|share|remove|erase|checkout|place order)\b/i,
  /دوس\s+(إرسال|ارسال|حذف|دفع|شراء|اتصال|تثبيت|سماح|تأكيد|نشر|مشاركة)/,
];
export function isSensitivePhoneTask(task: string): boolean {
  return SENSITIVE.some((re) => re.test(task || ""));
}
const APPROVE = /^(yes|yeah|yep|ok|okay|approve|approved|confirm|confirmed|do it|go ahead|proceed|تمام|ايوه|أيوه|اه|آه|موافق|وافق|اوافق|أوافق|نفذ|نفّذ|كمل|كمّل|اعملها|ماشي نفذ|تمام نفذ)[.!،\s]*$/i;
const DENY = /^(no|nope|cancel|stop|deny|reject|don't|do not|لا|لأ|الغاء|إلغاء|الغي|إلغي|وقف|متعملش|ما تعملش|مش موافق)[.!،\s]*$/i;
export function voiceApprovalDecision(text: string): "approve" | "deny" | null {
  const clean = (text || "").trim();
  if (APPROVE.test(clean)) return "approve";
  if (DENY.test(clean)) return "deny";
  return null;
}
