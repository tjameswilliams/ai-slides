import type { SlideElement } from "../../types";

/** Renders a single slide element in read-only mode (no interactivity) */
export default function ReadOnlyElement({ element }: { element: SlideElement }) {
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
