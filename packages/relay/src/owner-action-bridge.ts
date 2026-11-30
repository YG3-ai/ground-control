import type { Express, Request, Response } from "express";

/**
 * There is deliberately no browser-to-worker lifecycle bridge.
 *
 * The board credential is a view/write credential for the board only. It does
 * not establish the chat-explicit consent or the post-review release ceremony
 * required by mission lifecycle operations. Keep this reservation ahead of
 * every board route so a future broad router cannot accidentally turn a board
 * cookie, query key, or CSRFable form into lifecycle authority.
 */
export const OWNER_ACTION_BRIDGE_UNAVAILABLE = "owner_action_bridge_unavailable";

export function rejectOwnerActionBridge(_req: Request, res: Response): void {
  // Do not vary the response by mission, owner, intent, or request body. That
  // would become a tenant-probing or replay oracle. We also do not emit an
  // action audit record: no action was authenticated, authorized, or sent to
  // the worker. The authoritative lifecycle audit remains the worker event
  // stream reached through bearer-authenticated /mcp.
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  res.status(404).json({ error: OWNER_ACTION_BRIDGE_UNAVAILABLE });
}

export function registerOwnerActionBridgeRejectionRoutes(app: Express): void {
  app.use("/api/owner-actions", rejectOwnerActionBridge);
}
