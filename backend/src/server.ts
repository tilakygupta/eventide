import { createApp } from "./app.ts";
import { createUser, findUserByEmail, findUserById } from "./user-store.ts";
import { createAuth } from "./auth.ts";
import { createEventRouter } from "./event-routes.ts";
import { createEvent, listEvents } from "./event-store.ts";
import { createEventReadRouter } from "./event-read-routes.ts";

const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error("Set JWT_SECRET in backend/.env before starting the server.");
}

const app = createApp({ createUser, findUserByEmail }, jwtSecret);
const auth = createAuth(jwtSecret, findUserById);
app.use("/api/events", createEventRouter(auth, createEvent));
app.use("/api/events", createEventRouter(auth, createEvent));
app.use("/api/events", createEventReadRouter(auth.authenticate, listEvents));
const port = 5000;

app.listen(port, "127.0.0.1", () => {
  console.log(`Eventide API running at http://127.0.0.1:${port}`);
});