import { Router } from "express";
import type { createAuth } from "./auth.ts";
import { parseEventDetails, type EventDetails } from "./event-validation.ts";

export type EventInput = EventDetails & {
  seats_available: number;
};

export function createEventRouter(
  auth: ReturnType<typeof createAuth>,
  createEvent: (event: EventInput) => Promise<number | null>,
) {
  const router = Router();

  router.post("/", auth.authenticate, auth.requireAdmin, async (req, res, next) => {
    const parsed = parseEventDetails(req.body);

    if ("message" in parsed) {
      res.status(400).json({ message: parsed.message });
      return;
    }

    const seats = req.body?.seats_available;
    if (!Number.isInteger(seats) || seats < 0 || seats > 4294967295) {
      res.status(400).json({
        message: "Available seats must be a non-negative whole number within range.",
      });
      return;
    }

    try {
      const id = await createEvent({ ...parsed.details, seats_available: seats });

      if (id === null) {
        res.status(409).json({ message: "This event code already exists." });
        return;
      }

      res.status(201).json({ id });
    } catch (error) {
      next(error);
    }
  });

  return router;
}