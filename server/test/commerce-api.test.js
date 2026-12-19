import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "pharmacare-api-test-secret";
process.env.CLIENT_URLS = "http://localhost:5173,http://localhost:4173";
process.env.CHECKOUT_TAX_RATE = "0";
process.env.SHIPPING_PICKUP_AMOUNT = "0";
process.env.RETURN_WINDOW_DAYS = "7";

const { app } = await import("../server.js");
const { default: Cart } = await import("../models/Cart.js");
const { default: Medicine } = await import("../models/Medicine.js");
const { default: Order } = await import("../models/Order.js");
const { default: Payment } = await import("../models/Payment.js");
const { default: User } = await import("../models/User.js");

let mongoServer;
let mongoDbPath;

const createUser = async (email, role = "customer") =>
  User.create({
    name: role === "admin" ? "Pharmacy Admin" : "Test Customer",
    email,
    password: await bcrypt.hash("TestPassword123!", 4),
    emailVerified: true,
    role
  });

const login = async (email) => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "TestPassword123!" });
  assert.equal(response.status, 200);
  return response.body.token;
};

const createMedicine = async (overrides = {}) =>
  Medicine.create({
    name: "Test Paracetamol",
    genericName: "Paracetamol",
    category: "Pain Relief",
    manufacturer: "Test Pharma",
    batchNumber: "TEST-BATCH-1",
    purchasePrice: 5,
    sellingPrice: 10,
    quantity: 8,
    expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    ...overrides
  });

const authHeader = (token) => ({ Authorization: `Bearer ${token}` });

before(async () => {
  mongoDbPath = mkdtempSync(join(tmpdir(), "pharmacare-test-mongo-"));
  mongoServer = await MongoMemoryServer.create({
    instance: { dbPath: mongoDbPath }
  });
  await mongoose.connect(mongoServer.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});

beforeEach(async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) =>
      collection.deleteMany({})
    )
  );
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
  if (mongoDbPath) rmSync(mongoDbPath, { recursive: true, force: true });
});

