const nodemailer = require('nodemailer');

let cachedTransporter = null;

const getEmailConfig = () => {
  const host = String(process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').trim();
  const from = String(process.env.EMAIL_FROM || process.env.SMTP_FROM || '').trim();
  const devMode = String(process.env.EMAIL_DEV_MODE || '').toLowerCase() === 'true';

  return { host, port, user, pass, from, devMode };
};

const getTransporter = () => {
  if (cachedTransporter) return cachedTransporter;

  const config = getEmailConfig();

  if (config.devMode) {
    cachedTransporter = nodemailer.createTransport({
      jsonTransport: true
    });
    return cachedTransporter;
  }

  if (!config.host || !config.user || !config.pass) {
    throw new Error('Email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM.');
  }

  cachedTransporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: {
      user: config.user,
      pass: config.pass
    }
  });

  return cachedTransporter;
};

const sendEmail = async ({ to, subject, text, html }) => {
  const config = getEmailConfig();
  const transporter = getTransporter();

  const info = await transporter.sendMail({
    from: config.from || config.user || 'CardioSentinel <no-reply@cardiosentinel.local>',
    to,
    subject,
    text,
    html
  });

  return info;
};

module.exports = {
  sendEmail
};
