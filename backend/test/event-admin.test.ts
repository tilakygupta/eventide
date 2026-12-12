import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createAuth } from "../src/auth.ts";
import { createEventAdminRouter } from "../src/event-admin-routes.ts";

const secret = "eventide-admin-test-secret-only";
const auth = createAuth(secret, async (id) => ({
  id,
  role: id === 2 ? "admin" : "user",
}));

const app = express();
app.use(express.json());
app.use("/api/events", createEventAdminRouter(auth, {
  async updateEvent(id, event) {
    if (id !== 1) return "missing";
    return event.event_code === "TAKEN" ? "duplicate" : "updated";
  },
  async deleteEvent(id) {
    return id === 1;
  },
  async addSeats(id, seats) {
    assert.equal(seats, 10);
    return id === 1 ? "updated" : "missing";
  },
}));

function bearer(id: number) {
  return `Bearer ${jwt.sign({}, secret, {
    algorithm: "HS256",
    subject: String(id),
  })}`;
}

const details = {
  event_code: "MUSIC-001",
  name: "Mumbai Music Night",
  venue: "Bandra",
  category: "Concert",
  date_time: new Date(Date.now() + 86400000).toISOString(),
  ticket_price: 499,
};

test("requires admin access for event changes", async () => {
  await request(app).delete("/api/events/1").expect(401);
  await request(app)
    .put("/api/events/1")
    .set("Authorization", bearer(1))
    .send(details)
    .expect(403);
  await request(app)
    .post("/api/events/1/add-seats")
    .set("Authorization", bearer(1))
    .send({ seats: 10 })
    .expect(403);
});

test("updates event details and rejects a duplicate code", async () => {
  await request(app)
    .put("/api/events/1")
    .set("Authorization", bearer(2))
    .send(details)
    .expect(200);
  await request(app)
    .put("/api/events/1")
    .set("Authorization", bearer(2))
    .send({ ...details, event_code: "TAKEN" })
    .expect(409);
});

test("removes an existing event and returns 404 for a missing one", async () => {
  await request(app).delete("/api/events/1").set("Authorization", bearer(2)).expect(200);
  await request(app).delete("/api/events/99").set("Authorization", bearer(2)).expect(404);
});

test("adds seats and rejects an invalid quantity", async () => {
  await request(app)
    .post("/api/events/1/add-seats")
    .set("Authorization", bearer(2))
    .send({ seats: 10 })
    .expect(200);
  await request(app)
    .post("/api/events/1/add-seats")
    .set("Authorization", bearer(2))
    .send({ seats: 0 })
    .expect(400);
});