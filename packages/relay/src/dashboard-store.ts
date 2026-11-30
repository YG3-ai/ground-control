import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type Widget = { id: string; kind: "missions" | "queue" | "activity" | "note"; title: string; text?: string };
export type Dashboard = { id: string; name: string; widgets: Widget[] };
export type Project = { id: string; name: string; dashboards: Dashboard[] };
export const standardProject: Project = { id: "getting-started", name: "Getting Started", dashboards: [{ id: "overview", name: "Overview", widgets: [{ id: "missions", kind: "missions", title: "Project missions" }, { id: "queue", kind: "queue", title: "Queue" }, { id: "activity", kind: "activity", title: "Recent activity" }] }] };

const idPattern = /^[a-z][a-z0-9-]{0,47}$/;
const kinds = new Set(["missions", "queue", "activity", "note"]);
const clean = (value: unknown, max: number): string => typeof value === "string" ? value.trim().slice(0, max) : "";

export function validateProject(input: unknown): Project {
  if (!input || typeof input !== "object") throw new Error("invalid_project");
  const raw = input as Record<string, unknown>;
  const id = clean(raw.id, 48), name = clean(raw.name, 100);
  if (!idPattern.test(id) || !name || !Array.isArray(raw.dashboards) || raw.dashboards.length > 12) throw new Error("invalid_project");
  const seen = new Set<string>();
  const dashboards = raw.dashboards.map((item): Dashboard => {
    if (!item || typeof item !== "object") throw new Error("invalid_dashboard");
    const value = item as Record<string, unknown>;
    const dashboardId = clean(value.id, 48), dashboardName = clean(value.name, 100);
    if (!idPattern.test(dashboardId) || seen.has(dashboardId) || !dashboardName || !Array.isArray(value.widgets) || value.widgets.length > 24) throw new Error("invalid_dashboard");
    seen.add(dashboardId);
    const widgetIds = new Set<string>();
    const widgets = value.widgets.map((entry): Widget => {
      if (!entry || typeof entry !== "object") throw new Error("invalid_widget");
      const widget = entry as Record<string, unknown>;
      const widgetId = clean(widget.id, 48), title = clean(widget.title, 100);
      if (!idPattern.test(widgetId) || widgetIds.has(widgetId) || !kinds.has(widget.kind as string) || !title) throw new Error("invalid_widget");
      widgetIds.add(widgetId);
      const kind = widget.kind as Widget["kind"];
      return { id: widgetId, kind, title, ...(kind === "note" ? { text: clean(widget.text, 2000) } : {}) };
    });
    return { id: dashboardId, name: dashboardName, widgets };
  });
  return { id, name, dashboards };
}

export class DashboardStore {
  private readonly directory: string;
  constructor(dataDir: string) { this.directory = join(dataDir, "projects"); }

  list(): Project[] {
    try {
      const projects = readdirSync(this.directory, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && idPattern.test(entry.name))
        .flatMap((entry) => {
          try {
            const raw = JSON.parse(readFileSync(join(this.directory, entry.name, "dashboards.json"), "utf8"));
            const project = validateProject(raw);
            return project.id === entry.name ? [project] : [];
          } catch { return []; }
        }).sort((a, b) => a.name.localeCompare(b.name));
      return projects.some((project) => project.id === standardProject.id)
        ? projects
        : [structuredClone(standardProject), ...projects];
    } catch { return [structuredClone(standardProject)]; }
  }

  save(input: unknown): Project {
    const project = validateProject(input);
    const directory = join(this.directory, project.id);
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const temp = join(directory, `dashboards-${process.pid}.tmp`);
    writeFileSync(temp, JSON.stringify(project, null, 2) + "\n", { mode: 0o600 });
    renameSync(temp, join(directory, "dashboards.json"));
    return project;
  }
}
