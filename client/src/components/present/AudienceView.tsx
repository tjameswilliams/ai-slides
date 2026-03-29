import { useEffect, useState, useCallback, useRef } from "react";
import { usePresentationSocket } from "../../hooks/usePresentationSocket";
import { api } from "../../api/client";
import type { Slide, SlideElement } from "../../types";
import PresentSlide from "./PresentSlide";

export default function AudienceView() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");

  const {
    joinSession,
    sessionCode,
    presentationId,
    slideIds,
    currentSlideIndex,
    isConnected,
    direction,
    transition,
    next,
    prev,
  } = usePresentationSocket();

  const [slides, setSlides] = useState<Slide[]>([]);
  const [elementsBySlide, setElementsBySlide] = useState<Record<string, SlideElement[]>>({});
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const cursorTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [showCursor, setShowCursor] = useState(true);

  // Join session once connected
  useEffect(() => {
    if (isConnected && code && !sessionCode) {
      joinSession(code, "viewer");
    }
  }, [isConnected, code, sessionCode, joinSession]);

  // Fetch slide data once we have the presentation ID
  useEffect(() => {
    if (!presentationId) return;
    (async () => {
      const [slideData, allElements] = await Promise.all([
        api.getSlides(presentationId),
        api.getAllElements(presentationId),
      ]);
      slideData.sort((a, b) => a.order - b.order);
      setSlides(slideData);
      setElementsBySlide(allElements);
    })();
  }, [presentationId]);

  // Handle slide transitions
  useEffect(() => {
    if (transition === "none" || slides.length === 0) return;
    setPrevIndex((prev) => {
      if (prev !== null && prev !== currentSlideIndex) {
        setTransitioning(true);
        setTimeout(() => {
          setTransitioning(false);
          setPrevIndex(null);
        }, 400);
      }
      return currentSlideIndex;
    });
  }, [currentSlideIndex, transition, slides.length]);

  // Track previous index for transitions
  const lastIndex = useRef(currentSlideIndex);
  useEffect(() => {
    if (lastIndex.current !== currentSlideIndex) {
      setPrevIndex(lastIndex.current);
      lastIndex.current = currentSlideIndex;
      if (transition !== "none") {
        setTransitioning(true);
        setTimeout(() => {
          setTransitioning(false);
        }, 400);
      }
    }
  }, [currentSlideIndex, transition]);

  // Keyboard controls (fallback)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowRight":
        case " ":
        case "PageDown":
          e.preventDefault();
          next();
          break;
        case "ArrowLeft":
        case "PageUp":
          e.preventDefault();
          prev();
          break;
        case "Escape":
          if (document.fullscreenElement) {
            document.exitFullscreen();
          }
          break;
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [next, prev]);

  // Auto-hide cursor
  useEffect(() => {
    const handleMouse = () => {
      setShowCursor(true);
      clearTimeout(cursorTimeout.current);
      cursorTimeout.current = setTimeout(() => setShowCursor(false), 3000);
    };
    window.addEventListener("mousemove", handleMouse);
    cursorTimeout.current = setTimeout(() => setShowCursor(false), 3000);
    return () => {
      window.removeEventListener("mousemove", handleMouse);
      clearTimeout(cursorTimeout.current);
    };
  }, []);

  // Request fullscreen on mount
  useEffect(() => {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  const currentSlide = slides[currentSlideIndex];
  const currentElements = currentSlide ? (elementsBySlide[currentSlide.id] || []) : [];

  if (!code) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center text-white text-xl">
        No session code provided
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center text-white text-xl">
        Connecting...
      </div>
    );
  }

  if (!currentSlide) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center text-white text-xl">
        Loading slides...
      </div>
    );
  }

  const getTransitionStyle = (type: "current" | "prev"): React.CSSProperties => {
    if (transition === "none" || !transitioning) {
      return type === "prev" ? { opacity: 0 } : { opacity: 1 };
    }

    if (transition === "fade") {
      return type === "current"
        ? { opacity: 1, transition: "opacity 400ms ease-in-out" }
        : { opacity: 0, transition: "opacity 400ms ease-in-out" };
    }

    if (transition === "slide-left") {
      const offset = direction === "forward" ? "100%" : "-100%";
      const exitOffset = direction === "forward" ? "-100%" : "100%";
      return type === "current"
        ? { transform: "translateX(0)", transition: "transform 400ms ease-in-out" }
        : { transform: `translateX(${exitOffset})`, transition: "transform 400ms ease-in-out" };
    }

    return {};
  };

  const prevSlide = prevIndex !== null ? slides[prevIndex] : null;
  const prevElements = prevSlide ? (elementsBySlide[prevSlide.id] || []) : [];

  return (
    <div
      className="fixed inset-0 bg-black"
      style={{ cursor: showCursor ? "default" : "none" }}
    >
      {/* Previous slide (for transitions) */}
      {transitioning && prevSlide && (
        <div className="absolute inset-0" style={getTransitionStyle("prev")}>
          <PresentSlide slide={prevSlide} elements={prevElements} />
        </div>
      )}

      {/* Current slide */}
      <div className="absolute inset-0" style={getTransitionStyle("current")}>
        <PresentSlide slide={currentSlide} elements={currentElements} />
      </div>
    </div>
  );
}
