import { config } from '../config.ts';
import { log, errorType } from '../observability/logger.ts';

export interface Email {
  to: string;
  subject: string;
  text: string;
}

export type Mailer = (email: Email) => Promise<void>;

/**
 * Send via Resend when configured; otherwise log that delivery was skipped.
 * Never throws — notification failures must not fail the request.
 */
export const sendEmail: Mailer = async (email) => {
  if (!config.resendApiKey || !config.emailFrom) {
    log.info('Email delivery not configured; skipped', { subject: email.subject });
    return;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.emailFrom, to: [email.to], subject: email.subject, text: email.text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) log.warn('Email delivery rejected', { status: res.status, subject: email.subject });
    else log.info('Email sent', { subject: email.subject });
  } catch (err) {
    log.warn('Email delivery failed', { errorType: errorType(err), subject: email.subject });
  }
};

const sign = '\n\n— The OSS Circle team';

export const templates = {
  received: (name: string, project: string): Omit<Email, 'to'> => ({
    subject: `We received your submission: ${project}`,
    text:
      `Hi ${name},\n\nThanks for submitting ${project} to OSS Circle. ` +
      `Every submission is reviewed before it appears publicly. We'll email you at this address when there's an update.\n\n` +
      `Status: Pending Review` + sign,
  }),
  needsInfo: (name: string, project: string, message: string): Omit<Email, 'to'> => ({
    subject: `More information needed: ${project}`,
    text:
      `Hi ${name},\n\nWe're reviewing ${project} and need a little more information before we can continue:\n\n` +
      `${message}\n\nReply to this email with the details.` + sign,
  }),
  approved: (name: string, project: string): Omit<Email, 'to'> => ({
    subject: `Approved: ${project}`,
    text:
      `Hi ${name},\n\nGood news — ${project} has been approved for OSS Circle. ` +
      `We'll publish the listing shortly and let the community know.` + sign,
  }),
  rejected: (name: string, project: string, message: string): Omit<Email, 'to'> => ({
    subject: `Update on your submission: ${project}`,
    text:
      `Hi ${name},\n\nThank you for submitting ${project}. After review, we aren't able to list it right now.` +
      (message ? `\n\n${message}` : '') +
      `\n\nYou're welcome to submit again once the points above are addressed.` + sign,
  }),
};
