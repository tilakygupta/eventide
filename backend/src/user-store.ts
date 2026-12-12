import type { ResultSetHeader, RowDataPacket } from "mysql2";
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

export type LoginUser = {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
  password_hash: string;
};

export async function findUserByEmail(
  email: string,
): Promise<LoginUser | null> {
  const [rows] = await pool.execute<(RowDataPacket & LoginUser)[]>(
    `SELECT id, name, email, role, password_hash
     FROM users
     WHERE email = ?`,
    [email],
  );

  return rows[0] ?? null;
}

type AuthUserRow = RowDataPacket & {
  id: number;
  role: "user" | "admin";
};

export async function findUserById(id: number) {
  const [rows] = await pool.execute<AuthUserRow[]>(
    "SELECT id, role FROM users WHERE id = ?",
    [id],
  );

  const user = rows[0];
  return user ? { id: user.id, role: user.role } : null;
}