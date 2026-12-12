import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createAuth } from "../src/auth.ts";
import { createEventRouter } from "../src/event-routes.ts";

const secret = "eventide-events-test-secret-only";
const auth = createAuth(secret, async (id) => {
  if (id === 1) return { id, role: "user" };
  if (id === 2) return { id, role: "admin" };
  return null;
});

const app = express();
app.use(express.json());
app.use(
  "/api/events",
  createEventRouter(auth, async (event) => {
    return event.event_code === "EXISTS" ? null : 42;
  }),
);

const event = {
  event_code: "MUSIC-001",
  name: "Mumbai Music Night",
  venue: "Bandra",
  category: "Concert",
  date_time: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  ticket_price: 499,
  seats_available: 50,
};

function tokenFor(id: number) {
  return jwt.sign({}, secret, {
    algorithm: "HS256",
    subject: String(id),
    expiresIn: "5m",
  });
}

test("requires a token to create an event", async () => {
  const response = await request(app).post("/api/events").send(event);
  assert.equal(response.status, 401);
});

test("rejects event creation by a regular user", async () => {
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${tokenFor(1)}`)
    .send(event);

  assert.equal(response.status, 403);
});

test("creates an event for an admin", async () => {
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${tokenFor(2)}`)
    .send(event);

  assert.equal(response.status, 201);
  assert.deepEqual(response.body, { id: 42 });
});

test("rejects invalid data and duplicate event codes", async () => {
  const invalid = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${tokenFor(2)}`)
    .send({ ...event, seats_available: -1 });

  assert.equal(invalid.status, 400);

  const duplicate = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${tokenFor(2)}`)
    .send({ ...event, event_code: "EXISTS" });

  assert.equal(duplicate.status, 409);
});