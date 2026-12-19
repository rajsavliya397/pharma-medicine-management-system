import { createHmac, timingSafeEqual } from "node:crypto";

const getCredentials = () => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret || !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId)) {
    const error = new Error(
      "UPI payments are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env."
    );
    error.statusCode = 503;
    throw error;
  }
  return { keyId, keySecret };
};

const razorpayRequest = async (path, { method = "GET", body, refundIdempotencyKey } = {}) => {
  const { keyId, keySecret } = getCredentials();
  const headers = {
    Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
    "Content-Type": "application/json"
  };
  if (refundIdempotencyKey) {
    headers["X-Refund-Idempotency"] = refundIdempotencyKey;
  }

  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
  } catch (cause) {
    const error = new Error("Could not connect to Razorpay. Check the server network and try again.");
    error.statusCode = 502;
    error.cause = cause;
    throw error;
  }

  const responseText = await response.text();
  let result;
  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch (cause) {
    const error = new Error("Razorpay returned an invalid response.");
    error.statusCode = 502;
    error.cause = cause;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(
      result.error?.description || `Razorpay request failed with status ${response.status}.`
    );
    error.statusCode = 502;
    error.code = result.error?.code;
    throw error;
  }

  return result;
};

export const getRazorpayKeyId = () => getCredentials().keyId;

export const createRazorpayOrder = (data) =>
  razorpayRequest("orders", { method: "POST", body: data });

export const fetchRazorpayPayment = (paymentId) =>
  razorpayRequest(`payments/${encodeURIComponent(paymentId)}`);

export const captureRazorpayPayment = (paymentId, amount, currency) =>
  razorpayRequest(`payments/${encodeURIComponent(paymentId)}/capture`, {
    method: "POST",
    body: { amount, currency }
  });

export const fetchRazorpayRefunds = (paymentId) =>
  razorpayRequest(`payments/${encodeURIComponent(paymentId)}/refunds?count=100`);

export const createRazorpayRefund = (paymentId, data, idempotencyKey) =>
  razorpayRequest(`payments/${encodeURIComponent(paymentId)}/refund`, {
    method: "POST",
    body: data,
    refundIdempotencyKey: idempotencyKey
  });

export const verifyRazorpayPaymentSignature = (orderId, paymentId, signature, keySecret) => {
  if (
    typeof orderId !== "string" ||
    typeof paymentId !== "string" ||
    typeof signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(signature) ||
    typeof keySecret !== "string" ||
    !keySecret
  ) {
    return false;
  }

  const expected = createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const received = Buffer.from(signature, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
};
