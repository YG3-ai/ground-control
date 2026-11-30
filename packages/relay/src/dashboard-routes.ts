import type { Express, Request, Response } from "express";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { RelayConfig } from "./config.js";
import type { BoardAuthFn } from "./board-auth.js";
import { DashboardStore } from "./dashboard-store.js";

const page = join(dirname(fileURLToPath(import.meta.url)), "dashboards.html");

export function registerDashboardRoutes(app: Express, cfg: RelayConfig, readAuth: BoardAuthFn, writeAuth: BoardAuthFn): void {
  const store = new DashboardStore(cfg.dataDir);
  const owner = (req: Request, res: Response): boolean => {
    const audience = readAuth(req, res, cfg);
    if (!audience) return false;
    if (audience === "public") { res.status(403).json({ error: "owner_only" }); return false; }
    return true;
  };
  app.get("/dashboards", (req, res) => {
    if (!owner(req, res)) return;
    res.setHeader("Cache-Control", "no-store");
    res.type("html").send(readFileSync(page, "utf8"));
  });
  app.get("/api/board/projects", (req, res) => {
    if (!owner(req, res)) return;
    res.setHeader("Cache-Control", "no-store");
    res.json({ projects: store.list() });
  });
  app.put("/api/board/projects/:id", (req, res) => {
    // A custom header and matching Origin prevent cross-site forms and cookie-only writes.
    let sameOrigin = false;
    try { sameOrigin = !!req.header("origin") && new URL(req.header("origin")!).origin === new URL(cfg.publicBaseUrl).origin; } catch { /* malformed origin */ }
    if (req.header("x-ground-dashboard-edit") !== "1" || !sameOrigin) {
      res.status(403).json({ error: "invalid_origin" }); return;
    }
    if (!writeAuth(req, res, cfg)) return;
    if (req.params.id !== req.body?.id) { res.status(400).json({ error: "id_mismatch" }); return; }
    try {
      res.json({ project: store.save(req.body) });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("invalid_")) res.status(400).json({ error: error.message });
      else res.status(500).json({ error: "project_save_failed" });
    }
  });
}
