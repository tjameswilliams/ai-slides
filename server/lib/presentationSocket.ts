import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "http";
import { db, schema } from "../db/client";
import { eq, asc } from "drizzle-orm";

// --- Session model (in-memory) ---

export type TransitionType = "none" | "fade" | "slide-left";

export interface PresentationSession {
  sessionCode: string;
  presentationId: string;
  currentSlideIndex: number;
  slideIds: string[];
  transition: TransitionType;
  createdAt: number;
}

const sessions = new Map<string, PresentationSession>();

function generateSessionCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I/O/0/1 to avoid confusion
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  // Ensure uniqueness
  if (sessions.has(code)) return generateSessionCode();
  return code;
}

// Clean up sessions older than 4 hours
setInterval(() => {
  const now = Date.now();
  for (const [code, session] of sessions) {
    if (now - session.createdAt > 4 * 60 * 60 * 1000) {
      sessions.delete(code);
    }
  }
}, 60 * 1000);

// --- Socket.io initialization ---

export function initPresentationSocket(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: "*" },
  });

  const ns = io.of("/present");

  ns.on("connection", (socket) => {
    console.log("[present] Client connected:", socket.id);

    socket.on("session:create", async ({ presentationId }: { presentationId: string }) => {
      try {
        // Fetch ordered slide IDs from DB
        const slides = await db
          .select({ id: schema.slides.id })
          .from(schema.slides)
          .where(eq(schema.slides.presentationId, presentationId))
          .orderBy(asc(schema.slides.order));

        if (slides.length === 0) {
          socket.emit("error", { message: "No slides found for this presentation" });
          return;
        }

        const sessionCode = generateSessionCode();
        const session: PresentationSession = {
          sessionCode,
          presentationId,
          currentSlideIndex: 0,
          slideIds: slides.map((s) => s.id),
          transition: "fade",
          createdAt: Date.now(),
        };

        sessions.set(sessionCode, session);
        socket.join(`present:${sessionCode}`);

        socket.emit("session:created", {
          sessionCode,
          presentationId,
          slideIds: session.slideIds,
          currentSlideIndex: 0,
        });

        console.log(`[present] Session created: ${sessionCode} (${slides.length} slides)`);
      } catch (err) {
        console.error("[present] Error creating session:", err);
        socket.emit("error", { message: "Failed to create session" });
      }
    });

    socket.on("session:join", ({ sessionCode, role }: { sessionCode: string; role: "viewer" | "controller" }) => {
      const session = sessions.get(sessionCode);
      if (!session) {
        socket.emit("error", { message: "Session not found" });
        return;
      }

      socket.join(`present:${sessionCode}`);
      socket.emit("session:joined", {
        sessionCode,
        presentationId: session.presentationId,
        slideIds: session.slideIds,
        currentSlideIndex: session.currentSlideIndex,
        transition: session.transition,
      });

      console.log(`[present] Client joined ${sessionCode} as ${role}`);
    });

    socket.on("slide:next", ({ sessionCode }: { sessionCode: string }) => {
      const session = sessions.get(sessionCode);
      if (!session) return;
      if (session.currentSlideIndex < session.slideIds.length - 1) {
        session.currentSlideIndex++;
        ns.to(`present:${sessionCode}`).emit("slide:changed", {
          currentSlideIndex: session.currentSlideIndex,
          direction: "forward",
        });
      }
    });

    socket.on("slide:prev", ({ sessionCode }: { sessionCode: string }) => {
      const session = sessions.get(sessionCode);
      if (!session) return;
      if (session.currentSlideIndex > 0) {
        session.currentSlideIndex--;
        ns.to(`present:${sessionCode}`).emit("slide:changed", {
          currentSlideIndex: session.currentSlideIndex,
          direction: "backward",
        });
      }
    });

    socket.on("slide:goto", ({ sessionCode, index }: { sessionCode: string; index: number }) => {
      const session = sessions.get(sessionCode);
      if (!session) return;
      if (index >= 0 && index < session.slideIds.length) {
        const direction = index > session.currentSlideIndex ? "forward" : "backward";
        session.currentSlideIndex = index;
        ns.to(`present:${sessionCode}`).emit("slide:changed", {
          currentSlideIndex: session.currentSlideIndex,
          direction,
        });
      }
    });

    socket.on("transition:set", ({ sessionCode, transition }: { sessionCode: string; transition: TransitionType }) => {
      const session = sessions.get(sessionCode);
      if (!session) return;
      session.transition = transition;
      ns.to(`present:${sessionCode}`).emit("transition:changed", { transition });
    });

    socket.on("session:end", ({ sessionCode }: { sessionCode: string }) => {
      const session = sessions.get(sessionCode);
      if (!session) return;
      ns.to(`present:${sessionCode}`).emit("session:ended", {});
      // Remove all sockets from the room
      ns.in(`present:${sessionCode}`).socketsLeave(`present:${sessionCode}`);
      sessions.delete(sessionCode);
      console.log(`[present] Session ended: ${sessionCode}`);
    });

    socket.on("disconnect", () => {
      console.log("[present] Client disconnected:", socket.id);
    });
  });

  return io;
}

// --- Network info utility ---

export function getLanIp(): string | null {
  const os = require("os");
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
