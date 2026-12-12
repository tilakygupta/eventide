import { Router } from "express";
import type { RequestHandler } from "express";

export type EventFilters = {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
};

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function parseFilters(query: Record<string, unknown>): EventFilters | null {
  const filters: EventFilters = {};

  for (const key of ["name", "venue", "category"] as const) {
    const value = query[key];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string" || value.trim().length > 150) return null;

    const trimmed = value.trim();
    if (trimmed) filters[key] = trimmed;
  }

  for (const key of ["from", "to"] as const) {
    const value = query[key];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string" || !isCalendarDate(value)) return null;

    filters[key] = value;
  }

  for (const key of ["minPrice", "maxPrice"] as const) {
    const value = query[key];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string" || !/^\d{1,8}(\.\d{1,2})?$/.test(value)) {
      return null;
    }

    filters[key] = Number(value);
  }

  if (filters.from && filters.to && filters.from > filters.to) return null;

  if (
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
  ) {
    return null;
  }

  return filters;
}

export function createEventReadRouter(
  authenticate: RequestHandler,
  listEvents: (filters: EventFilters) => Promise<unknown[]>,
) {
  const router = Router();

  const sendEvents: RequestHandler = async (req, res, next) => {
    const filters = parseFilters(req.query);

    if (!filters) {
      res.status(400).json({
        message: "Check the event search filters and ranges.",
      });
      return;
    }

    try {
      res.json(await listEvents(filters));
    } catch (error) {
      next(error);
    }
  };

  router.get("/", authenticate, sendEvents);
  router.get("/search", authenticate, sendEvents);

  return router;
}