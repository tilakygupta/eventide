import express from "express";

export function createApp() {
    const app = express();

    app.get("/api/health", (_request,response) => {
        return response.status(200).json({
            status: "ok",
            service: "eventide-api",
        });
    });

    return app;
}