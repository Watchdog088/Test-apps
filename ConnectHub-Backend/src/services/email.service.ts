/**
 * email.service.ts — Mailgun Transactional Email Service for LynkApp
 * Uses Mailgun HTTP API via native fetch (zero external SDK bloat).
 * Gracefully no-ops with clear logging when MAILGUN_API_KEY is not configured.
 */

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

export async function sendTransactionalEmail(opts: SendEmailOptions): Promise<boolean> {
  const apiKey = process.env.MAILGUN_API_KEY || '';
  const domain = process.env.MAILGUN_DOMAIN || 'lynkapp.net';
  const fromRaw = process.env.MAILGUN_FROM || `orders@${domain}`;
  const from = fromRaw.includes('<') ? fromRaw : `LynkApp <${fromRaw}>`;
  const regionBase = process.env.MAILGUN_API_BASE || 'https://api.mailgun.net';

  if (!opts.to || !opts.to.includes('@')) return false;
  if (!apiKey) {
    console.log(`[Email] MAILGUN_API_KEY not set — skipped email to ${opts.to}: "${opts.subject}"`);
    return false;
  }

  try {
    const form = new URLSearchParams();
    form.set('from', from);
    form.set('to', opts.to);
    form.set('subject', opts.subject);
    form.set('html', opts.html);
    if (opts.text) form.set('text', opts.text);

    const auth = Buffer.from(`api:${apiKey}`).toString('base64');
    const res = await fetch(`${regionBase}/v3/${domain}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[Email] Mailgun HTTP ${res.status}: ${errText.slice(0, 200)}`);
      return false;
    }
    console.log(`[Email] Sent "${opts.subject}" → ${opts.to}`);
    return true;
  } catch (err: any) {
    console.warn('[Email] Send failed (non-fatal):', err?.message || err);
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
};

export default emailService;
