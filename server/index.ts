import { Hono } from "hono";
import { cors } from "hono/cors";
import projects from "./routes/projects";
import presentations from "./routes/presentations";
import slideRoutes from "./routes/slides";
import elementRoutes from "./routes/elements";
import messages from "./routes/messages";
import chat from "./routes/chat";
import uploads from "./routes/uploads";
import mcpServerRoutes from "./routes/mcpServers";
import undo from "./routes/undo";
import exportRoutes from "./routes/export";
import settingsRoutes from "./routes/settings";
import { mcpClientManager } from "./lib/mcp/clientManager";
import { initPresentationSocket, getLanIp } from "./lib/presentationSocket";

const app = new Hono();

app.use("/api/*", cors({ origin: "*" }));

app.get("/api/health", (c) => c.json({ ok: true }));

app.route("/api/projects", projects);
app.route("/api", presentations);
app.route("/api", slideRoutes);
app.route("/api", elementRoutes);
app.route("/api", messages);
app.route("/api", chat);
app.route("/api", uploads);
app.route("/api", mcpServerRoutes);
app.route("/api", undo);
app.route("/api", exportRoutes);
app.route("/api", settingsRoutes);

// Presentation network info endpoint
app.get("/api/present/network-info", (c) => {
  const lanIp = getLanIp();
  return c.json({ lanIp, port });
});

// Init external MCP connections on startup
mcpClientManager.initAll().catch((err) =>
  console.error("[mcp-client] Init failed:", err)
);

const port = 3085;

const isBun = typeof globalThis.Bun !== "undefined";
const isElectron = typeof process !== "undefined" && process.versions && !!process.versions.electron;

if (!isBun && !isElectron) {
  const { serve } = await import("@hono/node-server");
  const server = serve({ fetch: app.fetch, port, hostname: "0.0.0.0" });
  initPresentationSocket(server as any);
  console.log(`[server] Listening on http://0.0.0.0:${port}`);
  (globalThis as Record<string, unknown>).__honoServer = server;
}

export { app, port };

export default {
  port,
  fetch: app.fetch,
  idleTimeout: 0,
  maxRequestBodySize: 1024 * 1024 * 500,
};
