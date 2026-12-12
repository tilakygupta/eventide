import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { BookResult, CancelResult } from "./booking-routes.ts";
import { pool } from "./db.ts";

async function inTransaction<T>(
  work: (connection: PoolConnection) => Promise<T>,
): Promise<T> {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function bookTickets(
  userId: number,
  eventId: number,
  tickets: number,
): Promise<BookResult> {
  return inTransaction(async (connection) => {
    const [events] = await connection.execute<RowDataPacket[]>(
      `SELECT id
       FROM events
       WHERE id = ? AND deleted_at IS NULL
       FOR UPDATE`,
      [eventId],
    );

    if (!events[0]) return { status: "missing" };

    const [insert] = await connection.execute<ResultSetHeader>(
      `INSERT INTO bookings
         (user_id, event_id, tickets, total_price, booked_at)
       SELECT ?, id, ?, ticket_price * ?, UTC_TIMESTAMP(3)
       FROM events
       WHERE id = ?
         AND date_time > UTC_TIMESTAMP(3)
         AND seats_available >= ?`,
      [userId, tickets, tickets, eventId, tickets],
    );

    if (insert.affectedRows === 0) return { status: "unavailable" };

    await connection.execute(
      "UPDATE events SET seats_available = seats_available - ? WHERE id = ?",
      [tickets, eventId],
    );

    return { status: "booked", id: insert.insertId };
  });
}

export async function listMyBookings(userId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT b.id, b.event_id, e.name AS event_name, e.venue,
            e.date_time, b.tickets, b.total_price, b.status, b.booked_at
     FROM bookings AS b
     JOIN events AS e ON e.id = b.event_id
     WHERE b.user_id = ?
     ORDER BY b.booked_at DESC, b.id DESC`,
    [userId],
  );

  return rows;
}

export async function cancelBooking(
  userId: number,
  bookingId: number,
): Promise<CancelResult> {
  return inTransaction(async (connection) => {
    const [bookings] = await connection.execute<RowDataPacket[]>(
      `SELECT user_id, event_id, tickets, status
       FROM bookings
       WHERE id = ?
       FOR UPDATE`,
      [bookingId],
    );

    const booking = bookings[0];
    if (!booking) return "missing";
    if (booking.user_id !== userId) return "forbidden";
    if (booking.status !== "confirmed") return "unavailable";

    const [restored] = await connection.execute<ResultSetHeader>(
      `UPDATE events
       SET seats_available = seats_available + ?
       WHERE id = ?
         AND date_time > UTC_TIMESTAMP(3)
         AND seats_available + ? <= 4294967295`,
      [booking.tickets, booking.event_id, booking.tickets],
    );

    if (restored.affectedRows === 0) return "unavailable";

    await connection.execute(
      "UPDATE bookings SET status = 'cancelled' WHERE id = ?",
      [bookingId],
    );

    return "cancelled";
  });
}