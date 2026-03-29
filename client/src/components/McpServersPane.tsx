import { useState, useEffect } from "react";
import { api } from "../api/client";

interface McpServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
  enabled: boolean;
  connected?: boolean;
  tools?: Array<{ name: string; description?: string }>;
}

export default function McpServersPane() {
  const [servers, setServers] = useState<McpServerConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [testResults, setTestResults] = useState<
    Record<string, { success: boolean; tools?: string[]; error?: string }>
  >({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "json">("cards");
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState("");
  const [jsonSaving, setJsonSaving] = useState(false);
  const [jsonDirty, setJsonDirty] = useState(false);

  const loadServers = async () => {
    const data = await api.mcpServers.list();
    setServers(data);
    setLoading(false);
  };

  useEffect(() => { loadServers(); }, []);

  // JSON view
  const switchToJson = async () => {
    const config = await api.mcpServers.getConfig();
    setJsonText(JSON.stringify(config, null, 2));
    setJsonError("");
    setJsonDirty(false);
    setViewMode("json");
  };

  const switchToCards = () => {
    if (jsonDirty && !confirm("Discard unsaved JSON changes?")) return;
    setViewMode("cards");
    loadServers();
  };

  const handleJsonSave = async () => {
    setJsonError("");
    let parsed: any;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      setJsonError("Invalid JSON");
      return;
    }
    if (!parsed.mcpServers || typeof parsed.mcpServers !== "object") {
      setJsonError('Expected format: { "mcpServers": { "name": { "command": "...", "args": [...] } } }');
      return;
    }
    for (const [name, config] of Object.entries(parsed.mcpServers)) {
      if (!(config as any).command) {
        setJsonError(`Server "${name}" is missing a "command" field`);
        return;
      }
    }
    setJsonSaving(true);
    try {
      await api.mcpServers.putConfig(parsed);
      setJsonDirty(false);
      await loadServers();
    } catch (err) {
      setJsonError((err as Error).message);
    } finally {
      setJsonSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.mcpServers.delete(id);
    setServers((prev) => prev.filter((s) => s.id !== id));
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    const updated = await api.mcpServers.update(id, { enabled });
    setServers((prev) => prev.map((s) => (s.id === id ? updated : s)));
  };

  const handleTest = async (id: string) => {
    setTestResults((prev) => ({ ...prev, [id]: { success: false, error: "Testing..." } }));
    try {
      const result = await api.mcpServers.test(id);
      setTestResults((prev) => ({ ...prev, [id]: result }));
      if (result.success) loadServers();
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [id]: { success: false, error: (err as Error).message },
      }));
    }
  };

  const handleReconnect = async (id: string) => {
    try {
      await api.mcpServers.reconnect(id);
      loadServers();
    } catch { /* ignore */ }
  };

  if (loading) return <div className="p-4 text-gray-400 text-xs">Loading...</div>;

  const smallBtnClass = "px-2 py-1 text-[10px] text-gray-600 bg-gray-100 border border-gray-200 rounded hover:bg-gray-200 transition-colors";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-gray-700">External MCP Servers</h3>
        <div className="flex items-center gap-1.5">
          <div className="flex bg-gray-100 rounded overflow-hidden border border-gray-200">
            <button
              onClick={() => viewMode === "json" ? switchToCards() : undefined}
              className={`px-2 py-0.5 text-[10px] ${viewMode === "cards" ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
            >
              Cards
            </button>
            <button
              onClick={() => viewMode === "cards" ? switchToJson() : undefined}
              className={`px-2 py-0.5 text-[10px] ${viewMode === "json" ? "bg-white text-gray-800 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
            >
              JSON
            </button>
          </div>
          {viewMode === "cards" && (
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="px-2 py-1 text-xs text-blue-600 bg-blue-50 rounded hover:bg-blue-100 transition-colors"
            >
              {showAdd ? "Cancel" : "+ Add"}
            </button>
          )}
        </div>
      </div>

      {viewMode === "json" ? (
        <div className="space-y-2">
          <p className="text-[10px] text-gray-500">
            Edit as JSON — same format as Cursor, Claude Desktop, and LM Studio config files.
          </p>
          <textarea
            value={jsonText}
            onChange={(e) => { setJsonText(e.target.value); setJsonDirty(true); setJsonError(""); }}
            spellCheck={false}
            rows={16}
            className="w-full bg-gray-50 border border-gray-300 rounded-md px-3 py-2 text-xs text-gray-800 font-mono leading-relaxed focus:outline-none focus:ring-1 focus:ring-blue-400 resize-y"
          />
          {jsonError && <div className="text-[10px] text-red-500">{jsonError}</div>}
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-gray-400">
              {jsonDirty ? "Unsaved changes" : "Saved"}
            </span>
            <button
              onClick={handleJsonSave}
              disabled={jsonSaving || !jsonDirty}
              className="px-3 py-1.5 text-xs text-white bg-blue-500 rounded hover:bg-blue-600 transition-colors disabled:opacity-50"
            >
              {jsonSaving ? "Saving..." : "Save & Reconnect"}
            </button>
          </div>
        </div>
      ) : (
        <>
          {showAdd && (
            <ServerForm
              onSave={async (data) => {
                const server = await api.mcpServers.create(data);
                setServers((prev) => [...prev, server]);
                setShowAdd(false);
              }}
              onCancel={() => setShowAdd(false)}
            />
          )}

          {servers.length === 0 && !showAdd && (
            <p className="text-gray-400 text-xs">
              No MCP servers configured. Add one or switch to JSON view to paste a config.
            </p>
          )}

          {servers.map((server) => (
            <div key={server.id} className="bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-2">
              {editingId === server.id ? (
                <ServerForm
                  initial={server}
                  onSave={async (data) => {
                    const updated = await api.mcpServers.update(server.id, data);
                    setServers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${server.connected ? "bg-green-500" : "bg-gray-400"}`} />
                      <span className="text-sm font-medium text-gray-800">{server.name}</span>
                    </div>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span className="text-[10px] text-gray-500">{server.enabled ? "Enabled" : "Disabled"}</span>
                      <input
                        type="checkbox"
                        checked={server.enabled}
                        onChange={(e) => handleToggle(server.id, e.target.checked)}
                        className="accent-blue-500"
                      />
                    </label>
                  </div>

                  <div className="text-[10px] text-gray-500 font-mono">
                    {server.command} {(server.args || []).join(" ")}
                  </div>

                  {server.tools && server.tools.length > 0 && (
                    <div className="text-[10px] text-gray-500">
                      {server.tools.length} tool{server.tools.length !== 1 ? "s" : ""} available
                    </div>
                  )}

                  <div className="flex gap-1.5 pt-1">
                    <button onClick={() => handleTest(server.id)} className={smallBtnClass}>Test</button>
                    <button onClick={() => handleReconnect(server.id)} className={smallBtnClass}>Reconnect</button>
                    <button onClick={() => setEditingId(server.id)} className={smallBtnClass}>Edit</button>
                    <button onClick={() => handleDelete(server.id)} className={`${smallBtnClass} text-red-500 hover:bg-red-50`}>Delete</button>
                  </div>

                  {testResults[server.id] && (
                    <div className={`text-[10px] p-2 rounded ${testResults[server.id].success ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-600 border border-red-200"}`}>
                      {testResults[server.id].success
                        ? `Connected! Tools: ${testResults[server.id].tools?.join(", ") || "none"}`
                        : testResults[server.id].error}
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function ServerForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: { name: string; command: string; args: string[]; env: Record<string, string> };
  onSave: (data: { name: string; command: string; args: string[]; env: Record<string, string> }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name || "");
  const [command, setCommand] = useState(initial?.command || "");
  const [argsStr, setArgsStr] = useState((initial?.args || []).join("\n"));
  const [envStr, setEnvStr] = useState(
    Object.entries(initial?.env || {}).map(([k, v]) => `${k}=${v}`).join("\n")
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const labelClass = "text-[10px] text-gray-500 block mb-1";
  const inputClass = "w-full bg-white border border-gray-300 rounded px-2 py-1.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-400";

  const handleSave = async () => {
    if (!name.trim() || !command.trim()) { setError("Name and command are required"); return; }
    setSaving(true);
    setError("");
    try {
      const args = argsStr.split("\n").map((a) => a.trim()).filter(Boolean);
      const env: Record<string, string> = {};
      for (const line of envStr.split("\n")) {
        const eqIdx = line.indexOf("=");
        if (eqIdx > 0) env[line.slice(0, eqIdx).trim()] = line.slice(eqIdx + 1).trim();
      }
      await onSave({ name, command, args, env });
    } catch (err) { setError((err as Error).message); }
    finally { setSaving(false); }
  };

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-2">
      <div>
        <label className={labelClass}>Name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="nano-banana" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Command</label>
        <input value={command} onChange={(e) => setCommand(e.target.value)} placeholder="npx" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Arguments (one per line)</label>
        <textarea value={argsStr} onChange={(e) => setArgsStr(e.target.value)} placeholder={"-y\n@anthropic/nano-banana-server"} rows={3} className={`${inputClass} font-mono`} />
      </div>
      <div>
        <label className={labelClass}>Environment Variables (KEY=VALUE, one per line)</label>
        <textarea value={envStr} onChange={(e) => setEnvStr(e.target.value)} placeholder="API_KEY=sk-..." rows={2} className={`${inputClass} font-mono`} />
      </div>
      {error && <div className="text-[10px] text-red-500">{error}</div>}
      <div className="flex justify-end gap-2 pt-1">
        <button onClick={onCancel} className="px-3 py-1.5 text-xs text-gray-500 bg-gray-100 rounded hover:bg-gray-200 transition-colors">Cancel</button>
        <button onClick={handleSave} disabled={saving} className="px-3 py-1.5 text-xs text-white bg-blue-500 rounded hover:bg-blue-600 transition-colors disabled:opacity-50">
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}
