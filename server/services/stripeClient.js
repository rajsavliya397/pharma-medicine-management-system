import Stripe from "stripe";

let stripeClient;

export const getStripeClient = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !secretKey.startsWith("sk_test_")) {
    const error = new Error(
      "Stripe test mode is unavailable. Configure STRIPE_SECRET_KEY with an sk_test_ key."
    );
    error.statusCode = 503;
    throw error;
  }

  if (!stripeClient) stripeClient = new Stripe(secretKey);
  return stripeClient;
};
