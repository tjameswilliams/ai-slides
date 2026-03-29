import { useState, useEffect } from "react";
import { useStore } from "../store";
import McpServersPane from "./McpServersPane";

type Tab = "llm" | "images" | "mcp";

export default function SettingsModal() {
  const settings = useStore((s) => s.settings);
  const showSettings = useStore((s) => s.showSettings);
  const updateSettings = useStore((s) => s.updateSettings);
  const setShowSettings = useStore((s) => s.setShowSettings);

  const [tab, setTab] = useState<Tab>("llm");
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    setForm({
      apiBaseUrl: settings.apiBaseUrl || "",
      apiKey: settings.apiKey || "",
      model: settings.model || "",
      temperature: settings.temperature || "0.7",
      maxOutputTokens: settings.maxOutputTokens || "16384",
      contextWindow: settings.contextWindow || "128000",
      embeddingApiBaseUrl: settings.embeddingApiBaseUrl || "",
      embeddingApiKey: settings.embeddingApiKey || "",
      embeddingModel: settings.embeddingModel || "",
      braveSearchApiKey: settings.braveSearchApiKey || "",
      imageProvider: settings.imageProvider || "nano-banana",
      nanoBananaApiUrl: settings.nanoBananaApiUrl || "",
      nanoBananaModel: settings.nanoBananaModel || "",
    });
  }, [settings]);

  if (!showSettings) return null;

  const handleChange = (key: string, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    updateSettings(form);
    setShowSettings(false);
  };

  const labelClass = "block text-xs font-medium text-gray-600 mb-1";
  const inputClass =
    "w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-400";
  const tabClass = (t: Tab) =>
    `px-3 py-1.5 text-xs font-medium rounded-t transition-colors ${
      tab === t
        ? "bg-white text-blue-600 border border-gray-200 border-b-white -mb-px"
        : "text-gray-500 hover:text-gray-700"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-800">Settings</h2>
          <button
            onClick={() => setShowSettings(false)}
            className="text-gray-400 hover:text-gray-600 text-lg leading-none"
          >
            &times;
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-4 pt-3 border-b border-gray-200">
          <button className={tabClass("llm")} onClick={() => setTab("llm")}>LLM</button>
          <button className={tabClass("images")} onClick={() => setTab("images")}>Image Generation</button>
          <button className={tabClass("mcp")} onClick={() => setTab("mcp")}>MCP Servers</button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === "llm" && (
            <div className="space-y-3">
              {[
                { key: "apiBaseUrl", label: "API Base URL", type: "text", placeholder: "http://localhost:11434/v1" },
                { key: "apiKey", label: "API Key", type: "password", placeholder: "sk-..." },
                { key: "model", label: "Model", type: "text", placeholder: "llama3.2" },
                { key: "temperature", label: "Temperature", type: "number" },
                { key: "maxOutputTokens", label: "Max Output Tokens", type: "number" },
                { key: "contextWindow", label: "Context Window", type: "number" },
                { key: "embeddingApiBaseUrl", label: "Embedding API URL", type: "text", placeholder: "http://localhost:11434/v1" },
                { key: "embeddingApiKey", label: "Embedding API Key", type: "password", placeholder: "sk-..." },
                { key: "embeddingModel", label: "Embedding Model", type: "text", placeholder: "text-embedding-3-small" },
                { key: "braveSearchApiKey", label: "Brave Search API Key", type: "password", placeholder: "BSA..." },
              ].map((field) => (
                <div key={field.key}>
                  <label className={labelClass}>{field.label}</label>
                  <input
                    type={field.type}
                    className={inputClass}
                    placeholder={field.placeholder}
                    value={form[field.key] || ""}
                    onChange={(e) => handleChange(field.key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          )}

          {tab === "images" && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-gray-700 mb-2">Image Provider</h3>
                <select
                  className={inputClass}
                  value={form.imageProvider || "nano-banana"}
                  onChange={(e) => handleChange("imageProvider", e.target.value)}
                >
                  <option value="nano-banana">Nano Banana</option>
                </select>
                <p className="text-[10px] text-gray-400 mt-1">
                  Select which image generation backend to use for the generate_image tool.
                </p>
              </div>

              <div className="border-t border-gray-200 pt-3">
                <h3 className="text-xs font-semibold text-gray-700 mb-2">Nano Banana Settings</h3>
                <div className="space-y-3">
                  <div>
                    <label className={labelClass}>API URL</label>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="http://localhost:8000"
                      value={form.nanoBananaApiUrl || ""}
                      onChange={(e) => handleChange("nanoBananaApiUrl", e.target.value)}
                    />
                    <p className="text-[10px] text-gray-400 mt-1">
                      URL of the Nano Banana image generation server.
                    </p>
                  </div>
                  <div>
                    <label className={labelClass}>Default Model</label>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="black-forest-labs/FLUX.1-schnell"
                      value={form.nanoBananaModel || ""}
                      onChange={(e) => handleChange("nanoBananaModel", e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-3">
                <p className="text-[10px] text-gray-500">
                  The AI can also use external image generators connected via MCP servers (see MCP Servers tab).
                  Any MCP server exposing a generate_image tool will be available automatically.
                </p>
              </div>
            </div>
          )}

          {tab === "mcp" && <McpServersPane />}
        </div>

        {/* Footer */}
        {tab !== "mcp" && (
          <div className="flex justify-end gap-2 p-4 border-t border-gray-200">
            <button
              onClick={() => setShowSettings(false)}
              className="px-4 py-1.5 text-xs font-medium rounded border border-gray-300 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-1.5 text-xs font-medium rounded bg-blue-500 text-white hover:bg-blue-600 transition-colors"
            >
              Save
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
