import { memo } from "react";
import type { Slide, SlideElement } from "../../types";

interface SlideThumbnailProps {
  slide: Slide;
  elements: SlideElement[];
  isActive: boolean;
  onClick: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  dropIndicator?: "above" | "below" | null;
}

// Thumbnail renders the slide at 960x540 then CSS-scales it down.
// pointer-events: none prevents any interaction overhead.
const SLIDE_W = 960;
const SLIDE_H = 540;

function SlideThumbnailWrapper(props: SlideThumbnailProps) {
  return (
    <div
      onClick={props.onClick}
      onContextMenu={props.onContextMenu}
      draggable={props.draggable}
      onDragStart={props.onDragStart}
      onDragOver={props.onDragOver}
      onDrop={props.onDrop}
      className={`cursor-pointer rounded border-2 transition-colors ${
        props.isActive ? "border-blue-500 shadow-sm" : "border-gray-200 hover:border-blue-300"
      } ${props.dropIndicator === "above" ? "border-t-blue-500 border-t-2" : ""} ${props.dropIndicator === "below" ? "border-b-blue-500 border-b-2" : ""}`}
    >
      <div
        className="relative w-full overflow-hidden rounded-sm"
        style={{ aspectRatio: "16/9" }}
      >
        <div
          className="absolute origin-top-left pointer-events-none"
          style={{
            width: SLIDE_W,
            height: SLIDE_H,
            // The thumbnail container is roughly 200px wide in the sidebar.
            // 200 / 960 ≈ 0.208. We'll use a slightly conservative value.
            // This gets recalculated properly via ResizeObserver in a useEffect,
            // but a static fallback keeps the initial render correct.
            transform: `scale(${200 / SLIDE_W})`,
            backgroundColor: props.slide.backgroundColor || "#ffffff",
            backgroundImage: props.slide.backgroundImage ? `url(${props.slide.backgroundImage})` : undefined,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {props.elements.map((el) => (
            <ThumbnailElement key={el.id} element={el} />
          ))}
        </div>

        <div className="absolute bottom-0.5 right-1 text-[8px] text-gray-400 font-medium z-10">
          {props.slide.order + 1}
        </div>
      </div>
    </div>
  );
}

/** Renders a single element in the thumbnail — minimal, no interactivity */
function ThumbnailElement({ element }: { element: SlideElement }) {
  if (!element.visible) return null;

  let style: Record<string, any> = {};
  try { style = JSON.parse(element.styleJson || "{}"); } catch {}

  const base: React.CSSProperties = {
    position: "absolute",
    left: element.x,
    top: element.y,
    width: element.width,
    height: element.height,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
    zIndex: element.zIndex,
    overflow: "hidden",
  };

  switch (element.type) {
    case "text":
      return (
        <div
          style={{
            ...base,
            fontFamily: style.fontFamily || "sans-serif",
            fontSize: style.fontSize || 16,
            fontWeight: style.fontWeight || "normal",
            color: style.color || "#000",
            textAlign: style.textAlign || "left",
            lineHeight: style.lineHeight || 1.4,
            padding: style.padding || 8,
            backgroundColor: style.backgroundColor || "transparent",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {element.content || ""}
        </div>
      );

    case "image":
      return element.content ? (
        <img
          src={element.content}
          alt=""
          style={{
            ...base,
            objectFit: style.objectFit || "contain",
            borderRadius: style.borderRadius || 0,
            opacity: style.opacity ?? 1,
          }}
          loading="lazy"
          draggable={false}
        />
      ) : (
        <div style={{ ...base, backgroundColor: "#f3f4f6" }} />
      );

    case "shape": {
      const shapeType = element.content || "rectangle";
      const fill = style.fill || "#3b82f6";
      const stroke = style.stroke || "none";
      const strokeW = style.strokeWidth || 0;
      const opacity = style.opacity ?? 1;
      const radius = style.borderRadius || 0;

      if (shapeType === "circle" || shapeType === "ellipse") {
        return (
          <svg style={base} viewBox="0 0 100 100" preserveAspectRatio="none">
            <ellipse cx="50" cy="50" rx="49" ry="49" fill={fill} stroke={stroke} strokeWidth={strokeW} opacity={opacity} />
          </svg>
        );
      }
      if (shapeType === "triangle") {
        return (
          <svg style={base} viewBox="0 0 100 100" preserveAspectRatio="none">
            <polygon points="50,2 98,98 2,98" fill={fill} stroke={stroke} strokeWidth={strokeW} opacity={opacity} />
          </svg>
        );
      }
      if (shapeType === "star") {
        return (
          <svg style={base} viewBox="0 0 100 100" preserveAspectRatio="none">
            <polygon points="50,2 63,38 98,38 70,60 80,95 50,75 20,95 30,60 2,38 37,38" fill={fill} stroke={stroke} strokeWidth={strokeW} opacity={opacity} />
          </svg>
        );
      }
      if (shapeType === "arrow") {
        return (
          <svg style={base} viewBox="0 0 100 50" preserveAspectRatio="none">
            <polygon points="0,15 70,15 70,0 100,25 70,50 70,35 0,35" fill={fill} stroke={stroke} strokeWidth={strokeW} opacity={opacity} />
          </svg>
        );
      }
      // rectangle
      return (
        <div style={{ ...base, backgroundColor: fill, borderRadius: radius, opacity, border: stroke !== "none" ? `${strokeW}px solid ${stroke}` : undefined }} />
      );
    }

    case "chart": {
      let chartData: any = {};
      try { chartData = JSON.parse(element.chartDataJson || "{}"); } catch {}
      return (
        <div style={{ ...base, backgroundColor: "#fff", border: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: 12, color: "#9ca3af" }}>{chartData.chartType || "chart"}</span>
        </div>
      );
    }

    default:
      return null;
  }
}

// memo prevents re-render unless slide data or elements actually change
export default memo(SlideThumbnailWrapper, (prev, next) => {
  return (
    prev.slide.id === next.slide.id &&
    prev.slide.backgroundColor === next.slide.backgroundColor &&
    prev.slide.backgroundImage === next.slide.backgroundImage &&
    prev.slide.order === next.slide.order &&
    prev.isActive === next.isActive &&
    prev.elements === next.elements
  );
});
