# Pharma Medicine Management System

Full-stack pharmacy inventory and sales management application.

## Technologies

- MongoDB
- Express.js
- React.js
- Tailwind CSS
- Node.js
- JWT Authentication
- Bootstrap styles are retained for existing screens during the Tailwind migration

## Features

- User authentication
- Customer self-registration
- Customer catalog with search, filters, product details, approved reviews, persistent cart/wishlist, and checkout
- Role-based access
- Medicine inventory
- Batch tracking
- Expiry monitoring
- Low stock alerts
- Supplier management
- Point of Sale
- Invoice generation
- Sales history
- Dashboard analytics
- Admin order fulfillment, customer/staff accounts, categories, coupons, and review moderation

## Data Model

- `User` owns saved addresses and stores email-verification/password-reset token hashes rather than raw tokens.
- `Medicine` remains the existing inventory/batch record used by pharmacy operations. Product descriptions and image galleries are optional; `categoryRef` links to `Category` while the existing category label remains available for current screens.
- `Cart` is unique per user and stores product quantities and wishlist references; cart operations validate against current unexpired stock.
- `Order` belongs to a user and snapshots item names, batch numbers, prices, and shipping address so later catalog edits do not rewrite order history.
- `Payment` attempts reference both an order and user; `Review` references a medicine and user; `Coupon` can target categories or medicines.

## Backend Setup

1. Copy `server/.env.example` to `server/.env`, set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, and replace `JWT_SECRET` with a unique random secret of at least 32 characters.
2. Ensure MongoDB is running at the URI configured by `MONGO_URI` (the example uses local MongoDB).
3. From the `server` directory, install dependencies, seed the admin account, and start the API:

   ```bash
   npm install
   npm run seed
   npm run dev
   ```

The development API defaults to port `5001`, matching the Vite proxy. If you choose another backend port, set the same value in `server/.env` (`PORT`) and `client/.env.development.local` (`VITE_API_PROXY_TARGET=http://localhost:<port>`).
Set `CLIENT_URL` to the public frontend origin for email links and cross-origin API access. If the frontend uses multiple origins, set `CLIENT_URLS` to a comma-separated allowlist; do not use `*` for an authenticated deployment.

## Authentication and Profile

