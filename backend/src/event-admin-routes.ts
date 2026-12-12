import { Router } from "express";
import type { createAuth } from "./auth.ts";
import { parseEventDetails, type EventDetails } from "./event-validation.ts";

type EventAdminStore = {
  updateEvent(
    id: number,
    event: EventDetails,
  ): Promise<"updated" | "missing" | "duplicate">;
  deleteEvent(id: number): Promise<boolean>;
  addSeats(id: number, seats: number): Promise<"updated" | "missing" | "limit">;
};

function parseId(value: string): number | null {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && id <= 2147483647 ? id : null;
}

export function createEventAdminRouter(
  auth: ReturnType<typeof createAuth>,
  store: EventAdminStore,
) {
  const router = Router();

  router.put("/:id", auth.authenticate, auth.requireAdmin, async (req, res, next) => {
    const id = parseId(req.params.id);
    const parsed = parseEventDetails(req.body);

    if (id === null || "message" in parsed) {
      res.status(400).json({
        message: id === null ? "Invalid event ID." : ("message" in parsed ? parsed.message : "Invalid event."),
      });
      return;
    }

    try {
      const result = await store.updateEvent(id, parsed.details);

      if (result === "missing") {
        res.status(404).json({ message: "Event not found." });
      } else if (result === "duplicate") {
        res.status(409).json({ message: "This event code already exists." });
      } else {
        res.json({ message: "Event updated." });
      }
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", auth.authenticate, auth.requireAdmin, async (req, res, next) => {
    const id = parseId(req.params.id);
    if (id === null) {
      res.status(400).json({ message: "Invalid event ID." });
      return;
    }

    try {
      if (!(await store.deleteEvent(id))) {
        res.status(404).json({ message: "Event not found." });
        return;
      }

      res.json({ message: "Event removed." });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/add-seats", auth.authenticate, auth.requireAdmin, async (req, res, next) => {
    const id = parseId(req.params.id);
    const seats = req.body?.seats;

    if (id === null || !Number.isInteger(seats) || seats < 1 || seats > 4294967295) {
      res.status(400).json({ message: "Provide a valid event ID and positive seat count." });
      return;
    }

    try {
      const result = await store.addSeats(id, seats);

      if (result === "missing") {
        res.status(404).json({ message: "Event not found." });
      } else if (result === "limit") {
        res.status(409).json({ message: "The resulting seat count exceeds the allowed limit." });
      } else {
        res.json({ message: "Seats added." });
      }
    } catch (error) {
      next(error);
    }
  });

  return router;
}