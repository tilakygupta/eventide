import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { LoginUser } from "./user-store.ts";

type UserStore = {
  createUser(
    name: string,
    email: string,
    passwordHash: string,
  ): Promise<number | null>;

  findUserByEmail?(email: string): Promise<LoginUser | null>;
};



export function createApp(userStore?: UserStore, jwtSecret?: string) {
  const app = express();
  app.use(express.json());

    const findUserByEmail = userStore?.findUserByEmail;

  if (findUserByEmail && jwtSecret) {
    app.post("/api/auth/login", async (request, response) => {
      const { email, password } = request.body ?? {};

      if (
        typeof email !== "string" ||
        !email.trim() ||
        email.trim().length > 190 ||
        typeof password !== "string" ||
        !password ||
        Buffer.byteLength(password, "utf8") > 72
      ) {
        return response.status(400).json({
          message: "Enter a valid email and password.",
        });
      }

      try {
        const user = await findUserByEmail(email.trim().toLowerCase());

        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
          return response.status(401).json({
            message: "Invalid email or password.",
          });
        }

        const token = jwt.sign({}, jwtSecret, {
          algorithm: "HS256",
          subject: String(user.id),
          expiresIn: "2h",
        });

        return response.status(200).json({
          token,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          },
        });
      } catch {
        return response.status(500).json({
          message: "Could not log in.",
        });
      }
    });
  }

  return app;
}