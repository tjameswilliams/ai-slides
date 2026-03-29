import { useEffect, useState, useRef } from "react";
import { usePresentationSocket } from "../../hooks/usePresentationSocket";

export default function MobileRemote() {
  const params = new URLSearchParams(window.location.search);
  const codeFromUrl = params.get("code");

  const [inputCode, setInputCode] = useState(codeFromUrl || "");
  const [joined, setJoined] = useState(false);

  const {
    joinSession,
    sessionCode,
    slideIds,
    currentSlideIndex,
    isConnected,
    next,
    prev,
    endSession,
  } = usePresentationSocket();

  // Touch swipe tracking
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Auto-join if code in URL
  useEffect(() => {
    if (isConnected && codeFromUrl && !sessionCode) {
      joinSession(codeFromUrl, "controller");
      setJoined(true);
    }
  }, [isConnected, codeFromUrl, sessionCode, joinSession]);

  const handleJoin = () => {
    const code = inputCode.trim().toUpperCase();
    if (code.length === 6 && isConnected) {
      joinSession(code, "controller");
      setJoined(true);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;

    // Require >50px horizontal swipe, and more horizontal than vertical
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next();  // swipe left = next
      else prev();         // swipe right = prev
    }
    touchStart.current = null;
  };

  // Join screen
  if (!joined || !sessionCode) {
    return (
      <div className="fixed inset-0 bg-gray-900 text-white flex flex-col items-center justify-center p-6">
        <h1 className="text-2xl font-bold mb-8">Slide Remote</h1>

        {!isConnected ? (
          <p className="text-gray-400">Connecting...</p>
        ) : (
          <div className="w-full max-w-xs flex flex-col gap-4">
            <label className="text-sm text-gray-400 text-center">Enter session code</label>
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase().slice(0, 6))}
              placeholder="A3K9X2"
              className="w-full text-center text-3xl font-mono tracking-[0.3em] bg-gray-800 border border-gray-600 rounded-lg px-4 py-4 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500"
              maxLength={6}
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            />
            <button
              onClick={handleJoin}
              disabled={inputCode.trim().length !== 6}
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-lg font-medium transition-colors"
            >
              Join
            </button>
          </div>
        )}
      </div>
    );
  }

  // Remote control view
  return (
    <div
      className="fixed inset-0 bg-gray-900 text-white flex flex-col select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Slide counter */}
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="text-7xl font-bold font-mono">
            {currentSlideIndex + 1}
          </div>
          <div className="text-2xl text-gray-400 mt-2">
            of {slideIds.length}
          </div>
        </div>
      </div>

      {/* Navigation buttons */}
      <div className="p-4 flex flex-col gap-3">
        <div className="flex gap-3">
          <button
            onClick={prev}
            disabled={currentSlideIndex === 0}
            className="flex-1 py-5 bg-gray-700 hover:bg-gray-600 active:bg-gray-500 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl text-lg font-medium transition-colors"
          >
            Previous
          </button>
          <button
            onClick={next}
            disabled={currentSlideIndex >= slideIds.length - 1}
            className="flex-1 py-5 bg-blue-600 hover:bg-blue-700 active:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl text-lg font-medium transition-colors"
          >
            Next
          </button>
        </div>

        <button
          onClick={endSession}
          className="w-full py-4 bg-red-600/20 hover:bg-red-600/40 active:bg-red-600/60 text-red-400 rounded-xl text-sm font-medium transition-colors"
        >
          End Presentation
        </button>

        <div className="text-center text-xs text-gray-600 pb-2">
          Swipe left/right to navigate
        </div>
      </div>
    </div>
  );
}
