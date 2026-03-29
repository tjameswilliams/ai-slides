import { app, BrowserWindow, Menu, dialog, nativeImage, screen, ipcMain } from "electron";
import path from "path";
import net from "net";
import os from "os";

// Set app name before any getPath calls to ensure unique userData directory
app.setName("AI Slides");

// __dirname = electron/dist/, project root is 2 levels up
const projectRoot = path.join(__dirname, "..", "..");
const iconPath = path.join(projectRoot, "build", "icon.png");

let mainWindow: BrowserWindow | null = null;
let presentWindow: BrowserWindow | null = null;
let server: any = null;
let serverPort: number = 0;

async function getAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, () => {
      const addr = srv.address();
      if (addr && typeof addr === "object") {
        const port = addr.port;
        srv.close(() => resolve(port));
      } else {
        reject(new Error("Could not determine port"));
      }
    });
    srv.on("error", reject);
  });
}

async function startServer(port: number) {
  const dataDir = app.getPath("userData");

  // Set env for runtime adapter to pick up
  process.env.AI_SLIDES_DATA_DIR = dataDir;

  // __dirname = electron/dist/, project root is 2 levels up
  const projectRoot = path.join(__dirname, "..", "..");

  const { app: honoApp } = await import("../server/index");

  // Serve the built client as static files
  const { serveStatic } = await import("@hono/node-server/serve-static");
  const clientDistPath = path.join(projectRoot, "client", "dist");

  honoApp.use("/*", serveStatic({ root: clientDistPath }));

  // SPA fallback
  honoApp.get("/*", async (c: any) => {
    const fs = await import("fs");
    const indexPath = path.join(clientDistPath, "index.html");
    if (fs.existsSync(indexPath)) {
      const html = fs.readFileSync(indexPath, "utf-8");
      return c.html(html);
    }
    return c.text("Client not built. Run: npm run build:client", 404);
  });

  const { serve } = await import("@hono/node-server");
  server = serve({ fetch: honoApp.fetch, port, hostname: "0.0.0.0" });

  // Attach socket.io for presentation mode
  const { initPresentationSocket } = await import("../server/lib/presentationSocket");
  initPresentationSocket(server);

  console.log(`[electron] Server listening on http://0.0.0.0:${port}`);
  return port;
}

function createWindow(port: number) {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: "AI Slides",
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(`http://localhost:${port}`);
  mainWindow.on("closed", () => { mainWindow = null; });
}

function createMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: "AI Slides",
      submenu: [
        { role: "about" },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Window",
      submenu: [
        { role: "minimize" },
        { role: "zoom" },
        { role: "close" },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// --- Presentation mode IPC handlers ---

function getLanIp(): string | null {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return null;
}

ipcMain.handle("present:get-displays", () => {
  return screen.getAllDisplays().map((d) => ({
    id: d.id,
    label: d.label,
    bounds: d.bounds,
    isPrimary: d.bounds.x === 0 && d.bounds.y === 0,
  }));
});

ipcMain.handle("present:start", (_event, { sessionCode, displayId }: { sessionCode: string; displayId: number }) => {
  const displays = screen.getAllDisplays();
  const target = displays.find((d) => d.id === displayId) || displays[displays.length - 1];

  presentWindow = new BrowserWindow({
    x: target.bounds.x,
    y: target.bounds.y,
    fullscreen: true,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  presentWindow.loadURL(`http://localhost:${serverPort}/present/viewer?code=${sessionCode}`);
  presentWindow.on("closed", () => { presentWindow = null; });
});

ipcMain.handle("present:stop", () => {
  if (presentWindow) {
    presentWindow.close();
    presentWindow = null;
  }
});

ipcMain.handle("get-lan-url", () => {
  const lanIp = getLanIp();
  return lanIp ? `http://${lanIp}:${serverPort}` : null;
});

app.whenReady().then(async () => {
  try {
    // Set dock icon on macOS (needed for dev mode where the packaged icon isn't used)
    if (process.platform === "darwin" && app.dock) {
      try {
        const icon = nativeImage.createFromPath(iconPath);
        if (!icon.isEmpty()) app.dock.setIcon(icon);
      } catch { /* ignore if icon file missing */ }
    }

    const port = await getAvailablePort();
    serverPort = port;
    await startServer(port);
    createMenu();
    createWindow(port);
  } catch (err) {
    console.error("[electron] Failed to start:", err);
    dialog.showErrorBox(
      "AI Slides - Startup Error",
      `Failed to start the application:\n\n${err instanceof Error ? err.message : String(err)}`
    );
    app.quit();
  }
});

app.on("window-all-closed", async () => {
  if (server) { server.close(); server = null; }
  try { const { sqlite } = await import("../server/db/client"); sqlite.close(); } catch {}
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", async () => {
  if (mainWindow === null) {
    try {
      const port = await getAvailablePort();
      await startServer(port);
      createWindow(port);
    } catch (err) {
      console.error("[electron] Failed to reactivate:", err);
    }
  }
});
