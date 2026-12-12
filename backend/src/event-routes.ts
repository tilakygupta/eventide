import { Router } from "express";
import type { createAuth } from "./auth.ts";

export type EventInput = {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: Date;
  ticket_price: number;
  seats_available: number;
};

function isEventText(value: unknown): value is string {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= 150;
}

export function createEventRouter(
  auth: ReturnType<typeof createAuth>,
  createEvent: (event: EventInput) => Promise<number | null>,
) {
  const router = Router();

  router.post("/", auth.authenticate, auth.requireAdmin, async (req, res) => {
    const {
      event_code,
      name,
      venue,
      category,
      date_time,
      ticket_price,
      seats_available,
    } = req.body ?? {};

    if (
      !isEventText(event_code) ||
      !isEventText(name) ||
      !isEventText(venue) ||
      !isEventText(category)
    ) {
      res.status(400).json({
        message: "Enter an event code, name, venue, and category.",
      });
      return;
    }

    const startsAt =
      typeof date_time === "string" && /(?:Z|[+-]\d{2}:\d{2})$/.test(date_time)
        ? new Date(date_time)
        : new Date(NaN);

    if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= Date.now()) {
      res.status(400).json({
        message: "Enter a future event date and time with a timezone.",
      });
      return;
    }

    if (
      typeof ticket_price !== "number" ||
      !Number.isFinite(ticket_price) ||
      ticket_price < 0 ||
      ticket_price > 99999999.99 ||
      Math.abs(ticket_price * 100 - Math.round(ticket_price * 100)) > 0.000002
    ) {
      res.status(400).json({
        message: "Enter a non-negative ticket price with at most two decimals.",
      });
      return;
    }

    if (
      !Number.isInteger(seats_available) ||
      seats_available < 0 ||
      seats_available > 4294967295
    ) {
      res.status(400).json({
        message: "Available seats must be a non-negative whole number within range.",
      });
      return;
    }

    try {
      const id = await createEvent({
        event_code: event_code.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category: category.trim(),
        date_time: startsAt,
        ticket_price,
        seats_available,
      });

      if (id === null) {
        res.status(409).json({ message: "This event code already exists." });
        return;
      }

      res.status(201).json({ id });
    } catch {
      res.status(500).json({ message: "Could not create the event." });
    }
  });

  return router;
}