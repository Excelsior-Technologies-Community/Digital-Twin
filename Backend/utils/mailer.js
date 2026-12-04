const nodemailer = require('nodemailer');

let cachedTransporter = null;
let cachedTransportSignature = '';

const readTrimmedEnv = (key) =>
  typeof process.env[key] === 'string' ? process.env[key].trim() : '';

const isMailerConfigured = () =>
  Boolean(readTrimmedEnv('SMTP_HOST') && readTrimmedEnv('SMTP_USER') && readTrimmedEnv('SMTP_PASS'));

const getSmtpConfig = () => {
  const host = readTrimmedEnv('SMTP_HOST');
  const rawPort = readTrimmedEnv('SMTP_PORT');
  const port = Number(rawPort) || 587;
  const user = readTrimmedEnv('SMTP_USER');
  const pass = readTrimmedEnv('SMTP_PASS');
  const from = readTrimmedEnv('MAIL_FROM') || user;

  return {
    host,
    port,
    secure: port === 465,
    user,
    pass,
    from,
  };
};

const getTransporter = () => {
  const config = getSmtpConfig();
  const signature = `${config.host}|${config.port}|${config.secure}|${config.user}|${config.pass}`;

  if (!cachedTransporter || cachedTransportSignature !== signature) {
    cachedTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    });
    cachedTransportSignature = signature;
  }

  return {
    transporter: cachedTransporter,
    from: config.from,
  };
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const buildEditorialEmailHtml = ({
  eyebrow,
  title,
  greetingName,
  leadText,
  otp,
  expiryText,
  badgeText,
  secondaryNote,
  footerText,
}) => {
  const safeName = escapeHtml(greetingName || 'there');
  const safeEyebrow = escapeHtml(eyebrow);
  const safeTitle = escapeHtml(title);
  const safeLead = escapeHtml(leadText);
  const safeOtp = otp ? escapeHtml(otp) : '';
  const safeExpiry = expiryText ? escapeHtml(expiryText) : '';
  const safeBadge = badgeText ? escapeHtml(badgeText) : '';
  const safeSecondary = secondaryNote ? escapeHtml(secondaryNote) : '';
  const safeFooter = escapeHtml(footerText);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F7F8FC;color:#111322;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#F7F8FC;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E5F0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #E2E5F0;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                  <tr>
                    <td align="left" valign="middle">
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <td align="center" valign="middle" style="width:34px;height:34px;background-color:#2D295E;color:#FFFFFF;border-radius:10px;font-family:'Plus Jakarta Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-weight:700;font-size:13px;">
                            DT
                          </td>
                          <td style="padding-left:10px;font-family:'Plus Jakarta Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-weight:700;font-size:17px;color:#111322;letter-spacing:-0.01em;">
                            Digital Twin
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td align="right" valign="middle" style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;">
                      <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#FFF1EB;color:#8C3F24;border:1px solid #F5B69E;">
                        ${safeEyebrow}
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 12px 0;font-family:'Plus Jakarta Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-weight:700;font-size:26px;line-height:1.25;color:#111322;letter-spacing:-0.02em;">
                  ${safeTitle}
                </h1>
                <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#4E536B;">
                  Hello ${safeName},<br />
                  ${safeLead}
                </p>

                ${
                  safeBadge
                    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:20px 0;">
                  <tr>
                    <td style="background-color:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:14px 18px;">
                      <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background-color:#059669;vertical-align:middle;margin-right:8px;"></span>
                      <span style="font-size:13px;font-weight:600;color:#059669;vertical-align:middle;">${safeBadge}</span>
                    </td>
                  </tr>
                </table>`
                    : ''
                }

                ${
                  safeOtp
                    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:22px 0;">
                  <tr>
                    <td align="center" style="background-color:#EEF0F8;border:1px solid #E2E5F0;border-radius:14px;padding:24px 16px;">
                      <div style="font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.14em;color:#6E748F;margin-bottom:10px;">
                        One-Time Verification Code
                      </div>
                      <div style="display:inline-block;background-color:#FFFFFF;border:1px solid #E2E5F0;border-radius:12px;padding:12px 24px;font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:0.28em;color:#2D295E;">
                        ${safeOtp}
                      </div>
                      ${
                        safeExpiry
                          ? `<div style="margin-top:12px;font-size:12px;font-weight:500;color:#4E536B;">${safeExpiry}</div>`
                          : ''
                      }
                    </td>
                  </tr>
                </table>`
                    : ''
                }

                ${
                  safeSecondary
                    ? `<p style="margin:18px 0 0 0;font-size:13px;line-height:1.6;color:#4E536B;">
                  ${safeSecondary}
                </p>`
                    : ''
                }
              </td>
            </tr>

            <tr>
              <td style="padding:18px 32px;background-color:#EEF0F8;border-top:1px solid #E2E5F0;font-size:12px;line-height:1.5;color:#6E748F;">
                ${safeFooter}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
};

