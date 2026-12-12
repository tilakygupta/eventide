import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createAuth } from "../src/auth.ts";

const secret = "eventide-auth-test-secret-only";

const auth = createAuth(secret, async (id) => {
  if (id === 1) return { id, role: "user" };
  if (id === 2) return { id, role: "admin" };
  return null;
});

const app = express();

// This route exists only inside the test.
app.get("/admin-check", auth.authenticate, auth.requireAdmin, (_req, res) => {
  res.sendStatus(204);
});

function tokenFor(id: number) {
  return jwt.sign({}, secret, {
    algorithm: "HS256",
    subject: String(id),
    expiresIn: "5m",
  });
}

test("rejects missing or invalid tokens", async () => {
  const missing = await request(app).get("/admin-check");
  assert.equal(missing.status, 401);

  const invalid = await request(app)
    .get("/admin-check")
    .set("Authorization", "Bearer invalid-token");
  assert.equal(invalid.status, 401);
});

test("rejects a valid token for a user who no longer exists", async () => {
  const response = await request(app)
    .get("/admin-check")
    .set("Authorization", `Bearer ${tokenFor(99)}`);

  assert.equal(response.status, 401);
});

test("denies a regular user and allows an admin", async () => {
  const regular = await request(app)
    .get("/admin-check")
    .set("Authorization", `Bearer ${tokenFor(1)}`);
  assert.equal(regular.status, 403);

  const admin = await request(app)
    .get("/admin-check")
    .set("Authorization", `Bearer ${tokenFor(2)}`);
  assert.equal(admin.status, 204);
});