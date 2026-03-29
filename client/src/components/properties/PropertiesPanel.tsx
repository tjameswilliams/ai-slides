import { useStore } from "../../store";

export default function PropertiesPanel() {
  const selectedElementIds = useStore((s) => s.selectedElementIds);
  const elements = useStore((s) => s.elements);
  const updateElement = useStore((s) => s.updateElement);
  const bringToFront = useStore((s) => s.bringToFront);
  const sendToBack = useStore((s) => s.sendToBack);
  const moveUp = useStore((s) => s.moveUp);
  const moveDown = useStore((s) => s.moveDown);

  const selectedElement = elements.find((el) => el.id === selectedElementIds[0]);
  const multiSelected = selectedElementIds.length > 1;

  if (!selectedElement && !multiSelected) return null;

  const numInput = "w-16 px-1.5 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-400 text-center";
  const layerBtn = "px-1.5 py-1 text-xs bg-gray-100 border border-gray-200 rounded hover:bg-gray-200 transition-colors";

  const handleNumberChange = (field: string, value: string) => {
    const num = parseFloat(value);
    if (!isNaN(num) && selectedElement) {
      updateElement(selectedElement.id, { [field]: num });
    }
  };

  return (
    <div className="flex items-start gap-5 px-4 py-3 h-full overflow-x-auto">
      {/* Header */}
      <div className="flex-shrink-0">
        <h3 className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Properties</h3>
        {multiSelected ? (
          <p className="text-xs text-gray-600 mt-0.5">{selectedElementIds.length} elements</p>
        ) : (
          <p className="text-xs text-gray-600 mt-0.5 capitalize">{selectedElement?.type}</p>
        )}
      </div>

      {/* Position/Size — only for single selection */}
      {!multiSelected && selectedElement && (
        <div className="flex-shrink-0">
          <h4 className="text-[10px] text-gray-400 mb-1.5">Position & Size</h4>
          <div className="grid grid-cols-4 gap-x-2 gap-y-1">
            <div className="flex items-center gap-1">
              <label className="text-[10px] text-gray-400">X</label>
              <input type="number" className={numInput} value={Math.round(selectedElement.x)} onChange={(e) => handleNumberChange("x", e.target.value)} />
            </div>
            <div className="flex items-center gap-1">
              <label className="text-[10px] text-gray-400">Y</label>
              <input type="number" className={numInput} value={Math.round(selectedElement.y)} onChange={(e) => handleNumberChange("y", e.target.value)} />
            </div>
            <div className="flex items-center gap-1">
              <label className="text-[10px] text-gray-400">W</label>
              <input type="number" className={numInput} value={Math.round(selectedElement.width)} onChange={(e) => handleNumberChange("width", e.target.value)} />
            </div>
            <div className="flex items-center gap-1">
              <label className="text-[10px] text-gray-400">H</label>
              <input type="number" className={numInput} value={Math.round(selectedElement.height)} onChange={(e) => handleNumberChange("height", e.target.value)} />
            </div>
          </div>
        </div>
      )}

      {/* Layer (z-index) — always shown */}
      <div className="flex-shrink-0">
        <h4 className="text-[10px] text-gray-400 mb-1.5">Layer</h4>
        <div className="flex gap-1">
          <button onClick={() => sendToBack(selectedElementIds)} title="Send to Back" className={layerBtn}>Back</button>
          <button onClick={() => moveDown(selectedElementIds)} title="Move Down" className={layerBtn}>Down</button>
          <button onClick={() => moveUp(selectedElementIds)} title="Move Up" className={layerBtn}>Up</button>
          <button onClick={() => bringToFront(selectedElementIds)} title="Bring to Front" className={layerBtn}>Front</button>
        </div>
      </div>

      {/* Type-specific — only for single selection */}
      {!multiSelected && selectedElement && (
        <>
          {selectedElement.type === "text" && (
            <div className="flex-shrink-0 min-w-[200px]">
              <h4 className="text-[10px] text-gray-400 mb-1.5">Content</h4>
              <textarea
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-400 resize-none"
                rows={3}
                value={selectedElement.content}
                onChange={(e) => updateElement(selectedElement.id, { content: e.target.value })}
              />
            </div>
          )}

          {selectedElement.type === "image" && (
            <div className="flex-shrink-0 min-w-[200px]">
              <h4 className="text-[10px] text-gray-400 mb-1.5">Image URL</h4>
              <input
                type="text"
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-400"
                placeholder="https://..."
                value={selectedElement.content}
                onChange={(e) => updateElement(selectedElement.id, { content: e.target.value })}
              />
            </div>
          )}

          {selectedElement.type === "shape" && (
            <div className="flex-shrink-0">
              <h4 className="text-[10px] text-gray-400 mb-1.5">Fill Color</h4>
              <input
                type="color"
                className="w-12 h-7 rounded border border-gray-300 cursor-pointer"
                value={(() => { try { return JSON.parse(selectedElement.styleJson).fill || "#3b82f6"; } catch { return "#3b82f6"; } })()}
                onChange={(e) => {
                  let existing: Record<string, unknown> = {};
                  try { existing = JSON.parse(selectedElement.styleJson); } catch {}
                  updateElement(selectedElement.id, { styleJson: JSON.stringify({ ...existing, fill: e.target.value }) });
                }}
              />
            </div>
          )}

          {selectedElement.type === "chart" && (
            <div className="flex-shrink-0">
              <h4 className="text-[10px] text-gray-400 mb-1.5">Chart Type</h4>
              <select
                className="px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-400"
                value={(() => { try { return JSON.parse(selectedElement.chartDataJson || "{}").chartType || "bar"; } catch { return "bar"; } })()}
                onChange={(e) => {
                  let existing: Record<string, unknown> = {};
                  try { existing = JSON.parse(selectedElement.chartDataJson || "{}"); } catch {}
                  updateElement(selectedElement.id, { chartDataJson: JSON.stringify({ ...existing, chartType: e.target.value }) });
                }}
              >
                <option value="bar">Bar</option>
                <option value="line">Line</option>
                <option value="pie">Pie</option>
                <option value="area">Area</option>
                <option value="doughnut">Doughnut</option>
              </select>
            </div>
          )}

          {/* Rotation */}
          <div className="flex-shrink-0">
            <h4 className="text-[10px] text-gray-400 mb-1.5">Rotation</h4>
            <div className="flex items-center gap-1">
              <input type="number" className={numInput} value={Math.round(selectedElement.rotation)} onChange={(e) => handleNumberChange("rotation", e.target.value)} />
              <span className="text-[10px] text-gray-400">deg</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
