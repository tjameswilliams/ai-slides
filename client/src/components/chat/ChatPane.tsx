import { useState, useRef, useEffect } from "react";
import { useStore } from "../../store";
import { sendChatMessage, stopStreaming } from "../../lib/chatStream";
import ReactMarkdown from "react-markdown";
import type { ChatMessage, MessageSegment } from "../../types";

const STARTER_SUGGESTIONS = [
  "Create a presentation about artificial intelligence",
  "Add a slide with a title and bullet points",
  "Make a 5-slide pitch deck for a startup",
  "Add a bar chart showing quarterly revenue",
];

function ContextUsageBar() {
  const contextStatus = useStore((s) => s.contextStatus);
  const isSummarizing = useStore((s) => s.isSummarizing);
  const isStreaming = useStore((s) => s.isStreaming);
  const messages = useStore((s) => s.messages);

  if (!contextStatus || messages.length === 0) return null;

  const { usedTokens, totalTokens } = contextStatus;
  const pct = totalTokens > 0 ? Math.min((usedTokens / totalTokens) * 100, 100) : 0;
  const barColor =
    pct >= 80 ? "bg-red-500" : pct >= 60 ? "bg-amber-500" : "bg-blue-500";
  const textColor =
    pct >= 80 ? "text-red-400" : pct >= 60 ? "text-amber-400" : "text-gray-500";

  return (
    <div className="px-3 py-1.5 border-b border-gray-200 flex items-center gap-2">
      <div className="flex-1 flex items-center gap-2 min-w-0">
        <div className="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className={`text-[10px] tabular-nums shrink-0 ${textColor}`}>
          {Math.round(pct)}%
        </span>
      </div>
      {isSummarizing && (
        <span className="text-[10px] text-amber-500 shrink-0 animate-pulse">
          Summarizing...
        </span>
      )}
    </div>
  );
}

function ThinkingBlock({ content }: { content: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="my-1">
      <button
        onClick={() => setOpen(!open)}
        className="text-[10px] text-gray-400 hover:text-gray-600 flex items-center gap-1"
      >
        <span className={`transform transition-transform ${open ? "rotate-90" : ""}`}>
          &#9654;
        </span>
        Thinking...
      </button>
      {open && (
        <div className="mt-1 pl-3 border-l-2 border-gray-200 text-[11px] text-gray-400 whitespace-pre-wrap">
          {content}
        </div>
      )}
    </div>
  );
}

function ToolCallBlock({ segment }: { segment: MessageSegment }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="my-1">
      <button
        onClick={() => setOpen(!open)}
        className={`text-[10px] flex items-center gap-1.5 px-2 py-1 rounded ${
          segment.isSuccess
            ? "bg-green-50 text-green-700 hover:bg-green-100"
            : "bg-red-50 text-red-700 hover:bg-red-100"
        }`}
      >
        <span className={`transform transition-transform ${open ? "rotate-90" : ""}`}>
          &#9654;
        </span>
        <span className="font-mono">{segment.toolName || segment.content}</span>
        <span>{segment.isSuccess ? "OK" : "FAILED"}</span>
      </button>
      {open && segment.content && (
        <div className="mt-1 pl-3 border-l-2 border-gray-200 text-[10px] text-gray-500 font-mono whitespace-pre-wrap break-all">
          {segment.content}
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  if (message.role === "system") {
    return (
      <div className="text-[10px] text-gray-400 text-center py-2 px-4 italic">
        {message.content.length > 200
          ? message.content.slice(0, 200) + "..."
          : message.content}
      </div>
    );
  }

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] bg-blue-500 text-white text-xs px-3 py-2 rounded-lg rounded-br-sm whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  // Assistant message
  const segments = message.segments;
  const hasSegments = segments && segments.length > 0;

  return (
    <div className="flex justify-start">
      <div className="max-w-[90%] text-xs text-gray-800">
        {hasSegments ? (
          segments.map((seg, i) => {
            if (seg.type === "thinking") {
              return <ThinkingBlock key={i} content={seg.content} />;
            }
            if (seg.type === "tool_call" || seg.type === "tool_result") {
              return <ToolCallBlock key={i} segment={seg} />;
            }
            // text segment
            return (
              <div key={i} className="prose prose-sm prose-gray max-w-none [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1 [&_li]:my-0.5 [&_pre]:my-1 [&_code]:text-[11px] [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:rounded">
                <ReactMarkdown>{seg.content}</ReactMarkdown>
              </div>
            );
          })
        ) : message.content ? (
          <>
            {message.thinking && <ThinkingBlock content={message.thinking} />}
            <div className="prose prose-sm prose-gray max-w-none [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1 [&_li]:my-0.5 [&_pre]:my-1 [&_code]:text-[11px] [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:rounded">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>
          </>
        ) : message.thinking ? (
          <ThinkingBlock content={message.thinking} />
        ) : null}
      </div>
    </div>
  );
}

export default function ChatPane() {
  const project = useStore((s) => s.project);
  const messages = useStore((s) => s.messages);
  const isStreaming = useStore((s) => s.isStreaming);
  const isSummarizing = useStore((s) => s.isSummarizing);
  const showChat = useStore((s) => s.showChat);
  const clearMessages = useStore((s) => s.clearMessages);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  if (!showChat) return null;

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput("");
    sendChatMessage(text);
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    // Auto-resize
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  };

  if (!project) {
    return (
      <div className="w-80 bg-white border-l border-gray-200 flex flex-col h-full">
        <div className="p-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-700">Chat</h3>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <p className="text-xs text-gray-400 text-center">Select a project to start chatting</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-80 bg-white border-l border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-gray-200 flex items-center">
        <h3 className="text-sm font-semibold text-gray-700">Chat</h3>
        {messages.length > 0 && (
          <button
            onClick={clearMessages}
            disabled={isStreaming}
            className="ml-auto text-[10px] px-1.5 py-0.5 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Clear chat history"
          >
            Clear
          </button>
        )}
      </div>

      {/* Context usage bar */}
      <ContextUsageBar />

      {/* Summarizing indicator */}
      {isSummarizing && (
        <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-700 text-center animate-pulse">
          Summarizing conversation to free up context...
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2">
            <p className="text-xs text-gray-400 mb-2">Try asking:</p>
            {STARTER_SUGGESTIONS.map((s, i) => (
              <button
                key={i}
                onClick={() => sendChatMessage(s)}
                className="w-full text-left px-3 py-2 text-xs rounded bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {isStreaming && (
              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                <span className="inline-block w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="inline-block w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="inline-block w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input area */}
      <div className="p-3 border-t border-gray-200">
        <div className="flex gap-2">
          <textarea
            ref={textareaRef}
            className="flex-1 px-2 py-1.5 text-xs border border-gray-300 rounded resize-none focus:outline-none focus:ring-1 focus:ring-blue-400"
            rows={2}
            placeholder="Ask AI to help build your slides..."
            value={input}
            onChange={handleTextareaInput}
            onKeyDown={handleKeyDown}
            disabled={isStreaming}
          />
          {isStreaming ? (
            <button
              onClick={stopStreaming}
              className="px-3 py-1.5 text-xs font-medium bg-red-500 text-white rounded hover:bg-red-600 transition-colors self-end"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="px-3 py-1.5 text-xs font-medium bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors self-end"
            >
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