New customer accounts require email verification. Configure `CLIENT_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `MAIL_FROM` in `server/.env` to deliver verification and password-reset emails. SMTP credentials are optional for unauthenticated relays; use the settings required by your mail provider. In development without SMTP, registration and password-reset responses provide local-only links so the flows can be tested. Never run with those development links in production.

Auth and profile endpoints are mounted under `/api/auth`:

- `POST /register`, `POST /login`
- `POST /verify-email`, `POST /resend-verification`
- `POST /forgot-password`, `POST /reset-password`
- `GET /me`, `PATCH /me`
- `POST /addresses`, `PATCH /addresses/:addressId`, `DELETE /addresses/:addressId`

Verification links expire after 24 hours; password-reset links expire after one hour and can only be used once. Sensitive auth endpoints are rate-limited. Password reset invalidates existing JWT sessions. New customer accounts must be verified before login; staff/admin accounts and existing accounts remain compatible.

To verify Stage 3 locally:

1. Run the server and client using the setup commands above.
2. Register a customer, follow the verification email (or the local development link), then sign in.
3. Use **Forgot password?** to request a reset, follow its link, then confirm the old password no longer works and the new one does.
4. Open **My account** from the customer storefront, update the profile, add two addresses, set a default, edit, and delete one. Confirm a remaining address becomes the default when the current default is deleted.
5. Try expired/reused verification or reset links; the API should reject them with a clear error.

## Customer Product Catalog

The customer catalog groups active, unexpired, in-stock medicine batches by medicine name, generic name, category, and manufacturer. It displays the lowest available price and total available quantity for matching batches; expired and inactive stock is excluded. Products without a verified product-specific photo keep the existing illustrative-image label.

The customer **Product visual guide** (`/customer/visual-guide`) is a separate reference page with 50 generic medicine-name examples and 26 customer-provided cosmetic product photos. Cosmetic prices are clearly labeled demo values in INR, not verified or live retail prices. The guide is separate from inventory and does not add products to the cart. Medicine artwork remains illustrative and is not exact product packaging or a recommendation to use a medicine.

Customer product endpoints require a verified customer JWT and are mounted under `/api/customer`:

- `GET /medicines` — search and filter using `search`, `category`, `brand`, `minPrice`, `maxPrice`, and `minRating`; sort with `sort=name-asc|name-desc|price-asc|price-desc|rating-desc`; paginate with `page` and `limit` (maximum 48).
- `GET /products/:id` — product details, image gallery, current stock, approved review summary/reviews, and related products. The ID is the representative inventory-batch ID returned by the listing.

The listing response includes total/page information and the available category/brand/price filter values. Ratings use approved reviews only; products without approved reviews have a zero rating. Manage product descriptions and image galleries through the medicine record fields.

To verify Stage 4 locally:

1. Sign in as a verified customer and open the storefront.
2. Try text search, category/brand, price and rating filters, and each sort option; change pages if the catalog has more than 12 products.
3. Open a product and verify its image/gallery, price, current stock, prescription note, rating, approved reviews, and same-category related items.
4. Confirm expired/out-of-stock items do not appear in the catalog and an unknown product ID shows a clear not-found state.
5. Open **Medicine & cosmetics guide**; switch between both groups, search names/categories, filter categories, clear filters, and verify the guide never presents its illustrations as purchasable inventory.

## Persistent Cart and Wishlist

The customer’s cart and wishlist are stored in the per-user `Cart` document and remain available after refresh/sign-in on another device. Cart endpoints return current grouped prices and validate requested quantities against all matching, unexpired batches. Out-of-stock cart entries remain visible as unavailable until removed; unavailable items are excluded from the subtotal.

Customer commerce endpoints require a customer JWT and are mounted under `/api/customer`:

- `GET /cart`
- `POST /cart/items` with `{ "medicineId": "...", "quantity": 1 }` to add/increment.
- `PATCH /cart/items/:medicineId` with `{ "quantity": 2 }` to set the quantity.
- `DELETE /cart/items/:medicineId`
- `GET /wishlist`
- `POST /wishlist/:medicineId` (idempotent)
- `DELETE /wishlist/:medicineId`

To verify Stage 5 locally:

1. Sign in as a customer and add a product, adjust quantity, then refresh; cart contents should remain.
2. Try adding/changing quantity above current stock; the API should reject the change and report available quantity.
3. Add a product to the wishlist, refresh, open **Wishlist**, remove an item, and verify another account has a separate cart and wishlist.
4. Add an unavailable saved item to the cart; it should be labeled unavailable, excluded from the total, and removable.

## Checkout and Payments

Checkout revalidates the cart and calculates prices, coupon discounts, shipping, and tax on the server. It supports saved or new delivery addresses, standard/express/pickup methods, coupon codes, Razorpay UPI payments, and cash on delivery. Razorpay Checkout is configured to show UPI only. Orders use item and address snapshots; stock is allocated from unexpired batches in earliest-expiry-first order. If stock or coupon validation fails after a captured UPI payment, the server initiates an idempotent Razorpay refund instead of confirming an unfulfillable order.

Configure these values in `server/.env`:

- `RAZORPAY_KEY_ID` — Razorpay test-mode Key ID (`rzp_test_...`).
- `RAZORPAY_KEY_SECRET` — matching Razorpay test-mode Key Secret. Keep it on the server; it is never sent to the browser.
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` — optional legacy configuration for existing Stripe payments and their refunds/webhooks; new checkout no longer offers card payments.
- `SHIPPING_STANDARD_AMOUNT`, `SHIPPING_EXPRESS_AMOUNT`, `SHIPPING_PICKUP_AMOUNT` — shipping fees in INR (defaults: 50, 100, and 0).
- `CHECKOUT_TAX_RATE` — percentage tax rate (defaults to 0; set according to the pharmacy’s applicable tax rules).

Razorpay keys are not included in the repository. Generate test keys in the Razorpay Dashboard, enable UPI for the account, and add the keys to `server/.env`. Without valid keys, cash on delivery remains available and the UPI endpoint reports a configuration error. Restart the API after changing its environment variables; the client does not need a Razorpay key. Razorpay Checkout verifies the payment signature and captured payment server-side before fulfilling an order.

Customer checkout/order endpoints require a verified customer JWT and are mounted under `/api/customer`:

- `POST /checkout/quote` — validate the address/cart/coupon and return a server-calculated quote.
- `POST /checkout/razorpay/order` — create or resume a Razorpay order for UPI; requires a client-generated `idempotencyKey`.
- `POST /checkout/razorpay/confirm` — verify the Razorpay signature and captured UPI payment, then fulfill the order.
- `POST /checkout/cod` — create and confirm a cash-on-delivery order.
- `GET /orders` — list only the signed-in customer’s orders, with status filters and pagination.
- `GET /orders/:orderId` — retrieve the signed-in customer’s order confirmation.
- `POST /orders/:orderId/cancellation-request` with a 5–500 character reason — request cancellation before shipment.
- `POST /orders/:orderId/return-request` with a 5–500 character reason — request a return within `RETURN_WINDOW_DAYS` after delivery (default 7).
- `POST /stripe/webhook` — legacy Stripe-signed webhook endpoint (public; signature is verified against the raw request body).

