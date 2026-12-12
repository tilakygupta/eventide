import { createApp } from "./app.ts";
import { createUser, findUserByEmail } from "./user-store.ts";

const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error("Set JWT_SECRET in backend/.env before starting the server.");
}

const app = createApp({ createUser, findUserByEmail }, jwtSecret);
const port = 5000;

app.listen(port, "127.0.0.1", () => {
  console.log(`Eventide API running at http://127.0.0.1:${port}`);
});