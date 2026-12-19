import nodemailer from "nodemailer";

const getTransporter = () => {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD } = process.env;
  if (!SMTP_HOST) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid port number");
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    ...(SMTP_USER && SMTP_PASSWORD
      ? { auth: { user: SMTP_USER, pass: SMTP_PASSWORD } }
      : {})
  });
};

const getClientUrl = (path, token) => {
  const baseUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
  const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : "";
  return `${baseUrl}/${path}${tokenQuery}`;
};

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

export const isEmailConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
    process.env.MAIL_FROM &&
    (process.env.NODE_ENV !== "production" || process.env.CLIENT_URL)
  );

const sendEmail = async ({ to, subject, text, html }) => {
  const transporter = getTransporter();
  if (!transporter) return false;

  const from = process.env.MAIL_FROM;
  if (!from && process.env.NODE_ENV !== "production") return false;
  if (!from) throw new Error("MAIL_FROM must be configured for email delivery");

  await transporter.sendMail({ from, to, subject, text, html });
  return true;
};

export const sendVerificationEmail = async (user, token) => {
  const url = getClientUrl("verify-email", token);
  const name = escapeHtml(user.name);
  return sendEmail({
    to: user.email,
    subject: "Verify your PharmaCare email",
    text: `Hello ${user.name}, verify your email within 24 hours: ${url}`,
    html: `<p>Hello ${name},</p><p><a href="${url}">Verify your email address</a></p><p>This link expires in 24 hours.</p>`
  });
};

export const sendPasswordResetEmail = async (user, token) => {
  const url = getClientUrl("reset-password", token);
  const name = escapeHtml(user.name);
  return sendEmail({
    to: user.email,
    subject: "Reset your PharmaCare password",
    text: `Hello ${user.name}, reset your password within one hour: ${url}`,
    html: `<p>Hello ${name},</p><p><a href="${url}">Reset your password</a></p><p>This link expires in one hour. If you did not request this, you can ignore this email.</p>`
  });
};

export const sendOrderConfirmationEmail = async (user, order) => {
  const orderUrl = getClientUrl(
    `customer/orders/${encodeURIComponent(order._id)}/confirmation`
  );
  const rows = order.items
    .map(
      (item) =>
        `<li>${escapeHtml(item.name)} × ${item.quantity} — ${new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: order.currency || "INR"
        }).format(item.lineTotal)}</li>`
    )
    .join("");
  const amount = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: order.currency || "INR"
  }).format(order.totalAmount);

  return sendEmail({
    to: user.email,
    subject: `PharmaCare order ${order.orderNumber} confirmed`,
    text: `Your order ${order.orderNumber} has been confirmed. Total: ${amount}. View order: ${orderUrl}`,
    html: `<p>Hello ${escapeHtml(user.name)},</p><p>Your order <strong>${escapeHtml(order.orderNumber)}</strong> has been confirmed.</p><ul>${rows}</ul><p>Total: <strong>${amount}</strong></p><p><a href="${orderUrl}">View order details</a></p>`
  });
};

export { getClientUrl };
