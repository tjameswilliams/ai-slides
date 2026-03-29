import { useEffect, useState, useRef } from "react";
import { usePresentationSocket, TransitionType } from "../../hooks/usePresentationSocket";
import { api } from "../../api/client";
import { useStore } from "../../store";
import type { Slide, SlideElement } from "../../types";
import PresentSlide from "./PresentSlide";
import { QRCodeSVG } from "qrcode.react";

export default function PresenterView() {
  // Support both standalone route and in-editor mode
  const params = new URLSearchParams(window.location.search);
  const codeFromUrl = params.get("code");
  const stopPresenting = useStore((s) => s.stopPresenting);
  const presentingSessionCode = useStore((s) => s.presentingSessionCode);

  const {
    joinSession,
    createSession,
    sessionCode,
    presentationId,
    slideIds,
    currentSlideIndex,
    isConnected,
    transition,
    next,
    prev,
    goto,
    setTransition,
    endSession,
  } = usePresentationSocket();

  const [slides, setSlides] = useState<Slide[]>([]);
  const [elementsBySlide, setElementsBySlide] = useState<Record<string, SlideElement[]>>({});
  const [elapsed, setElapsed] = useState(0);
  const [lanUrl, setLanUrl] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);

  // Join session if opened via URL
  useEffect(() => {
    if (isConnected && codeFromUrl && !sessionCode) {
      joinSession(codeFromUrl, "controller");
    }
  }, [isConnected, codeFromUrl, sessionCode, joinSession]);

  // Fetch LAN URL for QR code
  useEffect(() => {
    fetch("/api/present/network-info")
      .then((r) => r.json())
      .then((data) => {
        if (data.lanIp) {
          setLanUrl(`http://${data.lanIp}:${data.port}`);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch slide data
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

  // Elapsed timer
  useEffect(() => {
    if (sessionCode) {
      timerRef.current = setInterval(() => {
        setElapsed((e) => e + 1);
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [sessionCode]);

  // Keyboard controls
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
          handleEnd();
          break;
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [next, prev]);

  const handleEnd = () => {
    endSession();
    // If in-editor mode, exit presenting
    if (stopPresenting) stopPresenting();
    // If Electron, close presentation window
    if ((window as any).electronAPI?.stopPresentation) {
      (window as any).electronAPI.stopPresentation();
    }
  };

  const formatTime = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const currentSlide = slides[currentSlideIndex];
  const nextSlide = slides[currentSlideIndex + 1];
  const currentElements = currentSlide ? (elementsBySlide[currentSlide.id] || []) : [];
  const nextElements = nextSlide ? (elementsBySlide[nextSlide.id] || []) : [];
  const remoteUrl = lanUrl && sessionCode
    ? `${lanUrl}/present/remote?code=${sessionCode}`
    : null;

  if (!sessionCode) {
    return (
      <div className="fixed inset-0 bg-gray-900 flex items-center justify-center text-white text-xl">
        {isConnected ? "Creating session..." : "Connecting..."}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-gray-900 text-white flex flex-col p-4 gap-4">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0">
        <div className="text-lg font-semibold">Presenter View</div>
        <div className="flex items-center gap-4">
          <select
            value={transition}
            onChange={(e) => setTransition(e.target.value as TransitionType)}
            className="bg-gray-700 text-white text-sm rounded px-2 py-1 border border-gray-600"
          >
            <option value="none">No Transition</option>
            <option value="fade">Fade</option>
            <option value="slide-left">Slide</option>
          </select>
          <button
            onClick={handleEnd}
            className="px-4 py-1.5 bg-red-600 hover:bg-red-700 rounded text-sm font-medium transition-colors"
          >
            End Presentation
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 gap-4 min-h-0">
        {/* Current slide */}
        <div className="flex-[2] flex flex-col gap-2 min-w-0">
          <div className="text-xs text-gray-400 uppercase tracking-wide">Current Slide</div>
          <div className="flex-1 bg-black rounded-lg overflow-hidden">
            {currentSlide && (
              <PresentSlide slide={currentSlide} elements={currentElements} />
            )}
          </div>
        </div>

        {/* Right panel: next slide + info */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          {/* Next slide preview */}
          <div className="flex flex-col gap-2">
            <div className="text-xs text-gray-400 uppercase tracking-wide">Next Slide</div>
            <div className="bg-gray-800 rounded-lg overflow-hidden" style={{ aspectRatio: "16/9" }}>
              {nextSlide ? (
                <PresentSlide slide={nextSlide} elements={nextElements} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
                  End of presentation
                </div>
              )}
            </div>
          </div>

          {/* Timer and slide counter */}
          <div className="flex items-center justify-between bg-gray-800 rounded-lg px-4 py-3">
            <div className="text-3xl font-mono font-bold">{formatTime(elapsed)}</div>
            <div className="text-lg text-gray-300">
              {currentSlideIndex + 1} / {slides.length}
            </div>
          </div>

          {/* Navigation buttons */}
          <div className="flex gap-2">
            <button
              onClick={prev}
              disabled={currentSlideIndex === 0}
              className="flex-1 py-3 bg-gray-700 hover:bg-gray-600 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors"
            >
              Previous
            </button>
            <button
              onClick={next}
              disabled={currentSlideIndex >= slides.length - 1}
              className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors"
            >
              Next
            </button>
          </div>

          {/* QR Code for mobile remote */}
          {remoteUrl && (
            <div className="bg-gray-800 rounded-lg p-4 flex flex-col items-center gap-2">
              <div className="text-xs text-gray-400 uppercase tracking-wide">Mobile Remote</div>
              <div className="bg-white p-2 rounded">
                <QRCodeSVG value={remoteUrl} size={120} />
              </div>
              <div className="text-sm font-mono text-gray-300 tracking-widest">{sessionCode}</div>
            </div>
          )}
        </div>
      </div>

      {/* Speaker notes */}
      <div className="shrink-0 bg-gray-800 rounded-lg p-4 max-h-40 overflow-y-auto">
        <div className="text-xs text-gray-400 uppercase tracking-wide mb-2">Speaker Notes</div>
        <div className="text-sm text-gray-200 whitespace-pre-wrap">
          {currentSlide?.notesText || (
            <span className="text-gray-500 italic">No notes for this slide</span>
          )}
        </div>
      </div>
    </div>
  );
}
