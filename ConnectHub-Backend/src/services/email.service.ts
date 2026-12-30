/**
 * email.service.ts — AWS SES Transactional Email Service for LynkApp
 * Primary transport: AWS SES (us-east-1) via aws-sdk (already installed on EC2).
 * Completely bypasses Mailgun and preserves ImprovMX -> Gmail inbound MX forwarding.
 */

import AWS from 'aws-sdk';

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

function wrapHtml(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#0a0a18;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f1f5f9;">
  <div style="max-width:540px;margin:0 auto;background:#13132b;border:1px solid #26264a;border-radius:16px;overflow:hidden;">
    <div style="padding:20px 24px;background:linear-gradient(135deg,#6366f1,#ec4899);">
      <div style="font-size:20px;font-weight:800;color:#ffffff;">LynkApp</div>
      <div style="font-size:13px;color:rgba(255,255,255,0.9);margin-top:2px;">${title}</div>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;color:#cbd5e1;">
      ${bodyHtml}
    </div>
    <div style="padding:14px 24px;background:#0d0d20;font-size:11px;color:#64748b;text-align:center;">
      © ${new Date().getFullYear()} LynkApp · <a href="https://lynkapp.net" style="color:#818cf8;text-decoration:none;">lynkapp.net</a>
    </div>
  </div>
</body>
</html>`;
}

let sesClient: AWS.SES | null = null;
function getSesClient(): AWS.SES {
  if (!sesClient) {
    const region = process.env.SES_REGION || process.env.AWS_REGION || 'us-east-1';
    const opts: AWS.SES.ClientConfiguration = { region };
    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      opts.accessKeyId = process.env.AWS_ACCESS_KEY_ID;
      opts.secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    }
    sesClient = new AWS.SES(opts);
  }
  return sesClient;
}

export async function sendTransactionalEmail(opts: SendEmailOptions): Promise<boolean> {
  if (!opts.to || !opts.to.includes('@')) return false;

  const fromRaw = process.env.EMAIL_FROM || process.env.SES_FROM_EMAIL || 'orders@lynkapp.net';
  const source = fromRaw.includes('<') ? fromRaw : `LynkApp <${fromRaw}>`;
  const plainText = opts.text || opts.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  try {
    const ses = getSesClient();
    const res = await ses.sendEmail({
      Source: source,
      Destination: { ToAddresses: [opts.to] },
      Message: {
        Subject: { Data: opts.subject, Charset: 'UTF-8' },
        Body: {
          Html: { Data: opts.html, Charset: 'UTF-8' },
          Text: { Data: plainText, Charset: 'UTF-8' },
        },
      },
    }).promise();
    console.log(`[Email/SES] Sent "${opts.subject}" -> ${opts.to} (MessageId: ${res.MessageId})`);
    return true;
  } catch (err: any) {
    console.warn('[Email/SES] Send failed (non-fatal):', err?.code || err?.message || err);
    return false;
  }
}

export const emailService = {
  sendOrderConfirmed(to: string, orderId: string, amountUsd: number) {
    return sendTransactionalEmail({
      to,
      subject: `Order Confirmed (#${orderId.slice(0, 8)}) — LynkApp Marketplace`,
      html: wrapHtml(
        'Marketplace Order Confirmed',
        `<p>Thank you for your order on LynkApp Marketplace!</p>
         <p><strong>Order ID:</strong> ${orderId}<br/><strong>Total Paid:</strong> $${amountUsd.toFixed(2)}</p>
         <p>You can track your order anytime in <a href="https://lynkapp.net/marketplace/orders" style="color:#818cf8;">My Orders</a>.</p>`
      ),
    });
  },
  sendPremiumActivated(to: string, plan: string, expiresAt: string) {
    return sendTransactionalEmail({
      to,
      subject: 'Welcome to LynkApp Premium!',
      html: wrapHtml(
        'LynkApp Premium Activated',
        `<p>Your <strong>LynkApp Pro (${plan})</strong> membership is now active!</p>
         <p>Enjoy an ad-free experience, unlimited swipes, exclusive profile badge, and priority support through <strong>${new Date(expiresAt).toLocaleDateString()}</strong>.</p>`
      ),
    });
  },
  sendKycDecision(to: string, approved: boolean, note?: string) {
    return sendTransactionalEmail({
      to,
      subject: approved ? 'Seller KYC Approved — LynkApp' : 'Seller KYC Update — LynkApp',
      html: wrapHtml(
        approved ? 'Seller Verification Approved' : 'Seller Verification Update',
        approved
          ? '<p>Congratulations! Your seller identity verification has been approved and your Verified Seller badge is now live on LynkApp Marketplace.</p>'
          : `<p>Your seller KYC submission requires updates before approval.${note ? `<br/><strong>Reviewer Note:</strong> ${note}` : ''}</p>`
      ),
    });
  },
  sendPayoutSent(to: string, amountUsd: number) {
    return sendTransactionalEmail({
      to,
      subject: `Payout Sent ($${amountUsd.toFixed(2)}) — LynkApp`,
      html: wrapHtml(
        'Creator & Seller Payout Processed',
        `<p>Your payout of <strong>$${amountUsd.toFixed(2)}</strong> has been initiated to your connected Stripe account.</p>`
      ),
    });
  },
  sendStaffInvite(to: string, name: string, roleLabel: string, inviteUrl: string, invitedBy: string, workEmail?: string) {
    return sendTransactionalEmail({
      to,
      subject: `You're invited to join the LynkApp ${roleLabel} Team`,
      html: wrapHtml(
        `Welcome to LynkApp — ${roleLabel} Access`,
        `<p>Hi ${name || 'there'},</p>
         <p><strong>${invitedBy}</strong> has invited you to join the LynkApp internal team with the <strong>${roleLabel}</strong> role.</p>
         ${workEmail ? `<p style="padding:12px 14px;border-radius:10px;background:#1e1b4b;border:1px solid #4338ca;color:#e0e7ff;"><strong>Your LynkApp Work Email:</strong> ${workEmail}<br/><span style="font-size:12px;color:#94a3b8;">Emails sent to ${workEmail} forward directly to ${to}.</span></p>` : ''}
         <p style="margin:20px 0;">
           <a href="${inviteUrl}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:linear-gradient(135deg,#6366f1,#ec4899);color:#ffffff;font-weight:700;text-decoration:none;">
             Accept Staff Invite &amp; Sign In →
           </a>
         </p>
         <p style="font-size:12px;color:#94a3b8;">Sign up or sign in using <strong>${to}</strong> to unlock your ${roleLabel} dashboard &amp; HR Timecard. This invite expires in 7 days.</p>`
      ),
    });
  },
};

export default emailService;

