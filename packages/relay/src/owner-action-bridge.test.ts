import { describe, expect, it } from "vitest";
import type { Request, Response } from "express";
import {
  OWNER_ACTION_BRIDGE_UNAVAILABLE,
  rejectOwnerActionBridge,
} from "./owner-action-bridge.js";

function responseProbe(): { response: Response; statusCode: number; headers: Record<string, string>; body: unknown } {
  const probe = { statusCode: 200, headers: {} as Record<string, string>, body: undefined as unknown };
  const response = {
    setHeader(name: string, value: string) { probe.headers[name] = value; },
    status(code: number) { probe.statusCode = code; return this; },
    json(body: unknown) { probe.body = body; return this; },
  } as unknown as Response;
  return { response, get statusCode() { return probe.statusCode; }, get headers() { return probe.headers; }, get body() { return probe.body; } };
}

describe("owner action bridge reservation", () => {
  it.each([
    ["replayed intent", { intent_id: "used-intent", operation: "complete" }],
    ["cross-origin CSRF form", { mission_id: "other-owner-mission", owner_release_authorized: true }],
    ["foreign tenant", { owner_id: "another-owner", mission_id: "foreign" }],
    ["stale packet", { mission_id: "m1", review_packet_version: 1, evidence_git_head: "old" }],
    ["denied release", { mission_id: "m1", owner_release_authorized: false }],
  ])("rejects %s without dispatching a lifecycle action", (_case, body) => {
    const probe = responseProbe();
    rejectOwnerActionBridge({ body } as Request, probe.response);

    expect(probe.statusCode).toBe(404);
    expect(probe.body).toEqual({ error: OWNER_ACTION_BRIDGE_UNAVAILABLE });
    expect(probe.headers["Cache-Control"]).toBe("no-store");
    expect(probe.headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
  });

  it("does not expose an audit or state oracle for rejected browser requests", () => {
    const probe = responseProbe();
    rejectOwnerActionBridge(
      { body: { bearer: "must-not-echo", board_key: "must-not-echo", mission_id: "secret" } } as Request,
      probe.response,
    );

    expect(probe.body).toEqual({ error: OWNER_ACTION_BRIDGE_UNAVAILABLE });
    expect(JSON.stringify(probe.body)).not.toContain("must-not-echo");
    expect(JSON.stringify(probe.body)).not.toContain("secret");
  });
});
