import { useEffect, useRef } from "react";
import { useStore } from "../../store";

interface SlideContextMenuProps {
  x: number;
  y: number;
  slideId: string;
  slideOrder: number;
  onClose: () => void;
  onToggleRearrange: () => void;
  rearrangeMode: boolean;
}

export default function SlideContextMenu({
  x, y, slideId, slideOrder, onClose, onToggleRearrange, rearrangeMode,
}: SlideContextMenuProps) {
  const createSlide = useStore((s) => s.createSlide);
  const deleteSlide = useStore((s) => s.deleteSlide);
  const duplicateSlide = useStore((s) => s.duplicateSlide);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose();
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  // Ensure menu doesn't overflow viewport
  const menuStyle: React.CSSProperties = {
    position: "fixed",
    left: x,
    top: y,
    zIndex: 50,
  };

  const itemClass = "w-full text-left px-3 py-1.5 text-xs text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors";

  const handleAction = async (action: () => Promise<void> | void) => {
    onClose();
    await action();
  };

  return (
    <div ref={menuRef} style={menuStyle} className="bg-white shadow-lg rounded-lg border border-gray-200 py-1 min-w-[180px]">
      <button className={itemClass} onClick={() => handleAction(() => createSlide(slideOrder))}>
        Insert Slide Before
      </button>
      <button className={itemClass} onClick={() => handleAction(() => createSlide(slideOrder + 1))}>
        Insert Slide After
      </button>
      <button className={itemClass} onClick={() => handleAction(() => duplicateSlide(slideId))}>
        Duplicate Slide
      </button>
      <div className="my-1 border-t border-gray-100" />
      <button
        className={`${itemClass} text-red-600 hover:bg-red-50 hover:text-red-700`}
        onClick={() => handleAction(() => deleteSlide(slideId))}
      >
        Delete Slide
      </button>
      <div className="my-1 border-t border-gray-100" />
      <button className={itemClass} onClick={() => handleAction(() => { onToggleRearrange(); })}>
        {rearrangeMode ? "Exit Rearrange Mode" : "Rearrange Slides"}
      </button>
    </div>
  );
}
