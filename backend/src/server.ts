import { createApp } from "./app.ts";
import { createUser, findUserByEmail, findUserById } from "./user-store.ts";
import { createAuth } from "./auth.ts";
import { createEventRouter } from "./event-routes.ts";
import { createEventReadRouter } from "./event-read-routes.ts";
import { createEventAdminRouter } from "./event-admin-routes.ts";
import {
  createEvent,
  listEvents,
  updateEvent,
  deleteEvent,
  addSeats,
} from "./event-store.ts";
import { createBookingRouter } from "./booking-routes.ts";
import { bookTickets, listMyBookings, cancelBooking } from "./booking-store.ts";

const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error("Set JWT_SECRET in backend/.env before starting the server.");
}

const app = createApp({ createUser, findUserByEmail }, jwtSecret);
const auth = createAuth(jwtSecret, findUserById);

app.use("/api/events", createEventRouter(auth, createEvent));
app.use("/api/events", createEventReadRouter(auth.authenticate, listEvents));
app.use(
  "/api/events",
  createEventAdminRouter(auth, { updateEvent, deleteEvent, addSeats }),
);
app.use(
  "/api",
  createBookingRouter(auth.authenticate, {
    bookTickets,
    listMyBookings,
    cancelBooking,
  }),
);

const port = 5000;

app.listen(port, "127.0.0.1", () => {
  console.log(`Eventide API running at http://127.0.0.1:${port}`);
});