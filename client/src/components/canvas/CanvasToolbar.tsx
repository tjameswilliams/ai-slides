import { useState, useCallback, useEffect, useRef } from "react";
import { useStore } from "../../store";
import ExportDialog from "../export/ExportDialog";
import { usePresentationSocket } from "../../hooks/usePresentationSocket";

export default function CanvasToolbar() {
  const createElement = useStore((s) => s.createElement);
  const deleteElement = useStore((s) => s.deleteElement);
  const selectedElementIds = useStore((s) => s.selectedElementIds);
  const zoom = useStore((s) => s.zoom);
  const setZoom = useStore((s) => s.setZoom);
  const showGrid = useStore((s) => s.showGrid);
  const toggleGrid = useStore((s) => s.toggleGrid);
  const toggleChat = useStore((s) => s.toggleChat);
  const setShowSettings = useStore((s) => s.setShowSettings);
  const activePresentation = useStore((s) => s.activePresentation);
  const startPresenting = useStore((s) => s.startPresenting);
  const [showExport, setShowExport] = useState(false);
  const waitingForSession = useRef(false);
  const { createSession, sessionCode, isConnected } = usePresentationSocket();

  const addElement = (type: "text" | "image" | "shape" | "chart") => {
    const defaults: Record<string, Partial<Parameters<typeof createElement>[0]>> = {
      text: { type: "text", x: 100, y: 100, width: 300, height: 60, content: "New text" },
      image: { type: "image", x: 100, y: 100, width: 300, height: 200, content: "" },
      shape: {
        type: "shape",
        x: 100,
        y: 100,
        width: 150,
        height: 150,
        content: "rectangle",
        styleJson: JSON.stringify({ fill: "#3b82f6" }),
      },
      chart: {
        type: "chart",
        x: 100,
        y: 100,
        width: 400,
        height: 300,
        chartDataJson: JSON.stringify({
          chartType: "bar",
          labels: ["A", "B", "C", "D"],
          datasets: [{ label: "Series 1", data: [10, 20, 15, 25] }],
        }),
      },
    };
    createElement(defaults[type]);
  };

  const handleDelete = () => {
    selectedElementIds.forEach((id) => deleteElement(id));
  };

  const handlePresent = useCallback(() => {
    if (!activePresentation || waitingForSession.current) return;
    waitingForSession.current = true;
    createSession(activePresentation.id);
  }, [activePresentation, createSession]);

  // When session is created, enter presenting mode and open audience view
  useEffect(() => {
    if (!sessionCode || !waitingForSession.current) return;
    waitingForSession.current = false;
    startPresenting(sessionCode);

    // Open audience view
    const electronAPI = (window as any).electronAPI;
    if (electronAPI?.startPresentation) {
      electronAPI.getDisplays().then((displays: any[]) => {
        const external = displays.find((d: any) => !d.isPrimary) || displays[0];
        electronAPI.startPresentation({ sessionCode, displayId: external.id });
      });
    } else {
      window.open(`/present/viewer?code=${sessionCode}`, "_blank");
    }
  }, [sessionCode, startPresenting]);

  const btnClass =
    "px-3 py-1.5 text-xs font-medium rounded bg-white border border-gray-300 hover:bg-gray-50 transition-colors";

  return (
    <>
      <div className="h-10 bg-white border-b border-gray-200 flex items-center px-3 gap-2">
        <button className={btnClass} onClick={() => addElement("text")}>
          T Text
        </button>
        <button className={btnClass} onClick={() => addElement("image")}>
          Image
        </button>
        <button className={btnClass} onClick={() => addElement("shape")}>
          Shape
        </button>
        <button className={btnClass} onClick={() => addElement("chart")}>
          Chart
        </button>

        <div className="w-px h-5 bg-gray-300 mx-1" />

        <button className={btnClass} onClick={() => setZoom(zoom - 0.1)}>
          -
        </button>
        <button
          className="text-xs text-gray-600 min-w-[3rem] text-center hover:text-blue-600 cursor-pointer"
          onClick={() => setZoom(1)}
          title="Reset to fit"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button className={btnClass} onClick={() => setZoom(zoom + 0.1)}>
          +
        </button>

        <div className="w-px h-5 bg-gray-300 mx-1" />

        <button
          className={`${btnClass} ${showGrid ? "bg-blue-50 border-blue-300 text-blue-600" : ""}`}
          onClick={toggleGrid}
        >
          Grid
        </button>

        {selectedElementIds.length > 0 && (
          <>
            <div className="w-px h-5 bg-gray-300 mx-1" />
            <button
              className="px-3 py-1.5 text-xs font-medium rounded bg-red-50 border border-red-300 text-red-600 hover:bg-red-100 transition-colors"
              onClick={handleDelete}
            >
              Delete
            </button>
          </>
        )}

        <div className="flex-1" />

        <button
          className="px-3 py-1.5 text-xs font-medium rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-50"
          onClick={handlePresent}
          disabled={!activePresentation || !isConnected}
        >
          Present
        </button>
        <button className={btnClass} onClick={() => setShowExport(true)}>
          Export
        </button>
        <button className={btnClass} onClick={toggleChat}>
          Chat
        </button>
        <button className={btnClass} onClick={() => setShowSettings(true)}>
          Settings
        </button>
      </div>

      {showExport && <ExportDialog onClose={() => setShowExport(false)} />}
    </>
  );
}
