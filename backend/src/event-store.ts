import type { ResultSetHeader } from "mysql2";
import { pool } from "./db.ts";
import type { EventInput } from "./event-routes.ts";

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