To verify Stage 6 locally:

1. Sign in with a verified customer account, add in-stock products to the cart, and complete address details (or save an address in **My account**).
2. Review totals with no coupon, an eligible coupon, an invalid/expired coupon, and each delivery option. Confirm the server rejects an empty cart and stale/out-of-stock items.
3. Place a cash-on-delivery order. Confirm that stock is decremented from the earliest-expiring available batch, the cart is cleared, and the order confirmation shows the saved address and totals.
4. Configure Razorpay test keys and enable UPI. Complete a test UPI payment and confirm the order is fulfilled only after server-side signature and capture verification.
5. To exercise stock-race refunds, reduce inventory after the Razorpay order is created but before confirming payment; the order must not be fulfilled and Razorpay should issue a refund.
6. With SMTP configured, verify the order confirmation email. Without SMTP, checkout should still succeed.

Shipping amounts and the tax rate are configurable examples, not tax or delivery advice; set them to values approved for the pharmacy before deployment.

## Admin Commerce Management

The existing **Medicine Inventory** page remains the product and batch editor. It now supports descriptions, a primary product photo, up to 12 gallery images, and managed categories while preserving batch stock and expiry fields. Use one inventory record per batch; the customer catalog groups matching batches into a product.

The customer storefront and admin portal use the same MongoDB records: active inventory batches and categories feed the customer catalog, checkout decrements those batch quantities, and customer checkouts create the same `Order` and `Payment` records shown in **Online Orders**. Admin fulfillment updates are returned by the customer’s order-history and order-details endpoints, including tracking and status history. The customer order-history link appears in the storefront header.

The admin navigation includes:

- **Online Orders** — search/filter and inspect orders, then move fulfillment status forward (`confirmed` → `processing` → `shipped` → `delivered`). A tracking number can be recorded when shipping. COD payments are marked paid when delivery is recorded. Admins and pharmacists can approve/reject customer cancellation and return requests. Cancellation approval restores the reserved batch stock once; returned medicines are never restocked. UPI and legacy Stripe refunds are sent to their payment providers; COD return approval requires the admin to confirm that the cash refund was issued outside the app. A pending provider refund is reflected as `refund_pending`. Staff can view orders; admins and pharmacists can update them.
- **Categories** — create/edit, sort, activate, and deactivate storefront categories. Deactivation is soft, hides linked batches from the customer catalog, and keeps existing order/product references.
- **Coupons** — configure discount type/value, dates, minimum amount, total/per-customer limits, and optional category or medicine-batch scope. Deactivation preserves redemption history.
- **Reviews** — approve or reject pending reviews with an optional moderation note. Only approved reviews are shown in the customer catalog.
- **Users** — search/filter customer and staff accounts, change roles, disable/reactivate accounts, and create staff/pharmacist/admin accounts. The last active administrator and the signed-in administrator cannot be disabled or demoted; role/activation changes invalidate the target’s sessions.

Commerce admin APIs are protected by JWT roles:

- `GET /api/admin/orders`, `PATCH /api/admin/orders/:orderId`
- `PATCH /api/admin/orders/:orderId/requests/:requestType` — approve/reject `cancellation` or `return` requests.
- `GET|POST /api/admin/categories`, `PATCH|DELETE /api/admin/categories/:categoryId`
- `GET|POST /api/admin/coupons`, `PATCH|DELETE /api/admin/coupons/:couponId`
- `GET /api/admin/reviews`, `PATCH /api/admin/reviews/:reviewId`
- `GET /api/auth/users`, `POST /api/auth/users`, `PATCH /api/auth/users/:userId` (admin only)

`DELETE` for a category or coupon deactivates it instead of removing records referenced by past orders. Reactivating a category makes linked active/available batches visible in the catalog again. The admin dashboard includes online order counts, fulfillment queue size, active customer count, online revenue for today, and recent orders alongside existing inventory/POS statistics.

To verify the admin workflows locally:

1. Sign in with an admin account and confirm the new management links appear; sign in as staff and confirm restricted links are absent.
2. Create and deactivate a category, then assign an active category and multiple images/description to a medicine batch. Confirm the customer catalog still groups that batch correctly.
3. Create a coupon, try it in checkout, deactivate it, and verify checkout rejects it. Confirm existing orders retain their coupon snapshots.
4. Approve a pending review and verify it appears in the customer product rating; reject another and verify it remains hidden.
5. Search an order, advance it through fulfillment, record a tracking number, and verify the same updates appear in the customer’s order history/details. A COD order becomes paid when marked delivered.
6. Search and disable/reactivate a customer; confirm the disabled customer’s existing token is rejected. Create a team account and verify the selected role. Confirm the last active admin cannot be disabled or demoted.

