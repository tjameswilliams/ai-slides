import { useRef, useState, useCallback } from "react";
import { useStore } from "../../store";
import type { SlideElement as SlideElementType } from "../../types";

interface SlideElementProps {
  element: SlideElementType;
  zoom: number;
}

type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export default function SlideElement({ element, zoom }: SlideElementProps) {
  const selectElement = useStore((s) => s.selectElement);
  const selectedElementIds = useStore((s) => s.selectedElementIds);
  const updateElement = useStore((s) => s.updateElement);
  const isSelected = selectedElementIds.includes(element.id);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, elX: 0, elY: 0 });
  const resizeStartRef = useRef({ x: 0, y: 0, elX: 0, elY: 0, elW: 0, elH: 0, handle: "" as ResizeHandle });

  // ── Drag to move ──
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).dataset.resizeHandle) return;
      e.stopPropagation();
      e.preventDefault();
      selectElement(element.id, e.shiftKey);
      setIsDragging(true);
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        elX: element.x,
        elY: element.y,
      };

      const handleMove = (me: MouseEvent) => {
        const dx = (me.clientX - dragStartRef.current.x) / zoom;
        const dy = (me.clientY - dragStartRef.current.y) / zoom;
        updateElement(element.id, {
          x: Math.round(dragStartRef.current.elX + dx),
          y: Math.round(dragStartRef.current.elY + dy),
        });
      };

      const handleUp = () => {
        setIsDragging(false);
        window.removeEventListener("mousemove", handleMove);
        window.removeEventListener("mouseup", handleUp);
      };

      window.addEventListener("mousemove", handleMove);
      window.addEventListener("mouseup", handleUp);
    },
    [element.id, element.x, element.y, zoom, selectElement, updateElement]
  );

  // ── Resize ──
  const handleResizeStart = useCallback(
    (e: React.MouseEvent, handle: ResizeHandle) => {
      e.stopPropagation();
      e.preventDefault();
      resizeStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        elX: element.x,
        elY: element.y,
        elW: element.width,
        elH: element.height,
        handle,
      };

      const handleMove = (me: MouseEvent) => {
        const { x: sx, y: sy, elX, elY, elW, elH, handle: h } = resizeStartRef.current;
        const dx = (me.clientX - sx) / zoom;
        const dy = (me.clientY - sy) / zoom;

        let newX = elX, newY = elY, newW = elW, newH = elH;

        if (h.includes("e")) newW = Math.max(20, elW + dx);
        if (h.includes("w")) { newW = Math.max(20, elW - dx); newX = elX + (elW - newW); }
        if (h.includes("s")) newH = Math.max(20, elH + dy);
        if (h.includes("n")) { newH = Math.max(20, elH - dy); newY = elY + (elH - newH); }

        updateElement(element.id, {
          x: Math.round(newX),
          y: Math.round(newY),
          width: Math.round(newW),
          height: Math.round(newH),
        });
      };

      const handleUp = () => {
        window.removeEventListener("mousemove", handleMove);
        window.removeEventListener("mouseup", handleUp);
      };

      window.addEventListener("mousemove", handleMove);
      window.addEventListener("mouseup", handleUp);
    },
    [element.id, element.x, element.y, element.width, element.height, zoom, updateElement]
  );

  // ── Render content ──
  const renderContent = () => {
    let style: Record<string, unknown> = {};
    try { style = JSON.parse(element.styleJson || "{}"); } catch {}

    switch (element.type) {
      case "text":
        return (
          <div
            className="w-full h-full overflow-hidden whitespace-pre-wrap"
            style={{
              fontFamily: (style.fontFamily as string) || "sans-serif",
              fontSize: (style.fontSize as number) || 16,
              fontWeight: (style.fontWeight as string) || "normal",
              color: (style.color as string) || "#000",
              textAlign: (style.textAlign as any) || "left",
              lineHeight: (style.lineHeight as number) || 1.4,
              padding: (style.padding as number) || 8,
              backgroundColor: (style.backgroundColor as string) || "transparent",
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
            className="w-full h-full"
            style={{
              objectFit: (style.objectFit as any) || "contain",
              borderRadius: (style.borderRadius as number) || 0,
              opacity: (style.opacity as number) ?? 1,
            }}
            draggable={false}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-100 text-gray-400 text-xs border-2 border-dashed border-gray-300">
            Drop image here
          </div>
        );

      case "shape": {
        const shapeType = element.content || "rectangle";
        const fill = (style.fill as string) || "#3b82f6";
        const stroke = (style.stroke as string) || "none";
        const strokeWidth = (style.strokeWidth as number) || 0;
        const radius = (style.borderRadius as number) || 0;
        const opacity = (style.opacity as number) ?? 1;

        if (shapeType === "circle" || shapeType === "ellipse") {
          return (
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <ellipse cx="50" cy="50" rx="49" ry="49" fill={fill} stroke={stroke} strokeWidth={strokeWidth} opacity={opacity} />
            </svg>
          );
        }
        if (shapeType === "triangle") {
          return (
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points="50,2 98,98 2,98" fill={fill} stroke={stroke} strokeWidth={strokeWidth} opacity={opacity} />
            </svg>
          );
        }
        if (shapeType === "arrow") {
          return (
            <svg className="w-full h-full" viewBox="0 0 100 50" preserveAspectRatio="none">
              <polygon points="0,15 70,15 70,0 100,25 70,50 70,35 0,35" fill={fill} stroke={stroke} strokeWidth={strokeWidth} opacity={opacity} />
            </svg>
          );
        }
        if (shapeType === "star") {
          return (
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points="50,2 63,38 98,38 70,60 80,95 50,75 20,95 30,60 2,38 37,38" fill={fill} stroke={stroke} strokeWidth={strokeWidth} opacity={opacity} />
            </svg>
          );
        }
        if (shapeType === "line") {
          return (
            <svg className="w-full h-full" viewBox="0 0 100 10" preserveAspectRatio="none">
              <line x1="0" y1="5" x2="100" y2="5" stroke={fill} strokeWidth={strokeWidth || 2} opacity={opacity} />
            </svg>
          );
        }
        // rectangle (default)
        return (
          <div
            className="w-full h-full"
            style={{ backgroundColor: fill, borderRadius: radius, border: stroke !== "none" ? `${strokeWidth}px solid ${stroke}` : undefined, opacity }}
          />
        );
      }

      case "chart": {
        let chartData: any = {};
        try { chartData = JSON.parse(element.chartDataJson || "{}"); } catch {}
        const chartType = chartData.chartType || "bar";
        return (
          <div className="w-full h-full flex items-center justify-center bg-white border border-gray-200 text-gray-500 text-sm">
            <div className="text-center">
              <div className="text-2xl mb-1">
                {chartType === "bar" ? "|||" : chartType === "line" ? "📈" : chartType === "pie" ? "◔" : "📊"}
              </div>
              <div className="text-xs capitalize">{chartType} Chart</div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const handleCursors: Record<ResizeHandle, string> = {
    nw: "nw-resize", n: "n-resize", ne: "ne-resize", e: "e-resize",
    se: "se-resize", s: "s-resize", sw: "sw-resize", w: "w-resize",
  };

  const handlePositions: Record<ResizeHandle, React.CSSProperties> = {
    nw: { top: -4, left: -4 },
    n: { top: -4, left: "50%", transform: "translateX(-50%)" },
    ne: { top: -4, right: -4 },
    e: { top: "50%", right: -4, transform: "translateY(-50%)" },
    se: { bottom: -4, right: -4 },
    s: { bottom: -4, left: "50%", transform: "translateX(-50%)" },
    sw: { bottom: -4, left: -4 },
    w: { top: "50%", left: -4, transform: "translateY(-50%)" },
  };

  return (
    <div
      onMouseDown={handleMouseDown}
      className={`absolute ${isDragging ? "cursor-grabbing" : "cursor-grab"} ${
        isSelected ? "ring-2 ring-blue-500" : "hover:ring-1 hover:ring-blue-300"
      }`}
      style={{
        left: element.x,
        top: element.y,
        width: element.width,
        height: element.height,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        zIndex: element.zIndex,
        opacity: element.visible ? 1 : 0.3,
        pointerEvents: element.locked ? "none" : "auto",
      }}
    >
      {renderContent()}

      {/* Resize handles */}
      {isSelected && !element.locked && (
        <>
          {(Object.keys(handlePositions) as ResizeHandle[]).map((handle) => (
            <div
              key={handle}
              data-resize-handle={handle}
              onMouseDown={(e) => handleResizeStart(e, handle)}
              className="absolute w-2 h-2 bg-white border-2 border-blue-500 rounded-sm"
              style={{
                ...handlePositions[handle],
                cursor: handleCursors[handle],
                zIndex: 999,
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}
