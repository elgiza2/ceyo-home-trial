import * as React from 'react'
import { CeyoMessage } from './ceyo-message'
import type { TemplateEntry } from './registry'

export interface TrialEmailProps { name?: string; language?: string; trialEndsAt?: string; actionUrl?: string }

export function trialEndLabel(trialEndsAt: string | undefined, ar: boolean): string {
  const end = trialEndsAt ? new Date(trialEndsAt) : null
  if (!end || !Number.isFinite(end.getTime())) return ar ? 'قريبًا' : 'soon'
  return new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }).format(end)
}

/** Day-2 message for the 7-day free Plus trial: advertises the $1 first
 * paid month (charged as its EGP equivalent on web checkout, regular price
 * from month two). No card was linked for the trial. */
export function TrialDay2Email({ name = '', language = 'en', trialEndsAt, actionUrl }: TrialEmailProps) {
  const ar = language.startsWith('ar')
  const ends = trialEndLabel(trialEndsAt, ar)
  return (
    <CeyoMessage
      lang={language}
      name={name}
      eyebrow={ar ? 'تجربة Plus المجانية' : 'Free Plus trial'}
      title={ar ? 'انت في اليوم التاني من تجربة Plus' : "You're on day 2 of your free Plus trial"}
      message={ar
        ? `تجربتك بتخلص ${ends}. أول شهر مدفوع بـ1 دولار بس (ما يعادله بالجنيه المصري بيظهر وقت الدفع)، وبعدها السعر المعتاد من الشهر الثاني. مفيش كارت مربوط بالتجربة، والدفع بس لو اخترت تشترك.`
        : `Your trial ends ${ends}. Your first paid month is $1 (charged as its EGP equivalent, shown at checkout), then the regular price from month two. No card is linked to the trial; you only pay if you choose to subscribe.`}
      actionUrl={actionUrl}
      actionLabel={ar ? 'اشترك — أول شهر بـ1 دولار' : 'Subscribe — first month $1'}
    />
  )
}

export const template = {
  component: TrialDay2Email,
  subject: (d: Record<string, any>) => (String(d?.language || '').startsWith('ar') ? 'اليوم التاني من تجربة Plus — أول شهر مدفوع بـ1 دولار' : 'Day 2 of your free Plus trial — first paid month $1'),
  displayName: 'Trial day 2',
  previewData: { name: 'Alex', language: 'en', trialEndsAt: '2026-12-18T00:00:00.000Z', actionUrl: 'https://web.ceyo.si/settings/plans' },
} satisfies TemplateEntry
