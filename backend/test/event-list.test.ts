import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createAuth } from "../src/auth.ts";
import { createEventReadRouter } from "../src/event-read-routes.ts";

const secret = "eventide-event-list-test-secret";
const auth = createAuth(secret, async (id) => ({ id, role: "user" }));
const authorization = `Bearer ${jwt.sign({}, secret, {
  algorithm: "HS256",
  subject: "1",
})}`;

const app = express();

app.use(
  "/api/events",
  createEventReadRouter(auth.authenticate, async (filters) => {
    return [{
      id: 1,
      name: filters.name ?? "Mumbai Music Night",
    }];
  }),
);

test("requires login to list events", async () => {
  await request(app).get("/api/events").expect(401);
});

test("lets a regular user list upcoming events", async () => {
  const response = await request(app)
    .get("/api/events")
    .set("Authorization", authorization)
    .expect(200);

  assert.deepEqual(response.body, [{ id: 1, name: "Mumbai Music Night" }]);
});

test("passes trimmed search filters to the event store", async () => {
  const response = await request(app)
    .get("/api/events/search")
    .query({ name: "  Music  " })
    .set("Authorization", authorization)
    .expect(200);

  assert.deepEqual(response.body, [{ id: 1, name: "Music" }]);
});

test("rejects reversed ranges and invalid calendar dates", async () => {
  for (const query of [
    { minPrice: "500", maxPrice: "100" },
    { from: "2027-01-20", to: "2027-01-10" },
    { from: "2027-02-30" },
  ]) {
    await request(app)
      .get("/api/events/search")
      .query(query)
      .set("Authorization", authorization)
      .expect(400);
  }
});