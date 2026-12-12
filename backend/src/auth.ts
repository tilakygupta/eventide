import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

type AuthUser = {
  id: number;
  role: "user" | "admin";
};

type FindUserById = (id: number) => Promise<AuthUser | null>;

export function createAuth(secret: string, findUserById: FindUserById) {
  const authenticate: RequestHandler = async (req, res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") ?? "");

    if (!match) {
      res.status(401).json({ message: "Please log in." });
      return;
    }

    let userId: number;

    try {
      const payload = jwt.verify(match[1], secret, {
        algorithms: ["HS256"],
      });

      const subject = typeof payload === "object" ? payload.sub : undefined;
      if (!subject || !/^[1-9]\d*$/.test(subject)) {
        res.status(401).json({ message: "Invalid token." });
        return;
      }

      userId = Number(subject);
      if (!Number.isSafeInteger(userId)) {
        res.status(401).json({ message: "Invalid token." });
        return;
      }
    } catch {
      res.status(401).json({ message: "Invalid or expired token." });
      return;
    }

    try {
      const user = await findUserById(userId);

      if (!user) {
        res.status(401).json({ message: "Account not found." });
        return;
      }

      res.locals.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };

  const requireAdmin: RequestHandler = (_req, res, next) => {
    if (!res.locals.user) {
      res.status(401).json({ message: "Please log in." });
      return;
    }

    if (res.locals.user.role !== "admin") {
      res.status(403).json({ message: "Admin access required." });
      return;
    }

    next();
  };

  return { authenticate, requireAdmin };
}