const deliverEmail = async ({ to, subject, html, text, previewMeta }) => {
  const recipient = typeof to === 'string' ? to.trim() : '';
  if (!recipient) {
    throw new Error('Email recipient address is required.');
  }

  if (!isMailerConfigured()) {
    const isProduction = process.env.NODE_ENV === 'production';
    const isDevPreviewEnabled =
      !isProduction && String(process.env.MAIL_DEV_PREVIEW || '').trim().toLowerCase() === 'true';

    if (isDevPreviewEnabled) {
      console.log(
        `[Mailer Dev Preview] To: ${recipient} | Subject: ${subject}${previewMeta ? ` | ${previewMeta}` : ''}`
      );
      return {
        preview: true,
        accepted: [recipient],
      };
    }

    const missingKeys = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter((key) => !readTrimmedEnv(key));
    const err = new Error(
      isProduction
        ? 'Email service is not configured.'
        : `Email service is not configured. Missing SMTP env keys: ${missingKeys.join(', ')}.`
    );
    err.statusCode = 503;
    throw err;
  }

  try {
    const { transporter, from } = getTransporter();
    return await transporter.sendMail({
      from,
      to: recipient,
      subject,
      text,
      html,
    });
  } catch (err) {
    console.error('SMTP email delivery error:', err.message);
    const serviceError = new Error('Unable to deliver email right now. Please try again shortly.');
    serviceError.statusCode = 503;
    throw serviceError;
  }
};

const sendSignupOtpEmail = async ({ to, name, otp, ttlMinutes = 10 }) => {
  const subject = 'Your Digital Twin verification code';
  const safeMinutes = Number(ttlMinutes) > 0 ? Number(ttlMinutes) : 10;
  const expiryText = `Expires in ${safeMinutes} minute${safeMinutes === 1 ? '' : 's'}.`;

  const html = buildEditorialEmailHtml({
    eyebrow: 'Email Verification',
    title: 'Confirm your email address',
    greetingName: name,
    leadText: 'Enter the 6-digit verification code below to activate your Digital Twin account.',
    otp,
    expiryText,
    secondaryNote: 'If you did not initiate this sign-up request, you can safely ignore this email.',
    footerText: 'Digital Twin Identity Studio — Automated verification notice.',
  });

  const text = [
    `Hello ${name || 'there'},`,
    '',
    'Enter this 6-digit verification code to activate your Digital Twin account:',
    `${otp}`,
    '',
    expiryText,
    'If you did not request this code, you can safely ignore this email.',
  ].join('\n');

  return deliverEmail({
    to,
    subject,
    html,
    text,
    previewMeta: `Signup OTP: ${otp} (${expiryText})`,
  });
};

const sendRegistrationConfirmationEmail = async ({ to, name }) => {
  const subject = 'Welcome to Digital Twin — Account Confirmed';

  const html = buildEditorialEmailHtml({
    eyebrow: 'Account Active',
    title: 'Welcome to Digital Twin',
    greetingName: name,
    leadText:
      'Your email address has been verified and your Digital Twin workspace account is now active.',
    badgeText: 'Email Verified & Registration Confirmed',
    secondaryNote:
      'You can now sign in to launch Studio, transform your PDF resume into an interactive 3D skill architecture, and share your verified persona link.',
    footerText: 'Digital Twin Identity Studio — Registration confirmation.',
  });

  const text = [
    `Hello ${name || 'there'},`,
    '',
    'Your email address has been verified and your Digital Twin workspace account is now active.',
    'You can now sign in to launch Studio and create your Digital Twin.',
  ].join('\n');

  return deliverEmail({
    to,
    subject,
    html,
    text,
    previewMeta: 'Registration confirmation sent',
  });
};

const sendPasswordResetOtpEmail = async ({ to, name, otp, ttlMinutes = 10 }) => {
  const subject = 'Reset your Digital Twin password';
  const safeMinutes = Number(ttlMinutes) > 0 ? Number(ttlMinutes) : 10;
  const expiryText = `Expires in ${safeMinutes} minute${safeMinutes === 1 ? '' : 's'}.`;

  const html = buildEditorialEmailHtml({
    eyebrow: 'Password Recovery',
    title: 'Reset your password',
    greetingName: name,
    leadText:
      'Use the 6-digit security code below to verify your identity and choose a new password.',
    otp,
    expiryText,
    secondaryNote:
      'Never share this code with anyone. If you did not request a password reset, please review your account activity immediately.',
    footerText: 'Digital Twin Identity Studio — Security verification notice.',
  });

  const text = [
    `Hello ${name || 'there'},`,
    '',
    'Use this 6-digit security code to reset your Digital Twin password:',
    `${otp}`,
    '',
    expiryText,
    'If you did not request a password reset, do not share this code and review your account security.',
  ].join('\n');

  return deliverEmail({
    to,
    subject,
    html,
    text,
    previewMeta: `Reset OTP: ${otp} (${expiryText})`,
  });
};

module.exports = {
  isMailerConfigured,
  sendSignupOtpEmail,
  sendRegistrationConfirmationEmail,
  sendPasswordResetOtpEmail,
};
