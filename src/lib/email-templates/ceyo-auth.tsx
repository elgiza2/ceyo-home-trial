import * as React from 'react'
import { Link, Section, Text } from '@react-email/components'
import { CeyoShell, CodeBox, Eyebrow, Lead, Note, Pill, Title, safeLink } from './ceyo-shell'

/** Shared body for every sign-in, sign-up and account-security email. */
export function CeyoAuthEmail({ preview, eyebrow, title, lead, token, url, action, note }: {
  preview: string; eyebrow: string; title: string; lead: string
  token?: string | null; url?: string | null; action?: string; note?: string
}) {
  return (
    <CeyoShell preview={preview}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <Title>{title}</Title>
      <Lead>{lead}</Lead>
      {token ? <CodeBox code={token} /> : null}
      {url && action ? (<><Section style={{ margin: '24px 0 0' }}><Pill href={safeLink(url)}>{action}</Pill></Section><Text style={{ fontSize: 13, lineHeight: '1.7', color: '#666666', margin: '16px 0 0', wordBreak: 'break-all' }}>Button not working? Copy this link into your browser:<br /><Link href={safeLink(url)} style={{ color: '#111111', textDecoration: 'underline' }}>{safeLink(url)}</Link></Text></>) : null}
      <Note>{note ?? "Don't share this email with anyone. If you didn't ask for it, you can safely ignore it — nothing will change on your account."}</Note>
    </CeyoShell>
  )
}
