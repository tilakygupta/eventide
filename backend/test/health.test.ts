import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { createApp } from "../src/app.ts";

test("GET /api/health returns the Eventide API status", async () => {
  const response = await request(createApp()).get("/api/health");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    status: "ok",
    service: "eventide-api",
  });
});