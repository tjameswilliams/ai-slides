import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";

export type TransitionType = "none" | "fade" | "slide-left";

interface PresentationState {
  socket: Socket | null;
  isConnected: boolean;
  sessionCode: string | null;
  presentationId: string | null;
  slideIds: string[];
  currentSlideIndex: number;
  transition: TransitionType;
  direction: "forward" | "backward";
}

export function usePresentationSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [state, setState] = useState<PresentationState>({
    socket: null,
    isConnected: false,
    sessionCode: null,
    presentationId: null,
    slideIds: [],
    currentSlideIndex: 0,
    transition: "fade",
    direction: "forward",
  });

  // Connect to socket.io /present namespace
  useEffect(() => {
    const socket = io("/present", {
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setState((s) => ({ ...s, socket, isConnected: true }));
    });

    socket.on("disconnect", () => {
      setState((s) => ({ ...s, isConnected: false }));
    });

    socket.on("session:created", (data: {
      sessionCode: string;
      presentationId: string;
      slideIds: string[];
      currentSlideIndex: number;
    }) => {
      setState((s) => ({
        ...s,
        sessionCode: data.sessionCode,
        presentationId: data.presentationId,
        slideIds: data.slideIds,
        currentSlideIndex: data.currentSlideIndex,
      }));
    });

    socket.on("session:joined", (data: {
      sessionCode: string;
      presentationId: string;
      slideIds: string[];
      currentSlideIndex: number;
      transition: TransitionType;
    }) => {
      setState((s) => ({
        ...s,
        sessionCode: data.sessionCode,
        presentationId: data.presentationId,
        slideIds: data.slideIds,
        currentSlideIndex: data.currentSlideIndex,
        transition: data.transition,
      }));
    });

    socket.on("slide:changed", (data: { currentSlideIndex: number; direction: "forward" | "backward" }) => {
      setState((s) => ({
        ...s,
        currentSlideIndex: data.currentSlideIndex,
        direction: data.direction,
      }));
    });

    socket.on("transition:changed", (data: { transition: TransitionType }) => {
      setState((s) => ({ ...s, transition: data.transition }));
    });

    socket.on("session:ended", () => {
      setState((s) => ({
        ...s,
        sessionCode: null,
        presentationId: null,
        slideIds: [],
        currentSlideIndex: 0,
      }));
    });

    socket.on("error", (data: { message: string }) => {
      console.error("[present] Socket error:", data.message);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const createSession = useCallback((presentationId: string) => {
    socketRef.current?.emit("session:create", { presentationId });
  }, []);

  const joinSession = useCallback((sessionCode: string, role: "viewer" | "controller") => {
    socketRef.current?.emit("session:join", { sessionCode, role });
  }, []);

  const next = useCallback(() => {
    if (state.sessionCode) {
      socketRef.current?.emit("slide:next", { sessionCode: state.sessionCode });
    }
  }, [state.sessionCode]);

  const prev = useCallback(() => {
    if (state.sessionCode) {
      socketRef.current?.emit("slide:prev", { sessionCode: state.sessionCode });
    }
  }, [state.sessionCode]);

  const goto = useCallback((index: number) => {
    if (state.sessionCode) {
      socketRef.current?.emit("slide:goto", { sessionCode: state.sessionCode, index });
    }
  }, [state.sessionCode]);

  const setTransition = useCallback((transition: TransitionType) => {
    if (state.sessionCode) {
      socketRef.current?.emit("transition:set", { sessionCode: state.sessionCode, transition });
    }
  }, [state.sessionCode]);

  const endSession = useCallback(() => {
    if (state.sessionCode) {
      socketRef.current?.emit("session:end", { sessionCode: state.sessionCode });
    }
  }, [state.sessionCode]);

  return {
    ...state,
    createSession,
    joinSession,
    next,
    prev,
    goto,
    setTransition,
    endSession,
  };
}
