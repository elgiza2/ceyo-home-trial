import * as React from 'react'
import { CeyoMessage } from './ceyo-message'
import { trialEndLabel, type TrialEmailProps } from './trial-day2'
import type { TemplateEntry } from './registry'

/** 24-hours-before-expiry warning for the 7-day free Plus trial. */
export function TrialExpiry24hEmail({ name = '', language = 'en', trialEndsAt, actionUrl }: TrialEmailProps) {
  const ar = language.startsWith('ar')
  const ends = trialEndLabel(trialEndsAt, ar)
  return (
    <CeyoMessage
      lang={language}
      name={name}
      eyebrow={ar ? 'تجربة Plus المجانية' : 'Free Plus trial'}
      title={ar ? 'تجربة Plus المجانية بتخلص بكرة' : 'Your free Plus trial ends tomorrow'}
      message={ar
        ? `تجربتك بتخلص ${ends}. اشترك دلوقتي وخد خصم ٥٠٪ على أول شهر — السعر النهائي بيظهر وقت الدفع — أو هترجع للباقة المجانية من غير أي خصم، لأن مفيش كارت مربوط.`
        : `Your trial ends ${ends}. Subscribe now for 50% off your first month — final price shown at checkout — or return to the free plan with no charge, because no card is linked.`}
      actionUrl={actionUrl}
      actionLabel={ar ? 'اشترك بخصم ٥٠٪' : 'Subscribe with 50% off'}
    />
  )
}

export const template = {
  component: TrialExpiry24hEmail,
  subject: (d: Record<string, any>) => (String(d?.language || '').startsWith('ar') ? 'تجربة Plus المجانية بتخلص بكرة' : 'Your free Plus trial ends tomorrow'),
  displayName: 'Trial expiry 24h',
  previewData: { name: 'Alex', language: 'en', trialEndsAt: '2026-12-18T00:00:00.000Z', actionUrl: 'https://web.ceyo.si/settings/plans' },
} satisfies TemplateEntry
