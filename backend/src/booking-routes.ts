import { Router } from "express";
import type { RequestHandler } from "express";

export type BookResult =
  | { status: "booked"; id: number }
  | { status: "missing" | "unavailable" };

export type CancelResult =
  | "cancelled"
  | "missing"
  | "forbidden"
  | "unavailable";

type BookingStore = {
  bookTickets(userId: number, eventId: number, tickets: number): Promise<BookResult>;
  listMyBookings(userId: number): Promise<unknown[]>;
  cancelBooking(userId: number, bookingId: number): Promise<CancelResult>;
};

function parseId(value: string): number | null {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && id <= 2147483647 ? id : null;
}

export function createBookingRouter(
  authenticate: RequestHandler,
  store: BookingStore,
) {
  const router = Router();

  router.post("/events/:id/book", authenticate, async (req, res, next) => {
    const eventId = parseId(req.params.id);
    const tickets = req.body?.tickets;

    if (
      eventId === null ||
      !Number.isInteger(tickets) ||
      tickets < 1 ||
      tickets > 4294967295
    ) {
      res.status(400).json({
        message: "Provide a valid event ID and a positive whole number of tickets.",
      });
      return;
    }

    try {
      const result = await store.bookTickets(res.locals.user.id, eventId, tickets);

      if (result.status === "booked") {
        res.status(201).json({ id: result.id });
      } else if (result.status === "missing") {
        res.status(404).json({ message: "Event not found." });
      } else {
        res.status(409).json({
          message: "This event has started or does not have enough seats.",
        });
      }
    } catch (error) {
      next(error);
    }
  });

  router.get("/bookings/me", authenticate, async (_req, res, next) => {
    try {
      res.json(await store.listMyBookings(res.locals.user.id));
    } catch (error) {
      next(error);
    }
  });

  router.post("/bookings/:id/cancel", authenticate, async (req, res, next) => {
    const bookingId = parseId(req.params.id);

    if (bookingId === null) {
      res.status(400).json({ message: "Invalid booking ID." });
      return;
    }

    try {
      const result = await store.cancelBooking(res.locals.user.id, bookingId);

      if (result === "cancelled") {
        res.json({ message: "Booking cancelled." });
      } else if (result === "missing") {
        res.status(404).json({ message: "Booking not found." });
      } else if (result === "forbidden") {
        res.status(403).json({ message: "You can only cancel your own bookings." });
      } else {
        res.status(409).json({ message: "This booking can no longer be cancelled." });
      }
    } catch (error) {
      next(error);
    }
  });

  return router;
}