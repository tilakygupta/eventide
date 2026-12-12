import express from "express";
import bcrypt from "bcryptjs";

type UserStore = {
  createUser(
    name: string,
    email: string,
    passwordHash: string,
  ): Promise<number | null>;
};

export function createApp(userStore?: UserStore) {
  const app = express();

  app.use(express.json());

  app.get("/api/health", (_request, response) => {
    return response.status(200).json({
      status: "ok",
      service: "eventide-api",
    });
  });

  if (userStore) {
    app.post("/api/auth/register", async (request, response) => {
      const { name, email, password } = request.body ?? {};

      if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string"
      ) {
        return response.status(400).json({
          message: "Name, email, and password are required.",
        });
      }

      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (!cleanName || cleanName.length > 100) {
        return response.status(400).json({
          message: "Enter a name between 1 and 100 characters.",
        });
      }

      if (
        cleanEmail.length > 190 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
      ) {
        return response.status(400).json({
          message: "Enter a valid email address.",
        });
      }

      if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
        return response.status(400).json({
          message: "Use at least 8 characters and at most 72 UTF-8 bytes.",
        });
      }

      try {
        const passwordHash = await bcrypt.hash(password, 10);
        const id = await userStore.createUser(
          cleanName,
          cleanEmail,
          passwordHash,
        );

        if (id === null) {
          return response.status(409).json({
            message: "This email is already registered.",
          });
        }

        return response.status(201).json({
          id,
          name: cleanName,
          email: cleanEmail,
          role: "user",
        });
      } catch {
        return response.status(500).json({
          message: "Could not register the user.",
        });
      }
    });
  }

  return app;
}