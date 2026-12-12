import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { EventDetails } from "./event-validation.ts";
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

export async function updateEvent(
  id: number,
  event: EventDetails,
): Promise<"updated" | "missing" | "duplicate"> {
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE events
       SET event_code = ?, name = ?, venue = ?, category = ?,
           date_time = ?, ticket_price = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [
        event.event_code,
        event.name,
        event.venue,
        event.category,
        event.date_time,
        event.ticket_price,
        id,
      ],
    );

    if (result.affectedRows > 0) return "updated";

    // An unchanged update can report zero affected rows.
    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM events WHERE id = ? AND deleted_at IS NULL",
      [id],
    );

    return rows.length > 0 ? "updated" : "missing";
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      return "duplicate";
    }

    throw error;
  }
}

export async function deleteEvent(id: number): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE events
     SET deleted_at = UTC_TIMESTAMP()
     WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );

  return result.affectedRows > 0;
}

export async function addSeats(
  id: number,
  seats: number,
): Promise<"updated" | "missing" | "limit"> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE events
     SET seats_available = seats_available + ?
     WHERE id = ? AND deleted_at IS NULL
       AND seats_available + ? <= 4294967295`,
    [seats, id, seats],
  );

  if (result.affectedRows > 0) return "updated";

  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT id FROM events WHERE id = ? AND deleted_at IS NULL",
    [id],
  );

  return rows.length > 0 ? "limit" : "missing";
}