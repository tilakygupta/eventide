import type { ResultSetHeader } from "mysql2";
import { pool } from "./db.ts";

export async function createUser(
  name: string,
  email: string,
  passwordHash: string,
): Promise<number | null> {
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
      [name, email, passwordHash],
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