import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.ts";

const testSecret = "eventide-test-secret-only-used-in-automated-tests";
const password = "example-password-123";

const user = {
  id: 1,
  name: "Demo User",
  email: "demo@example.com",
  role: "user" as const,
  password_hash: await bcrypt.hash(password, 4),
};

const app = createApp(
  {
    async createUser() {
      assert.fail("Login must not create a user");
    },
    async findUserByEmail(email: string) {
      return email === user.email ? user : null;
    },
  },
  testSecret,
);

test("logs in and returns a signed token", async () => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email: user.email, password });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.user, {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  const payload = jwt.verify(response.body.token, testSecret, {
    algorithms: ["HS256"],
  });
  assert.equal(typeof payload === "object" && payload.sub, "1");
});

test("returns 401 for a wrong password or an unknown email", async () => {
  for (const credentials of [
    { email: user.email, password: "wrong-password" },
    { email: "unknown@example.com", password },
  ]) {
    const response = await request(app)
      .post("/api/auth/login")
      .send(credentials);

    assert.equal(response.status, 401);
    assert.deepEqual(response.body, {
      message: "Invalid email or password.",
    });
  }
});