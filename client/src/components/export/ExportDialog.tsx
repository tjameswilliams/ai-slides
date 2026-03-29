import { useState } from "react";
import { useStore } from "../../store";

interface ExportDialogProps {
  onClose: () => void;
}

export default function ExportDialog({ onClose }: ExportDialogProps) {
  const activePresentation = useStore((s) => s.activePresentation);
  const [exporting, setExporting] = useState(false);

  if (!activePresentation) return null;

  const handleExport = async (format: "pptx" | "json") => {
    setExporting(true);
    try {
      const url = `/api/presentations/${activePresentation.id}/export/${format}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Export failed: ${res.statusText}`);

      const blob = await res.blob();
      const ext = format === "pptx" ? "pptx" : "json";
      const filename = `${activePresentation.title.replace(/[^a-zA-Z0-9 ]/g, "")}.${ext}`;

      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
      onClose();
    } catch (err) {
      alert(`Export failed: ${(err as Error).message}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-800">Export Presentation</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-lg leading-none"
          >
            &times;
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-gray-500">
            Export "{activePresentation.title}" as:
          </p>

          <button
            onClick={() => handleExport("pptx")}
            disabled={exporting}
            className="w-full px-4 py-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <div className="text-sm font-medium text-gray-800">PowerPoint (.pptx)</div>
            <div className="text-xs text-gray-500 mt-0.5">Editable PowerPoint file with all slides and elements</div>
          </button>

          <button
            onClick={() => handleExport("json")}
            disabled={exporting}
            className="w-full px-4 py-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <div className="text-sm font-medium text-gray-800">JSON Backup (.json)</div>
            <div className="text-xs text-gray-500 mt-0.5">Full presentation data for backup or import</div>
          </button>
        </div>

        {exporting && (
          <div className="px-4 pb-4">
            <div className="text-xs text-blue-600">Exporting...</div>
          </div>
        )}
      </div>
    </div>
  );
}
