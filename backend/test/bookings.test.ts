import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createAuth } from "../src/auth.ts";
import { createBookingRouter } from "../src/booking-routes.ts";

const secret = "eventide-booking-test-secret-only";
const auth = createAuth(secret, async (id) => ({ id, role: "user" }));
const app = express();

app.use(express.json());
app.use("/api", createBookingRouter(auth.authenticate, {
  async bookTickets(userId, eventId, tickets) {
    assert.equal(userId, 1);
    assert.equal(eventId, 4);

    return tickets > 2
      ? { status: "unavailable" }
      : { status: "booked", id: 7 };
  },
  async listMyBookings(userId) {
    assert.equal(userId, 1);
    return [{ id: 7, tickets: 2 }];
  },
  async cancelBooking(userId, bookingId) {
    if (userId !== 1) return "forbidden";
    return bookingId === 7 ? "cancelled" : "unavailable";
  },
}));

function bearer(id: number) {
  return `Bearer ${jwt.sign({}, secret, {
    algorithm: "HS256",
    subject: String(id),
  })}`;
}

test("requires login to read bookings", async () => {
  await request(app).get("/api/bookings/me").expect(401);
});

test("books tickets for the user identified by their token", async () => {
  const response = await request(app)
    .post("/api/events/4/book")
    .set("Authorization", bearer(1))
    .send({ tickets: 2, user_id: 99, total_price: 1 })
    .expect(201);

  assert.deepEqual(response.body, { id: 7 });
});

test("rejects invalid quantities and insufficient seats", async () => {
  for (const tickets of [0, -1, 1.5, "2"]) {
    await request(app)
      .post("/api/events/4/book")
      .set("Authorization", bearer(1))
      .send({ tickets })
      .expect(400);
  }

  await request(app)
    .post("/api/events/4/book")
    .set("Authorization", bearer(1))
    .send({ tickets: 3 })
    .expect(409);
});

test("returns the authenticated user's booking history", async () => {
  const response = await request(app)
    .get("/api/bookings/me")
    .set("Authorization", bearer(1))
    .expect(200);

  assert.deepEqual(response.body, [{ id: 7, tickets: 2 }]);
});

test("allows only the owner to cancel and rejects an unavailable cancellation", async () => {
  await request(app)
    .post("/api/bookings/7/cancel")
    .set("Authorization", bearer(2))
    .expect(403);

  await request(app)
    .post("/api/bookings/7/cancel")
    .set("Authorization", bearer(1))
    .expect(200);

  await request(app)
    .post("/api/bookings/8/cancel")
    .set("Authorization", bearer(1))
    .expect(409);
});