describe("commerce API", () => {
  it("applies security headers and permits configured client origins", async () => {
    const response = await request(app)
      .get("/")
      .set("Origin", "http://localhost:4173");

    assert.equal(response.status, 200);
    assert.equal(response.headers["x-content-type-options"], "nosniff");
    assert.equal(response.headers["access-control-allow-origin"], "http://localhost:4173");
  });

  it("authenticates customers and protects customer routes", async () => {
    const user = await createUser("customer-auth@example.test");
    const invalidLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "wrong-password" });
    assert.equal(invalidLogin.status, 401);

    const token = await login(user.email);
    const cartResponse = await request(app).get("/api/customer/cart");
    assert.equal(cartResponse.status, 401);

    const authenticatedCart = await request(app)
      .get("/api/customer/cart")
      .set(authHeader(token));
    assert.equal(authenticatedCart.status, 200);
    assert.deepEqual(authenticatedCart.body.cart.items, []);
  });

  it("shows admin-managed inventory and stock changes in the customer catalog", async () => {
    const admin = await createUser("admin-inventory@example.test", "admin");
    const adminToken = await login(admin.email);
    const customer = await createUser("customer-catalog@example.test");
    const customerToken = await login(customer.email);

    const created = await request(app)
      .post("/api/medicines")
      .set(authHeader(adminToken))
      .send({
        name: "Catalog Linked Medicine",
        genericName: "Linked Active",
        category: "Vitamins",
        manufacturer: "PharmaCare Test",
        description: "Created through the admin inventory API",
        imageUrl: "https://example.test/linked-medicine.jpg",
        batchNumber: "LINKED-BATCH-1",
        purchasePrice: 4,
        sellingPrice: 12,
        quantity: 5,
        minimumStock: 1,
        expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
      });
    assert.equal(created.status, 201);

    const firstCatalog = await request(app)
      .get("/api/customer/medicines")
      .set(authHeader(customerToken));
    assert.equal(firstCatalog.status, 200);
    assert.equal(firstCatalog.body.total, 1);
    assert.equal(firstCatalog.body.medicines[0]._id, created.body.medicine._id);
    assert.equal(firstCatalog.body.medicines[0].availableQuantity, 5);
    assert.equal(firstCatalog.body.medicines[0].sellingPrice, 12);

    const changedStock = await request(app)
      .put(`/api/medicines/${created.body.medicine._id}`)
      .set(authHeader(adminToken))
      .send({ quantity: 2 });
    assert.equal(changedStock.status, 200);

    const refreshedCatalog = await request(app)
      .get("/api/customer/medicines")
      .set(authHeader(customerToken));
    assert.equal(refreshedCatalog.status, 200);
    assert.equal(refreshedCatalog.body.medicines[0].availableQuantity, 2);
  });

  it("adds, updates, rejects over-stock quantities, and removes cart items", async () => {
    const user = await createUser("customer-cart@example.test");
    const token = await login(user.email);
    const medicine = await createMedicine();

    const outOfStock = await request(app)
      .post("/api/customer/cart/items")
      .set(authHeader(token))
      .send({ medicineId: medicine.id, quantity: 9 });
    assert.equal(outOfStock.status, 409);
    assert.equal(outOfStock.body.code, "INSUFFICIENT_STOCK");

    const added = await request(app)
      .post("/api/customer/cart/items")
      .set(authHeader(token))
      .send({ medicineId: medicine.id, quantity: 3 });
    assert.equal(added.status, 201);
    assert.equal(added.body.cart.itemCount, 3);

    const updated = await request(app)
      .patch(`/api/customer/cart/items/${medicine.id}`)
      .set(authHeader(token))
      .send({ quantity: 2 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.cart.items[0].quantity, 2);

    const removed = await request(app)
      .delete(`/api/customer/cart/items/${medicine.id}`)
      .set(authHeader(token));
    assert.equal(removed.status, 200);
    assert.equal(removed.body.cart.itemCount, 0);
  });

  it("creates an idempotent COD order and enforces admin fulfillment transitions", async () => {
    const customer = await createUser("customer-order@example.test");
    const customerToken = await login(customer.email);
    const admin = await createUser("admin-order@example.test", "admin");
    const adminToken = await login(admin.email);
    const medicine = await createMedicine();
    await Cart.create({
      user: customer._id,
      items: [{ medicine: medicine._id, quantity: 2 }]
    });

    const checkoutInput = {
      shippingMethod: "pickup",
      shippingAddress: {
        fullName: "Test Customer",
        phone: "9000000000",
        addressLine1: "1 Test Street",
        city: "Pune",
        state: "Maharashtra",
        postalCode: "411001"
      },
      idempotencyKey: "test-cod-order-001"
    };
    const checkout = await request(app)
      .post("/api/customer/checkout/cod")
      .set(authHeader(customerToken))
      .send(checkoutInput);
    assert.equal(checkout.status, 201);
    assert.equal(checkout.body.order.status, "confirmed");
    assert.equal(checkout.body.order.totalAmount, 20);
    assert.equal(await Medicine.findById(medicine._id).then((item) => item.quantity), 6);
    assert.equal(await Cart.findOne({ user: customer._id }).then((cart) => cart.items.length), 0);

    const repeatedCheckout = await request(app)
      .post("/api/customer/checkout/cod")
      .set(authHeader(customerToken))
      .send(checkoutInput);
    assert.equal(repeatedCheckout.status, 200);
    assert.equal(repeatedCheckout.body.order.id, checkout.body.order.id);

    const customerUpdate = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}`)
      .set(authHeader(customerToken))
      .send({ status: "processing" });
    assert.equal(customerUpdate.status, 403);

    const processing = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}`)
      .set(authHeader(adminToken))
      .send({ status: "processing" });
    assert.equal(processing.status, 200);

    const shipped = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}`)
      .set(authHeader(adminToken))
      .send({ status: "shipped", trackingNumber: "TRACK-123" });
    assert.equal(shipped.status, 200);
    assert.equal(shipped.body.order.trackingNumber, "TRACK-123");

    const delivered = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}`)
      .set(authHeader(adminToken))
      .send({ status: "delivered" });
    assert.equal(delivered.status, 200);
    assert.equal(delivered.body.order.paymentStatus, "paid");
    assert.equal(await Payment.findOne({ order: checkout.body.order.id }).then((payment) => payment.status), "paid");

    const invalidTransition = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}`)
      .set(authHeader(adminToken))
      .send({ status: "processing" });
    assert.equal(invalidTransition.status, 409);

    const customerOrder = await request(app)
      .get(`/api/customer/orders/${checkout.body.order.id}`)
      .set(authHeader(customerToken));
    assert.equal(customerOrder.status, 200);
    assert.equal(customerOrder.body.order.trackingNumber, "TRACK-123");
    assert.equal(customerOrder.body.order.statusHistory.at(-1).status, "delivered");

    const customerOrders = await request(app)
      .get("/api/customer/orders")
      .set(authHeader(customerToken));
    assert.equal(customerOrders.status, 200);
    assert.equal(customerOrders.body.total, 1);
    assert.equal(customerOrders.body.orders[0].id, checkout.body.order.id);
    assert.equal(customerOrders.body.orders[0].status, "delivered");
    assert.equal(customerOrders.body.orders[0].trackingNumber, "TRACK-123");

    const adminOrders = await request(app)
      .get("/api/admin/orders")
      .query({ search: checkout.body.order.orderNumber })
      .set(authHeader(adminToken));
    assert.equal(adminOrders.status, 200);
    assert.equal(adminOrders.body.total, 1);
    assert.equal(adminOrders.body.orders[0]._id, checkout.body.order.id);
    assert.equal(adminOrders.body.orders[0].status, customerOrders.body.orders[0].status);

    const savedOrder = await Order.findById(checkout.body.order.id);
    assert.equal(savedOrder.status, "delivered");
  });

  it("lets a customer request cancellation and restores reserved stock once when approved", async () => {
    const customer = await createUser("customer-cancel@example.test");
    const customerToken = await login(customer.email);
    const otherCustomer = await createUser("customer-cancel-other@example.test");
    const otherToken = await login(otherCustomer.email);
    const admin = await createUser("admin-cancel@example.test", "admin");
    const adminToken = await login(admin.email);
    const medicine = await createMedicine();
    await Cart.create({
      user: customer._id,
      items: [{ medicine: medicine._id, quantity: 2 }]
    });

    const checkout = await request(app)
      .post("/api/customer/checkout/cod")
      .set(authHeader(customerToken))
      .send({
        shippingMethod: "pickup",
        shippingAddress: {
          fullName: "Test Customer",
          phone: "9000000000",
          addressLine1: "1 Test Street",
          city: "Pune",
          state: "Maharashtra",
          postalCode: "411001"
        },
        idempotencyKey: "test-cancel-order-001"
      });
    assert.equal(checkout.status, 201);
    assert.equal(await Medicine.findById(medicine._id).then((item) => item.quantity), 6);

    const privateOrder = await request(app)
      .post(`/api/customer/orders/${checkout.body.order.id}/cancellation-request`)
      .set(authHeader(otherToken))
      .send({ reason: "Ordered by mistake" });
    assert.equal(privateOrder.status, 404);

    const invalidReason = await request(app)
      .post(`/api/customer/orders/${checkout.body.order.id}/cancellation-request`)
      .set(authHeader(customerToken))
      .send({ reason: "No" });
    assert.equal(invalidReason.status, 400);

    const firstRequest = await request(app)
      .post(`/api/customer/orders/${checkout.body.order.id}/cancellation-request`)
      .set(authHeader(customerToken))
      .send({ reason: "I no longer need this medicine" });
    assert.equal(firstRequest.status, 201);
    assert.equal(firstRequest.body.order.cancellationRequest.status, "pending");

    const rejected = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}/requests/cancellation`)
      .set(authHeader(adminToken))
      .send({ decision: "reject", note: "The order is already being prepared" });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.order.cancellationRequest.status, "rejected");
    assert.equal(rejected.body.order.status, "confirmed");

    const secondRequest = await request(app)
      .post(`/api/customer/orders/${checkout.body.order.id}/cancellation-request`)
      .set(authHeader(customerToken))
      .send({ reason: "Please cancel before shipment" });
    assert.equal(secondRequest.status, 201);

    const approved = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}/requests/cancellation`)
      .set(authHeader(adminToken))
      .send({ decision: "approve" });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.order.status, "cancelled");
    assert.equal(approved.body.order.paymentStatus, "cancelled");
    assert.equal(approved.body.order.cancellationRequest.status, "approved");
    assert.equal(await Medicine.findById(medicine._id).then((item) => item.quantity), 8);
    assert.equal(
      await Payment.findOne({ order: checkout.body.order.id }).then((payment) => payment.status),
      "cancelled"
    );

    const duplicateApproval = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}/requests/cancellation`)
      .set(authHeader(adminToken))
      .send({ decision: "approve" });
    assert.equal(duplicateApproval.status, 409);
    assert.equal(await Medicine.findById(medicine._id).then((item) => item.quantity), 8);
  });

  it("requires offline COD refund confirmation and never restocks returned medicines", async () => {
    const customer = await createUser("customer-return@example.test");
    const customerToken = await login(customer.email);
    const admin = await createUser("admin-return@example.test", "admin");
    const adminToken = await login(admin.email);
    const medicine = await createMedicine();
    await Cart.create({
      user: customer._id,
      items: [{ medicine: medicine._id, quantity: 2 }]
    });

    const checkout = await request(app)
      .post("/api/customer/checkout/cod")
      .set(authHeader(customerToken))
      .send({
        shippingMethod: "pickup",
        shippingAddress: {
          fullName: "Test Customer",
          phone: "9000000000",
          addressLine1: "1 Test Street",
          city: "Pune",
          state: "Maharashtra",
          postalCode: "411001"
        },
        idempotencyKey: "test-return-order-001"
      });
    assert.equal(checkout.status, 201);

    for (const status of ["processing", "shipped", "delivered"]) {
      const updated = await request(app)
        .patch(`/api/admin/orders/${checkout.body.order.id}`)
        .set(authHeader(adminToken))
        .send({ status });
      assert.equal(updated.status, 200);
      if (status === "shipped") {
        const lateCancellation = await request(app)
          .post(`/api/customer/orders/${checkout.body.order.id}/cancellation-request`)
          .set(authHeader(customerToken))
          .send({ reason: "Please cancel this shipment" });
        assert.equal(lateCancellation.status, 409);
      }
    }

    const deliveredOrder = await request(app)
      .get(`/api/customer/orders/${checkout.body.order.id}`)
      .set(authHeader(customerToken));
    assert.equal(deliveredOrder.status, 200);
    assert.equal(deliveredOrder.body.order.returnRequestEligible, true);

    const requested = await request(app)
      .post(`/api/customer/orders/${checkout.body.order.id}/return-request`)
      .set(authHeader(customerToken))
      .send({ reason: "Package arrived damaged" });
    assert.equal(requested.status, 201);
    assert.equal(requested.body.order.returnRequestEligible, false);
    assert.equal(requested.body.order.returnRequest.status, "pending");

    const missingConfirmation = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}/requests/return`)
      .set(authHeader(adminToken))
      .send({ decision: "approve" });
    assert.equal(missingConfirmation.status, 400);
    assert.equal(
      await Order.findById(checkout.body.order.id).then((order) => order.returnRequest.status),
      "pending"
    );

    const approved = await request(app)
      .patch(`/api/admin/orders/${checkout.body.order.id}/requests/return`)
      .set(authHeader(adminToken))
      .send({ decision: "approve", offlineRefundConfirmed: true });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.order.status, "returned");
    assert.equal(approved.body.order.paymentStatus, "refunded");
    assert.equal(approved.body.order.returnRequest.status, "approved");
    assert.equal(await Medicine.findById(medicine._id).then((item) => item.quantity), 6);
    assert.equal(
      await Payment.findOne({ order: checkout.body.order.id }).then((payment) => payment.status),
      "refunded"
    );
  });

  it("rejects return requests after the configured return window", async () => {
    const customer = await createUser("customer-expired-return@example.test");
    const customerToken = await login(customer.email);
    const admin = await createUser("admin-expired-return@example.test", "admin");
    const adminToken = await login(admin.email);
    const medicine = await createMedicine();
    await Cart.create({
      user: customer._id,
      items: [{ medicine: medicine._id, quantity: 1 }]
    });

    const checkout = await request(app)
      .post("/api/customer/checkout/cod")
      .set(authHeader(customerToken))
      .send({
        shippingMethod: "pickup",
        shippingAddress: {
          fullName: "Test Customer",
          phone: "9000000000",
          addressLine1: "1 Test Street",
          city: "Pune",
          state: "Maharashtra",
          postalCode: "411001"
        },
        idempotencyKey: "test-expired-return-001"
      });
    assert.equal(checkout.status, 201);

    for (const status of ["processing", "shipped", "delivered"]) {
      const updated = await request(app)
        .patch(`/api/admin/orders/${checkout.body.order.id}`)
        .set(authHeader(adminToken))
        .send({ status });
      assert.equal(updated.status, 200);
    }

    await Order.updateOne(
      { _id: checkout.body.order.id },
      {
        $set: {
          deliveredAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
          "statusHistory.$[delivery].changedAt": new Date(Date.now() - 8 * 24 * 60 * 60 * 1000)
        }
      },
      { arrayFilters: [{ "delivery.status": "delivered" }] }
    );
    const expiredRequest = await request(app)
      .post(`/api/customer/orders/${checkout.body.order.id}/return-request`)
      .set(authHeader(customerToken))
      .send({ reason: "I want to return this item" });
    assert.equal(expiredRequest.status, 409);
    assert.match(expiredRequest.body.message, /within 7 days/);
  });
});
