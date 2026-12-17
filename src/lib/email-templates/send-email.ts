import { poolSecret } from "@/lib/keys/secrets.server";
import * as React from 'react'
import { render } from '@react-email/render'
import {
  EmailAPIError,
  cancelLovableEmail,
  sendLovableEmail,
  type EmailAttachment,
  type EmailCancelResponse,
} from '@lovable.dev/email-js'
import { TEMPLATES } from './registry'
import { hostingerConfig } from './hostinger'

// Server-only: reads LOVABLE_API_KEY. Never import from client components.

// Configuration baked in at scaffold time
const SITE_NAME = "Ceyo"
// SENDER_DOMAIN is the verified sender FQDN: a delegated subdomain (e.g., "notify.example.com"), or, on a
// domain registered through Lovable, the domain itself or a name under it (e.g., "example.com", "app.example.com").
// It MUST match the sender verified in Lovable's email setup.
const SENDER_DOMAIN = "notify.ceyo.si"
// FROM_DOMAIN is the domain shown in the From: header (e.g., "example.com").
// Can be the root domain when display_from_root is enabled — this is cosmetic only.
const FROM_DOMAIN = "notify.ceyo.si"

export type SendTemplateEmailResult =
  | { sent: true }
  | { sent: false; reason: 'recipient_suppressed' }
  | { sent: false; reason: 'scheduled' }

export interface SendTemplateEmailOptions {
  templateData?: Record<string, any> | undefined
  /** Dedupes retries of the same logical send; defaults to a random UUID (no dedupe). */
  idempotencyKey?: string | undefined
  replyTo?: string | undefined
  /**
   * Files to attach, each `{ filename, content, content_type? }` with `content` as bytes (Uint8Array, ArrayBuffer or Blob).
   * A file is a plain attachment, never an inline image. The email is sent with every file or not at all.
   */
  attachments?: EmailAttachment[] | undefined
  /**
   * Holds the email until this time (a Date, or an RFC 3339 string with Z or an offset), at most 30 days less one minute ahead.
   * Needs an idempotencyKey: cancelTemplateEmail takes the email back by it.
   */
  sendAt?: Date | string | undefined
  /**
   * Only for an email the recipient needs in order to complete, or keep a record of, something
   * they or the person they are dealing with started. It is sent without the unsubscribe
   * footer, and an unsubscribe does not stop it.
   */
  essential?: boolean | undefined
}

/**
 * Renders a registered template and sends it through Lovable's managed email
 * API. Suppression, retries, and rate limits are enforced by Lovable
 * server-side. A suppressed recipient and an email held for its sendAt are
 * expected outcomes ({ sent: false } with a reason); any other failure throws —
 * EmailAPIError exposes .code and .status for branching.
 */
export async function sendTemplateEmail(
  templateName: string,
  to: string,
  options: SendTemplateEmailOptions = {}
): Promise<SendTemplateEmailResult> {
  const template = TEMPLATES[templateName]
  if (!template) {
    throw new Error(
      `Template '${templateName}' not found. Available: ${Object.keys(TEMPLATES).join(', ')}`
    )
  }

  // Template-level `to` takes precedence — notification templates always
  // send to their fixed address.
  const recipient = template.to || to
  if (!recipient) {
    throw new Error('Recipient is required (the template defines no fixed recipient)')
  }

  // A send time under another name would be dropped, and the email would leave at once.
  const given: Record<string, unknown> = { ...options }
  for (const name of ['send_at', 'scheduledAt', 'scheduled_at']) {
    if (given[name] != null) {
      throw new Error(`Unknown option '${name}': pass the send time as sendAt`)
    }
  }
  if (options.sendAt !== undefined && !options.idempotencyKey) {
    throw new Error('sendAt needs an idempotencyKey: cancelTemplateEmail takes the email back by it')
  }
  const sendAt = options.sendAt instanceof Date ? options.sendAt.toISOString() : options.sendAt

  const templateData = options.templateData ?? {}
  const element = React.createElement(template.component, templateData)
  const html = await render(element)
  const text = await render(element, { plainText: true })
  const subject =
    typeof template.subject === 'function'
      ? template.subject(templateData)
      : template.subject

  // Preserve the existing support mailbox when configured. Managed-only
  // features stay with Lovable so scheduling and attachments are never dropped.
  const smtp = await hostingerSmtp()
  if (smtp && !options.attachments && !options.sendAt && !options.essential) {
    const { WorkerMailer } = await import('worker-mailer')
    await WorkerMailer.send(
      { host: smtp.host, port: smtp.port, secure: smtp.port === 465, startTls: smtp.port !== 465, credentials: { username: smtp.user, password: smtp.pass }, authType: ['plain', 'login'] },
      { from: { name: smtp.name, email: smtp.from }, to: { email: recipient }, subject, html, text, ...(options.replyTo ? { reply: { email: options.replyTo } } : {}) }
    )
    return { sent: true }
  }

  const apiKey = await poolSecret("LOVABLE_API_KEY")
  if (!apiKey) {
    throw new Error('No email sender is configured')
  }

  try {
    const response = await sendLovableEmail(
      {
        to: recipient,
        from: { name: SITE_NAME, address: `noreply@${FROM_DOMAIN}` },
        sender_domain: SENDER_DOMAIN,
        subject,
        html,
        text,
        purpose: 'transactional',
        label: templateName,
        idempotency_key: options.idempotencyKey || crypto.randomUUID(),
        ...(options.replyTo ? { reply_to: options.replyTo } : {}),
        ...(options.attachments !== undefined ? { attachments: options.attachments } : {}),
        ...(sendAt !== undefined ? { send_at: sendAt } : {}),
        ...(options.essential ? { essential: true } : {}),
      },
      { apiKey, sendUrl: process.env['LOVABLE_SEND_URL'] }
    )
    if (response.status === 'scheduled') {
      return { sent: false, reason: 'scheduled' }
    }
  } catch (error) {
    if (error instanceof EmailAPIError && error.code === 'recipient_suppressed') {
      return { sent: false, reason: 'recipient_suppressed' }
    }
    throw error
  }

  return { sent: true }
}

/**
 * Takes back an email that has not left yet, by the idempotencyKey it was sent with.
 * An email that already left, or a key no email was sent under, resolves { cancelled: false }; only a failed call throws.
 */
export async function cancelTemplateEmail(idempotencyKey: string): Promise<EmailCancelResponse> {
  const apiKey = await poolSecret("LOVABLE_API_KEY")
  if (!apiKey) {
    throw new Error('No email sender is configured')
  }

  return cancelLovableEmail(
    { idempotency_key: idempotencyKey },
    { apiKey, sendUrl: process.env['LOVABLE_SEND_URL'] }
  )
}

/** Reads Hostinger SMTP settings from the server secret store; null when not fully configured. */
export async function hostingerSmtp() {
  const [user, pass] = await Promise.all([poolSecret("HOSTINGER_SMTP_USER"), poolSecret("HOSTINGER_SMTP_PASSWORD")]);
  return hostingerConfig({ ...process.env, HOSTINGER_SMTP_USER: user ?? undefined, HOSTINGER_SMTP_PASSWORD: pass ?? undefined })
}
