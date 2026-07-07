import assert from "node:assert/strict";
import { test } from "node:test";
import request from "supertest";
import { createApp } from "./app.js";
import { resetStoreForTests } from "./store.js";

test("health endpoint reports mock mode", async () => {
  const response = await request(createApp()).get("/health").expect(200);
  assert.equal(response.body.ok, true);
  assert.equal(response.body.mode, "mock");
});

test("catalog exposes countries and services", async () => {
  const app = createApp();
  const countries = await request(app).get("/catalog/countries").expect(200);
  assert.ok(countries.body.length >= 3);

  const services = await request(app).get("/catalog/services?country=US").expect(200);
  assert.ok(services.body.some((service: { id: string }) => service.id === "telegram"));
});

test("activation deducts balance and later returns an OTP", async () => {
  await resetStoreForTests();
  const app = createApp();

  const walletBefore = await request(app).get("/wallet").expect(200);
  const activation = await request(app)
    .post("/activations")
    .send({ countryCode: "US", serviceId: "telegram" })
    .expect(201);

  const walletAfter = await request(app).get("/wallet").expect(200);
  assert.ok(walletAfter.body.balance < walletBefore.body.balance);
  assert.equal(activation.body.status, "waiting");

  await new Promise((resolve) => setTimeout(resolve, 8500));
  const updated = await request(app).get(`/activations/${activation.body.id}`).expect(200);
  assert.equal(updated.body.status, "received");
  assert.match(updated.body.otpCode, /^\d{6}$/);
});

test("cancel refunds waiting activations", async () => {
  await resetStoreForTests();
  const app = createApp();
  const walletBefore = await request(app).get("/wallet").expect(200);
  const activation = await request(app)
    .post("/activations")
    .send({ countryCode: "GB", serviceId: "facebook" })
    .expect(201);

  const canceled = await request(app)
    .post(`/activations/${activation.body.id}/cancel`)
    .expect(200);
  const walletAfter = await request(app).get("/wallet").expect(200);

  assert.equal(canceled.body.status, "canceled");
  assert.equal(walletAfter.body.balance, walletBefore.body.balance);
});
