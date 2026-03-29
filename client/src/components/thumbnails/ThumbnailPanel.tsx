import { useState } from "react";
import { useStore } from "../../store";
import SlideThumbnail from "./SlideThumbnail";
import SlideContextMenu from "./SlideContextMenu";

export default function ThumbnailPanel() {
  const projects = useStore((s) => s.projects);
  const project = useStore((s) => s.project);
  const loadProject = useStore((s) => s.loadProject);
  const createProject = useStore((s) => s.createProject);
  const presentations = useStore((s) => s.presentations);
  const activePresentation = useStore((s) => s.activePresentation);
  const setActivePresentation = useStore((s) => s.setActivePresentation);
  const createPresentation = useStore((s) => s.createPresentation);
  const slides = useStore((s) => s.slides);
  const activeSlideId = useStore((s) => s.activeSlideId);
  const setActiveSlide = useStore((s) => s.setActiveSlide);
  const createSlide = useStore((s) => s.createSlide);
  const reorderSlide = useStore((s) => s.reorderSlide);
  const slideElementsMap = useStore((s) => s.slideElementsMap);

  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [showNewPres, setShowNewPres] = useState(false);
  const [newPresTitle, setNewPresTitle] = useState("");
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; slideId: string; slideOrder: number } | null>(null);
  const [rearrangeMode, setRearrangeMode] = useState(false);
  const [dragOverSlideId, setDragOverSlideId] = useState<string | null>(null);
  const [dragSourceId, setDragSourceId] = useState<string | null>(null);

  const handleCreateProject = async () => {
    if (!newProjectName.trim()) return;
    await createProject(newProjectName.trim());
    setNewProjectName("");
    setShowNewProject(false);
  };

  const handleCreatePresentation = async () => {
    if (!newPresTitle.trim()) return;
    await createPresentation(newPresTitle.trim());
    setNewPresTitle("");
    setShowNewPres(false);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Project selector */}
      <div className="p-2 border-b border-gray-200">
        <label className="text-[10px] text-gray-400 uppercase tracking-wide font-medium">Project</label>
        <div className="flex items-center gap-1 mt-1">
          <select
            className="flex-1 text-xs bg-white border border-gray-300 rounded px-1.5 py-1 text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-400 truncate"
            value={project?.id || ""}
            onChange={(e) => { if (e.target.value) loadProject(e.target.value); }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button onClick={() => setShowNewProject(!showNewProject)} className="text-xs text-blue-500 hover:text-blue-600 px-1 flex-shrink-0" title="New project">+</button>
        </div>
        {showNewProject && (
          <div className="mt-1.5 flex gap-1">
            <input type="text" className="flex-1 text-xs border border-gray-300 rounded px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400" placeholder="Project name" value={newProjectName} onChange={(e) => setNewProjectName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleCreateProject()} autoFocus />
            <button onClick={handleCreateProject} className="text-[10px] text-blue-500 hover:text-blue-600">Go</button>
          </div>
        )}
      </div>

      {/* Presentation selector */}
      <div className="p-2 border-b border-gray-200">
        <label className="text-[10px] text-gray-400 uppercase tracking-wide font-medium">Presentation</label>
        <div className="flex items-center gap-1 mt-1">
          <select
            className="flex-1 text-xs bg-white border border-gray-300 rounded px-1.5 py-1 text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-400 truncate"
            value={activePresentation?.id || ""}
            onChange={(e) => { const p = presentations.find((pr) => pr.id === e.target.value); if (p) setActivePresentation(p); }}
          >
            {presentations.length === 0 && <option value="">No presentations</option>}
            {presentations.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
          <button onClick={() => setShowNewPres(!showNewPres)} className="text-xs text-blue-500 hover:text-blue-600 px-1 flex-shrink-0" title="New presentation">+</button>
        </div>
        {showNewPres && (
          <div className="mt-1.5 flex gap-1">
            <input type="text" className="flex-1 text-xs border border-gray-300 rounded px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400" placeholder="Presentation title" value={newPresTitle} onChange={(e) => setNewPresTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleCreatePresentation()} autoFocus />
            <button onClick={handleCreatePresentation} className="text-[10px] text-blue-500 hover:text-blue-600">Go</button>
          </div>
        )}
      </div>

      {/* Slides header */}
      <div className="px-2 py-1.5 border-b border-gray-200 flex items-center justify-between">
        <span className="text-[10px] text-gray-400 uppercase tracking-wide font-medium">
          Slides {slides.length > 0 && `(${slides.length})`}
        </span>
        <div className="flex items-center gap-1">
          {rearrangeMode && (
            <button
              onClick={() => setRearrangeMode(false)}
              className="text-[10px] text-orange-600 bg-orange-50 px-2 py-0.5 rounded transition-colors"
            >
              Done
            </button>
          )}
          {activePresentation && (
            <button
              onClick={() => createSlide()}
              className="text-[10px] bg-blue-500 hover:bg-blue-600 text-white px-2 py-0.5 rounded transition-colors"
            >
              + Slide
            </button>
          )}
        </div>
      </div>

      {/* Rearrange mode indicator */}
      {rearrangeMode && (
        <div className="px-2 py-1 bg-orange-50 border-b border-orange-200 text-[10px] text-orange-600 text-center">
          Drag slides to reorder
        </div>
      )}

      {/* Slide thumbnails */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {!activePresentation ? (
          <p className="text-xs text-gray-400 text-center py-4">No presentation selected</p>
        ) : slides.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4">No slides yet. Click "+ Slide" to start.</p>
        ) : (
          slides.map((slide) => (
            <SlideThumbnail
              key={slide.id}
              slide={slide}
              elements={slideElementsMap[slide.id] || []}
              isActive={slide.id === activeSlideId}
              onClick={() => setActiveSlide(slide.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextMenu({ x: e.clientX, y: e.clientY, slideId: slide.id, slideOrder: slide.order });
              }}
              draggable={rearrangeMode}
              onDragStart={rearrangeMode ? (e) => {
                setDragSourceId(slide.id);
                e.dataTransfer.effectAllowed = "move";
              } : undefined}
              onDragOver={rearrangeMode ? (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOverSlideId(slide.id);
              } : undefined}
              onDrop={rearrangeMode ? (e) => {
                e.preventDefault();
                if (dragSourceId && dragSourceId !== slide.id) {
                  reorderSlide(dragSourceId, slide.order);
                }
                setDragOverSlideId(null);
                setDragSourceId(null);
              } : undefined}
              dropIndicator={dragOverSlideId === slide.id && dragSourceId !== slide.id ? "above" : null}
            />
          ))
        )}
      </div>

      {/* Context menu */}
      {contextMenu && (
        <SlideContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          slideId={contextMenu.slideId}
          slideOrder={contextMenu.slideOrder}
          onClose={() => setContextMenu(null)}
          onToggleRearrange={() => setRearrangeMode((v) => !v)}
          rearrangeMode={rearrangeMode}
        />
      )}
    </div>
  );
}