The default return request window is seven days from the delivered status event. Set `RETURN_WINDOW_DAYS` to a whole number from 1 to 90 to match the pharmacy's approved policy. Return requests require admin review; approval does not put returned medicines back into saleable stock.

## Testing

The server API suite uses Node’s built-in test runner, Supertest, and an isolated in-memory MongoDB instance. It does not connect to the configured development/production database. The first run may download a MongoDB test binary.

```bash
cd server
npm install
npm test
```

Automated coverage includes valid/invalid customer login and auth protection, security headers and CORS origins, admin-created inventory and stock changes in the customer catalog, cart add/update/remove and stock limits, COD checkout/idempotent retries/inventory allocation, role-protected admin order fulfillment, customer cancellation/return requests, cancellation stock restoration, return-window validation, and explicit COD refund confirmation. It verifies a customer’s paginated order history reflects the same status/tracking updates visible to the admin. Stripe network calls and signed webhooks are not mocked by this suite; verify them manually in test mode using the Stripe CLI steps in **Checkout and Payments**.

Manual end-to-end checklist:

- **Authentication:** Register a customer, verify the email, sign in/out, request and use a password reset, reject reused/expired tokens, reject invalid credentials, and verify disabled accounts and expired JWTs are denied.
- **Catalog and inventory:** Search/filter/sort/paginate products; confirm category deactivation hides linked items; verify expired, inactive, and out-of-stock batches are excluded; test medicine creation/edit/deactivation and duplicate batch errors.
- **Cart and wishlist:** Persist across refresh/sign-in, isolate users, enforce integer/stock limits, retain unavailable entries visibly, and remove products from both lists.
- **Coupons and checkout:** Test valid, invalid, expired, inactive, out-of-scope, minimum-order, maximum-redemption and per-customer-limit coupons. Verify quote totals are server-calculated and stale inventory is rejected.
- **Payments and orders:** Place COD and Stripe test orders; retry with the same idempotency key; test a declined card, webhook signature failure, duplicate webhook delivery, and stock changes between payment and fulfillment. Confirm only paid/confirmed orders consume stock and successful Stripe payments are refunded when fulfillment fails.
- **Cancellation and returns:** Request cancellation before shipment, reject and resubmit it, then approve and verify the batch stock is restored once. Reject cancellation after shipment. Request a return within the configured window and test an expired request; verify COD approval requires an explicit offline-refund confirmation and returned medicine stock is not restored. For Stripe, verify full, pending, and failed refunds and `refund.updated` synchronization using test mode.
- **Admin:** Verify staff read-only order access and admin/pharmacist fulfillment access; advance a COD order and confirm it is marked paid on delivery; exercise category/coupon soft deactivation, review approve/reject, user role changes, session invalidation, and last-admin/self-protection.

## Frontend Setup

From the `client` directory, run:

```bash
npm install
npm run dev
```

Tailwind CSS 3 is configured through the Vite/PostCSS build. Utility classes are used in the responsive admin shell and dashboard, as well as customer storefront layout, shopping benefits, and cart confirmation feedback. Bootstrap styles remain enabled for legacy pages while they are converted incrementally, avoiding regressions across existing forms and customer flows.

During development, Vite proxies `/api` requests to the configured backend, avoiding cross-origin issues when Vite selects a different port. The default is `http://localhost:5001`; set `VITE_API_PROXY_TARGET` in the client environment to use a different backend port, or set `VITE_API_URL` to bypass the proxy. Client builds use the same-origin `/api` path by default, so they do not accidentally send production traffic to a visitor's localhost. For a separately hosted API, set `VITE_API_URL` to its public API base URL (for example, `https://api.example.com/api`) at build time and allow the frontend origin with `CLIENT_URL` or `CLIENT_URLS` on the server.

Product photos can be set in the medicine inventory form using an image URL. For local images, place files in `client/public/medicine-images` and use a path such as `/medicine-images/product.jpg`. Items without a product-specific image use the bundled illustrative photo.

The sample catalog expects authorized photos named `paracip-500.jpg`, `cetzine-10mg.jpg`, `limcee-500-orange-chewable.jpg`, and `pepfiz-orange-effervescent.jpg` in that folder. Missing files fall back to the clearly labeled illustrative photo.

The bundled illustrative photo is from [Unsplash](https://images.unsplash.com/photo-1584308666744-24d5c474f2ae) and is used under the [Unsplash License](https://unsplash.com/license).