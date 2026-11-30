// Supabase Auth "Send Email" hook — replaces Supabase's built-in mailer (a
// few emails/hour, easily exhausted during signup testing and often spam-
// filtered) with Resend for every auth email: signup codes, password resets,
// email changes, magic links, invites, reauthentication.
//
// Wire-up (Dashboard, not code): Authentication → Hooks → "Send Email" →
// point at this function, and use the hook's generated secret as
// SEND_EMAIL_HOOK_SECRET below. See mobile/README or the chat that produced
// this file for the full checklist.
import { Webhook } from 'npm:standardwebhooks@1.0.0'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!
const EMAIL_FROM = Deno.env.get('EMAIL_FROM') ?? 'Career Insight <onboarding@resend.dev>'
const HOOK_SECRET = Deno.env.get('SEND_EMAIL_HOOK_SECRET')!

type EmailActionType = 'signup' | 'recovery' | 'invite' | 'magiclink' | 'email_change' | 'reauthentication'

const SUBJECTS: Record<EmailActionType, string> = {
  signup: 'Verify your Career Insight account',
  recovery: 'Reset your Career Insight password',
  invite: "You've been invited to Career Insight",
  magiclink: 'Your Career Insight sign-in code',
  email_change: 'Confirm your new email address',
  reauthentication: 'Confirm your identity',
}

const INTROS: Record<EmailActionType, string> = {
  signup: 'Enter this code to verify your email and finish creating your account.',
  recovery: 'Enter this code to choose a new password.',
  invite: 'Enter this code to accept your invitation.',
  magiclink: 'Enter this code to sign in.',
  email_change: 'Enter this code to confirm your new email address.',
  reauthentication: 'Enter this code to confirm your identity.',
}

function emailHtml(actionType: EmailActionType, token: string) {
  const intro = INTROS[actionType] ?? 'Enter this code to continue.'
  return `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px">
      <h2 style="color:#5B43D6;margin-bottom:8px">Career Insight</h2>
      <p>${intro}</p>
      <p style="font-size:32px;font-weight:bold;letter-spacing:6px;text-align:center;margin:24px 0">${token}</p>
      <p style="color:#666;font-size:13px">This code expires shortly. If you didn't request this, you can ignore this email.</p>
    </div>
  `
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, webhook-id, webhook-timestamp, webhook-signature',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS })
  }

  const payload = await req.text()
  const headers = Object.fromEntries(req.headers)

  let user: { email: string }
  let emailData: { token: string; email_action_type: EmailActionType }
  try {
    const wh = new Webhook(HOOK_SECRET)
    const verified = wh.verify(payload, headers) as {
      user: { email: string }
      email_data: { token: string; email_action_type: EmailActionType }
    }
    user = verified.user
    emailData = verified.email_data
  } catch (error) {
    return new Response(JSON.stringify({ error: { http_code: 401, message: `Invalid webhook signature: ${error}` } }), {
      status: 401,
      headers: { ...CORS_HEADERS, 'content-type': 'application/json' },
    })
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [user.email],
        subject: SUBJECTS[emailData.email_action_type] ?? 'Your Career Insight verification code',
        html: emailHtml(emailData.email_action_type, emailData.token),
      }),
    })
    if (!response.ok) throw new Error(`Resend API error (${response.status}): ${await response.text()}`)
  } catch (error) {
    return new Response(JSON.stringify({ error: { http_code: 500, message: String(error) } }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'content-type': 'application/json' },
    })
  }

  return new Response(JSON.stringify({}), {
    status: 200,
    headers: { ...CORS_HEADERS, 'content-type': 'application/json' },
  })
})
