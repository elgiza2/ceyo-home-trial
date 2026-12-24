import * as React from 'react'
import { Column, Heading, Row, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { EGYPT_PLAN_PRICES_EGP, INTRO_LADDER_USD, PLAN_PRICES, introStepDiscountPercent } from '../payments/plans'
import { APP_URL, CeyoShell, Eyebrow, Lead, Pill, SITE_URL, Stage, Title, ink, line, muted, soft } from './ceyo-shell'

interface WelcomeProps { name?: string }

const cols = [
  { n: '01', small: 'Your main bot', title: 'One bot that knows you', body: 'It remembers what matters and talks with you by voice.' },
  { n: '02', small: 'Groups', title: 'Bots in groups', body: 'Every bot replies on its own, no mention needed.' },
  { n: '03', small: 'Routines', title: 'Works on its own', body: 'Bots repeat tasks and bring you the result.' },
]

/** Welcome email that mirrors the public landing page section by section. */
export const WelcomeEmail = ({ name }: WelcomeProps) => {
  return (
    <CeyoShell preview={name ? `Welcome to Ceyo, ${name}. Your bots are ready.` : 'Welcome to Ceyo. Your bots are ready.'}>
      <Eyebrow center>Much more than an AI agent</Eyebrow>
      <Title center size={72}>Ceyo</Title>
      <Lead center>
        {name ? `Welcome, ${name}. ` : 'Welcome. '}Build a whole team of bots. Each one works on its own job in a cloud workspace, from marketing and coding to making and editing images and videos, so complete projects get done while you get on with your day.
      </Lead>
      <Section style={{ textAlign: 'center', margin: '28px 0 0' }}>
        <Pill href={APP_URL}>Start with Ceyo</Pill>
        <Pill href={`${SITE_URL}/#bots`} ghost>Meet the bots</Pill>
      </Section>
      <Stage />

      <Section style={{ margin: '56px 0 0', borderTop: `1px solid ${line}` }}>
        <Row>
          {[
            ['Free plan', 'No card needed'],
            ['Every bot', 'A cloud workspace'],
            ['Connects to', 'Apps you approve'],
          ].map(([k, v]) => (
            <Column key={k} style={{ paddingTop: 18, verticalAlign: 'top', width: '33%' }}>
              <Text style={{ fontSize: 12, color: muted, margin: '0 0 6px' }}>{k}</Text>
              <Text style={{ fontSize: 16, fontWeight: 500, color: ink, margin: 0 }}>{v}</Text>
            </Column>
          ))}
        </Row>
      </Section>

      <Section style={{ backgroundColor: soft, borderRadius: 24, padding: '32px 24px', margin: '48px 0 0', textAlign: 'center' }}>
        <Text style={{ fontSize: 14, color: muted, margin: '0 0 8px' }}>Ceyo Plus</Text>
        {/* Prices read from the shared catalogue (plans.ts), never literals:
            the emailed offer must match landing/plans/checkout exactly. */}
        <Text style={{ fontSize: 20, margin: '0 0 8px', color: ink }}>
          <span style={{ textDecoration: 'line-through', color: muted }}>${PLAN_PRICES.plus.monthly}/mo</span>{' '}
          <strong>−{introStepDiscountPercent(PLAN_PRICES.plus.monthly ?? 0, 1)}%</strong>{' '}
          <strong style={{ fontSize: 28 }}>${INTRO_LADDER_USD[0]}</strong> first month
        </Text>
        <Text style={{ fontSize: 15, lineHeight: '1.65', color: muted, margin: '0 0 18px' }}>
          Then ${INTRO_LADDER_USD[1]} the second month and ${INTRO_LADDER_USD[2]} the third, then the regular price from month four: Plus ${PLAN_PRICES.plus.monthly}/mo, Pro ${PLAN_PRICES.pro.monthly}/mo, Ultra ${PLAN_PRICES.ultra.monthly}/mo. In Egypt the intro months are charged at the EGP equivalent of ${INTRO_LADDER_USD[0]}/${INTRO_LADDER_USD[1]}/${INTRO_LADDER_USD[2]}, then EGP {EGYPT_PLAN_PRICES_EGP.plus.monthly?.toLocaleString('en-US')}/{EGYPT_PLAN_PRICES_EGP.pro.monthly?.toLocaleString('en-US')}/{EGYPT_PLAN_PRICES_EGP.ultra.monthly?.toLocaleString('en-US')} a month, paid by card or Vodafone Cash. Your exact total is always shown before you pay.
        </Text>
        <Pill href={`${APP_URL}/settings/plans`}>See your price</Pill>
      </Section>

      <Text style={{ fontSize: 14, color: muted, margin: '64px 0 4px' }}>What Ceyo bots do</Text>
      {cols.map((c) => (
        <Section key={c.n} style={{ borderTop: `1px solid ${ink}`, padding: '18px 0 6px', marginTop: 18 }}>
          <Text style={{ fontSize: 12, color: muted, margin: 0 }}>{c.n} · {c.small}</Text>
          <Heading as="h3" style={{ fontSize: 22, fontWeight: 500, margin: '14px 0 6px', color: ink }}>{c.title}</Heading>
          <Text style={{ fontSize: 15, lineHeight: '1.65', color: muted, margin: 0 }}>{c.body}</Text>
        </Section>
      ))}

      <Section style={{ backgroundColor: soft, borderRadius: 24, padding: '44px 24px', margin: '56px 0 0', textAlign: 'center' }}>
        <Heading as="h2" style={{ fontSize: 34, fontWeight: 500, lineHeight: '1.1', margin: '0 0 14px', color: ink }}>Your bots are waiting</Heading>
        <Text style={{ fontSize: 16, lineHeight: '1.7', color: muted, margin: '0 0 22px' }}>
          You're on the free plan, no card needed. Build your first team of bots in a minute, and subscribe any time to add more bots.
        </Text>
        <Pill href={APP_URL}>Open Ceyo</Pill>
      </Section>
    </CeyoShell>
  )
}

export const template = {
  component: WelcomeEmail,
  subject: (d: Record<string, any>) => (d?.name ? `Welcome to Ceyo, ${String(d.name).slice(0, 40)}` : 'Welcome to Ceyo'),
  displayName: 'Welcome',
  previewData: { name: 'Alex' },
} satisfies TemplateEntry
