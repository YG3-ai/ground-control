import { describe, expect, it } from "vitest";
import express from "express";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RelayConfig } from "./config.js";
import { registerDashboardRoutes } from "./dashboard-routes.js";

describe("dashboard HTTP boundary", () => {
  it("keeps anonymous reads and cross-origin writes out of local projects", async () => {
    const directory = mkdtempSync(join(tmpdir(), "ground-dashboard-http-"));
    const app = express(); app.use(express.json());
    const config = { dataDir: directory, publicBaseUrl: "https://ground.example" } as RelayConfig;
    registerDashboardRoutes(app, config,
      (req, _res) => req.header("x-test-owner") === "yes" ? "owner" : "public",
      (req, res) => { if (req.header("x-test-owner") === "yes") return "owner"; res.status(401).json({ error: "unauthorized" }); return null; });
    const server = app.listen(0, "127.0.0.1");
    try {
      await new Promise<void>((resolve) => server.once("listening", resolve));
      const address = server.address(); if (!address || typeof address === "string") throw Error("missing_address");
      const url = `http://127.0.0.1:${address.port}/api/board/projects`;
      expect((await fetch(url)).status).toBe(403);
      expect((await fetch(url, { headers: { "x-test-owner": "yes" } })).status).toBe(200);
      const body = JSON.stringify({ id: "private-project", name: "Private", dashboards: [] });
      const bad = await fetch(url + "/private-project", { method: "PUT", headers: { "x-test-owner": "yes", "origin": "https://attacker.example", "x-ground-dashboard-edit": "1", "content-type": "application/json" }, body });
      expect(bad.status).toBe(403);
      const good = await fetch(url + "/private-project", { method: "PUT", headers: { "x-test-owner": "yes", "origin": "https://ground.example", "x-ground-dashboard-edit": "1", "content-type": "application/json" }, body });
      expect(good.status).toBe(200);
      expect((await (await fetch(url, { headers: { "x-test-owner": "yes" } })).json() as { projects: Array<{ id: string }> }).projects.map((project) => project.id)).toContain("private-project");
    } finally { await new Promise<void>((resolve) => server.close(() => resolve())); rmSync(directory, { recursive: true, force: true }); }
  });
});
