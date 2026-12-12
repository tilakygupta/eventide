import type { ResultSetHeader } from "mysql2";
import { pool } from "./db.ts";
import type { EventInput } from "./event-routes.ts";
import type { EventFilters } from "./event-read-routes.ts";

export async function createEvent(event: EventInput): Promise<number | null> {
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO events
        (event_code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        event.event_code,
        event.name,
        event.venue,
        event.category,
        event.date_time,
        event.ticket_price,
        event.seats_available,
      ],
    );

    return result.insertId;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      return null;
    }

    throw error;
  }
}

export async function listEvents(filters: EventFilters) {
  const conditions = [
    "deleted_at IS NULL",
    "date_time > UTC_TIMESTAMP(3)",
  ];

  const values: (string | number)[] = [];

  for (const column of ["name", "venue", "category"] as const) {
    const value = filters[column];

    if (value) {
      conditions.push(`LOCATE(?, ${column}) > 0`);
      values.push(value);
    }
  }

  if (filters.from) {
    conditions.push("date_time >= ?");
    values.push(`${filters.from} 00:00:00`);
  }

  if (filters.to) {
    conditions.push("date_time <= ?");
    values.push(`${filters.to} 23:59:59.999`);
  }

  if (filters.minPrice !== undefined) {
    conditions.push("ticket_price >= ?");
    values.push(filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    conditions.push("ticket_price <= ?");
    values.push(filters.maxPrice);
  }

  const [rows] = await pool.execute(
    `SELECT id, event_code, name, venue, category,
            date_time, ticket_price, seats_available
     FROM events
     WHERE ${conditions.join(" AND ")}
     ORDER BY date_time ASC, id ASC`,
    values,
  );

  return rows as unknown[];
}