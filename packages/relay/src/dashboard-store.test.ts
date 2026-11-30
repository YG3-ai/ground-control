import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DashboardStore, standardProject, validateProject } from "./dashboard-store.js";

describe("local project dashboards", () => {
  it("stores only validated definitions in the ignored data directory", () => {
    const root = mkdtempSync(join(tmpdir(), "ground-dashboard-"));
    try {
      const store = new DashboardStore(root);
      expect(store.list()).toEqual([standardProject]);
      const project = store.save({ id: "my-project", name: "My Project", dashboards: [{ id: "overview", name: "Overview", widgets: [{ id: "work", kind: "missions", title: "Work" }] }] });
      expect(store.list()).toEqual([standardProject, project]);
      expect(readFileSync(join(root, "projects", "my-project", "dashboards.json"), "utf8")).toContain('"my-project"');
    } finally { rmSync(root, { recursive: true, force: true }); }
  });

  it("rejects traversal, duplicate widgets, and unsupported data sources", () => {
    expect(() => validateProject({ id: "../secret", name: "Bad", dashboards: [] })).toThrow("invalid_project");
    expect(() => validateProject({ id: "okay", name: "Okay", dashboards: [{ id: "home", name: "Home", widgets: [{ id: "x", kind: "url", title: "External" }] }] })).toThrow("invalid_widget");
    expect(() => validateProject({ id: "okay", name: "Okay", dashboards: [{ id: "home", name: "Home", widgets: [{ id: "x", kind: "note", title: "A" }, { id: "x", kind: "note", title: "B" }] }] })).toThrow("invalid_widget");
  });
});
