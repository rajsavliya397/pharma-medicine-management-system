import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";

import { verifyRazorpayPaymentSignature } from "../services/razorpayService.js";

describe("Razorpay payment signature verification", () => {
  const orderId = "order_test123";
  const paymentId = "pay_test456";
  const secret = "razorpay-test-secret";
  const signature = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  it("accepts a signature generated for the stored order and payment", () => {
    assert.equal(
      verifyRazorpayPaymentSignature(orderId, paymentId, signature, secret),
      true
    );
  });

  it("rejects a signature for a different order or payment", () => {
    assert.equal(
      verifyRazorpayPaymentSignature("order_other", paymentId, signature, secret),
      false
    );
    assert.equal(
      verifyRazorpayPaymentSignature(orderId, "pay_other", signature, secret),
      false
    );
  });

  it("rejects malformed signatures and missing secrets", () => {
    assert.equal(
      verifyRazorpayPaymentSignature(orderId, paymentId, "not-a-signature", secret),
      false
    );
    assert.equal(
      verifyRazorpayPaymentSignature(orderId, paymentId, signature, ""),
      false
    );
  });
});
