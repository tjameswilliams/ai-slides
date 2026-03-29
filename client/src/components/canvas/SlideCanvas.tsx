import { useEffect, useCallback, useRef, useState } from "react";
import { useStore } from "../../store";
import SlideElement from "./SlideElement";

const SLIDE_W = 960;
const SLIDE_H = 540;
const PADDING = 32;

export default function SlideCanvas() {
  const activeSlideId = useStore((s) => s.activeSlideId);
  const slides = useStore((s) => s.slides);
  const elements = useStore((s) => s.elements);
  const deselectAll = useStore((s) => s.deselectAll);
  const selectElements = useStore((s) => s.selectElements);
  const zoom = useStore((s) => s.zoom);
  const setZoom = useStore((s) => s.setZoom);
  const showGrid = useStore((s) => s.showGrid);
  const selectedElementIds = useStore((s) => s.selectedElementIds);
  const deleteElement = useStore((s) => s.deleteElement);
  const updateElement = useStore((s) => s.updateElement);
  const copyElements = useStore((s) => s.copyElements);
  const pasteElements = useStore((s) => s.pasteElements);
  const containerRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(0.7);

  // Marquee selection
  const [marquee, setMarquee] = useState<{ startX: number; startY: number; currentX: number; currentY: number } | null>(null);
  const marqueeRef = useRef(marquee);
  marqueeRef.current = marquee;
  const marqueeActiveRef = useRef(false);

  const currentSlide = slides.find((s) => s.id === activeSlideId);

  // Compute the base scale that fits the slide in the container
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const compute = () => {
      const cw = container.clientWidth - PADDING * 2;
      const ch = container.clientHeight - PADDING * 2;
      if (cw <= 0 || ch <= 0) return;
      setFitScale(Math.min(cw / SLIDE_W, ch / SLIDE_H));
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const meta = e.metaKey || e.ctrlKey;

      if (e.key === "Delete" || e.key === "Backspace") {
        selectedElementIds.forEach((id) => deleteElement(id));
        e.preventDefault();
      } else if (e.key === "Escape") {
        deselectAll();
      } else if (meta && e.key === "c") {
        copyElements();
      } else if (meta && e.key === "v") {
        pasteElements();
      } else if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        selectedElementIds.forEach((id) => {
          const el = elements.find((el) => el.id === id);
          if (el) updateElement(id, { x: el.x + dx, y: el.y + dy });
        });
        e.preventDefault();
      }
    },
    [selectedElementIds, elements, deleteElement, deselectAll, copyElements, pasteElements, updateElement]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Ctrl+scroll to zoom
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (e.metaKey || e.ctrlKey) {
        e.preventDefault();
        setZoom(zoom + (e.deltaY > 0 ? -0.1 : 0.1));
      }
    },
    [zoom, setZoom]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  if (!currentSlide) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-200 h-full">
        <p className="text-gray-400 text-sm">No slide selected</p>
      </div>
    );
  }

  const actualScale = fitScale * zoom;
  const scaledW = SLIDE_W * actualScale;
  const scaledH = SLIDE_H * actualScale;

  const bgImage = currentSlide.backgroundImage
    ? `url(${currentSlide.backgroundImage})`
    : undefined;

  // Convert screen coords to slide-space coords using the slide div's bounding rect
  const screenToSlide = (clientX: number, clientY: number, rect: DOMRect) => ({
    x: (clientX - rect.left) * (SLIDE_W / rect.width),
    y: (clientY - rect.top) * (SLIDE_H / rect.height),
  });

  // Start marquee on Alt+mousedown on the slide surface
  const handleSlideMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    marqueeActiveRef.current = true;

    const rect = e.currentTarget.getBoundingClientRect();
    const start = screenToSlide(e.clientX, e.clientY, rect);
    setMarquee({ startX: start.x, startY: start.y, currentX: start.x, currentY: start.y });

    const handleMove = (me: MouseEvent) => {
      const cur = screenToSlide(me.clientX, me.clientY, rect);
      setMarquee((prev) => prev ? { ...prev, currentX: cur.x, currentY: cur.y } : null);
    };

    const handleUp = () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);

      const m = marqueeRef.current;
      if (m) {
        const left = Math.min(m.startX, m.currentX);
        const top = Math.min(m.startY, m.currentY);
        const right = Math.max(m.startX, m.currentX);
        const bottom = Math.max(m.startY, m.currentY);

        // Only select if the marquee is big enough (avoids accidental clicks)
        if (right - left > 5 || bottom - top > 5) {
          const hits = elements.filter(
            (el) => el.x < right && el.x + el.width > left && el.y < bottom && el.y + el.height > top
          );
          selectElements(hits.map((el) => el.id));
        }
      }
      setMarquee(null);

      // Prevent the subsequent click from calling deselectAll
      setTimeout(() => { marqueeActiveRef.current = false; }, 50);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const handleClick = (e: React.MouseEvent) => {
    if (marqueeActiveRef.current) return;
    if (e.target === e.currentTarget) deselectAll();
  };

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto bg-gray-200 h-full"
      onClick={handleClick}
    >
      <div
        style={{
          minWidth: "100%",
          minHeight: "100%",
          width: scaledW + PADDING * 2,
          height: scaledH + PADDING * 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        onClick={handleClick}
      >
        <div
          className="relative shadow-xl flex-shrink-0"
          style={{
            width: SLIDE_W,
            height: SLIDE_H,
            backgroundColor: currentSlide.backgroundColor || "#ffffff",
            backgroundImage: bgImage,
            backgroundSize: "cover",
            backgroundPosition: "center",
            transform: `scale(${actualScale})`,
            transformOrigin: "center center",
          }}
          onClick={handleClick}
          onMouseDown={handleSlideMouseDown}
        >
          {showGrid && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            />
          )}

          {[...elements]
            .sort((a, b) => a.zIndex - b.zIndex)
            .map((el) => (
              <SlideElement key={el.id} element={el} zoom={actualScale} />
            ))}

          {/* Marquee selection rectangle */}
          {marquee && (
            <div
              className="absolute pointer-events-none border-2 border-dashed border-blue-500 bg-blue-500/10"
              style={{
                left: Math.min(marquee.startX, marquee.currentX),
                top: Math.min(marquee.startY, marquee.currentY),
                width: Math.abs(marquee.currentX - marquee.startX),
                height: Math.abs(marquee.currentY - marquee.startY),
                zIndex: 9999,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
