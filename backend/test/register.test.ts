import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import request from "supertest";
import { createApp } from "../src/app.ts";

const validUser = {
  name: "Demo User",
  email: "demo@example.com",
  password: "example-password-123",
};

test("registers a user and stores a password hash", async () => {
  const app = createApp({
    async createUser(name, email, passwordHash) {
      assert.equal(name, validUser.name);
      assert.equal(email, validUser.email);
      assert.notEqual(passwordHash, validUser.password);
      assert.equal(await bcrypt.compare(validUser.password, passwordHash), true);
      return 1;
    },
  });

  const response = await request(app)
    .post("/api/auth/register")
    .send({ ...validUser, role: "admin" });

  assert.equal(response.status, 201);
  assert.deepEqual(response.body, {
    id: 1,
    name: validUser.name,
    email: validUser.email,
    role: "user",
  });
});

test("rejects invalid input before writing to the database", async () => {
  const app = createApp({
    async createUser() {
      assert.fail("Invalid input must not reach the database");
    },
  });

  const response = await request(app)
    .post("/api/auth/register")
    .send({ ...validUser, password: "short" });

  assert.equal(response.status, 400);
});

test("returns 409 when the email is already registered", async () => {
  const app = createApp({
    async createUser() {
      return null;
    },
  });

  const response = await request(app)
    .post("/api/auth/register")
    .send(validUser);

  assert.equal(response.status, 409);
});