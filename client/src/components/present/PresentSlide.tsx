import { useRef, useEffect, useState } from "react";
import type { Slide, SlideElement } from "../../types";
import ReadOnlyElement from "./ReadOnlyElement";

const SLIDE_W = 960;
const SLIDE_H = 540;

interface PresentSlideProps {
  slide: Slide;
  elements: SlideElement[];
  className?: string;
}

/**
 * Renders a slide at 960x540 internal coords, CSS-scaled to fill its container
 * while maintaining 16:9 aspect ratio. Read-only, no interactivity.
 */
export default function PresentSlide({ slide, elements, className }: PresentSlideProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateScale = () => {
      const rect = container.getBoundingClientRect();
      const scaleX = rect.width / SLIDE_W;
      const scaleY = rect.height / SLIDE_H;
      setScale(Math.min(scaleX, scaleY));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: SLIDE_W,
          height: SLIDE_H,
          transform: `scale(${scale})`,
          transformOrigin: "center center",
          position: "relative",
          backgroundColor: slide.backgroundColor || "#ffffff",
          backgroundImage: slide.backgroundImage ? `url(${slide.backgroundImage})` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
          flexShrink: 0,
        }}
      >
        {elements.map((el) => (
          <ReadOnlyElement key={el.id} element={el} />
        ))}
      </div>
    </div>
  );
}
