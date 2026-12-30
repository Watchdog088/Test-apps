const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { SESClient, SendRawEmailCommand } = require('@aws-sdk/client-ses');

const s3 = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
const ses = new SESClient({ region: process.env.AWS_REGION || 'us-east-1' });

const BUCKET = process.env.MAIL_BUCKET || 'lynkapp-mail-inbound-771844493459';
const PREFIX = process.env.MAIL_PREFIX || 'emails/';
const ALIASES_KEY = process.env.ALIASES_KEY || 'config/aliases.json';
const FROM_EMAIL = process.env.FORWARD_FROM || 'forwarder@lynkapp.net';

async function streamToString(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

function extractEmail(headerVal) {
  const m = String(headerVal || '').match(/<([^>]+)>/);
  return (m ? m[1] : String(headerVal || '')).trim();
}

function rewriteRawEmail(raw, targetEmail, originalRecipient) {
  const splitIdx = raw.indexOf('\r\n\r\n') !== -1 ? raw.indexOf('\r\n\r\n') : raw.indexOf('\n\n');
  const sep = raw.indexOf('\r\n\r\n') !== -1 ? '\r\n' : '\n';
  const headerPart = splitIdx !== -1 ? raw.slice(0, splitIdx) : raw;
  const bodyPart = splitIdx !== -1 ? raw.slice(splitIdx + sep.length * 2) : '';

  // Unfold multiline headers
  const lines = headerPart.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/);
  let origFrom = '';
  let hasReplyTo = false;
  const kept = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.startsWith('from:')) {
      origFrom = line.slice(5).trim();
      continue;
    }
    if (lower.startsWith('reply-to:')) {
      hasReplyTo = true;
      kept.push(line);
      continue;
    }
    if (
      lower.startsWith('return-path:') ||
      lower.startsWith('sender:') ||
      lower.startsWith('dkim-signature:') ||
      lower.startsWith('x-ses-') ||
      lower.startsWith('message-id:')
    ) {
      continue;
    }
    kept.push(line);
  }

  const origSenderAddr = extractEmail(origFrom) || 'unknown@lynkapp.net';
  const safeDisplay = origFrom.replace(/<[^>]+>/g, '').replace(/["\r\n]/g, '').trim() || origSenderAddr;
  kept.unshift(`X-LynkApp-Original-To: ${originalRecipient}`);
  kept.unshift(`From: "${safeDisplay} (via LynkApp)" <${FROM_EMAIL}>`);
  if (!hasReplyTo && origSenderAddr.includes('@')) {
    kept.unshift(`Reply-To: ${origFrom || origSenderAddr}`);
  }

  return `${kept.join('\r\n')}\r\n\r\n${bodyPart}`;
}

exports.handler = async (event) => {
  const record = event?.Records?.[0]?.ses;
  if (!record) return { status: 'ignored' };

  const messageId = record.mail.messageId;
  const recipients = (record.receipt?.recipients || []).map(r => String(r).toLowerCase().trim());

  let config = { defaultForward: '', aliases: {} };
  try {
    const cfgObj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: ALIASES_KEY }));
    config = JSON.parse(await streamToString(cfgObj.Body));
  } catch (err) {
    console.error('[forwarder] Failed loading aliases.json:', err.message);
  }

  const rawObj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: `${PREFIX}${messageId}` }));
  const rawEmail = await streamToString(rawObj.Body);

  const aliases = config.aliases || {};
  const fallback = String(config.defaultForward || '').trim();
  const forwarded = [];

  for (const rcpt of recipients) {
    const hasExplicit = Object.prototype.hasOwnProperty.call(aliases, rcpt);
    const rawTargets = hasExplicit ? aliases[rcpt] : (aliases['*'] || fallback);
    if (!rawTargets) continue;
    const targets = Array.isArray(rawTargets) ? rawTargets : String(rawTargets || '').split(',');
    for (const t of targets.map(x => x.trim()).filter(x => x.includes('@') && !x.endsWith('@lynkapp.net'))) {
      const rewritten = rewriteRawEmail(rawEmail, t, rcpt);
      await ses.send(new SendRawEmailCommand({
        Source: FROM_EMAIL,
        Destinations: [t],
        RawMessage: { Data: Buffer.from(rewritten, 'utf8') },
      }));
      forwarded.push({ rcpt, to: t });
    }
  }

  console.log('[forwarder] Done:', JSON.stringify({ messageId, forwarded }));
  return { status: 'ok', forwarded };
};
