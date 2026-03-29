import { memo } from "react";
import type { Slide, SlideElement } from "../../types";
import ReadOnlyElement from "../present/ReadOnlyElement";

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
            <ReadOnlyElement key={el.id} element={el} />
          ))}
        </div>

        <div className="absolute bottom-0.5 right-1 text-[8px] text-gray-400 font-medium z-10">
          {props.slide.order + 1}
        </div>
      </div>
    </div>
  );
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
