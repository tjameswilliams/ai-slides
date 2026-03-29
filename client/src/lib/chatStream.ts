import { useStore } from "../store";
import { api } from "../api/client";
import type { ChatMessage, MessageSegment } from "../types";
import { nanoid } from "nanoid";
import { parseSSEStream } from "./sseParser";

interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  result: unknown;
  status: "executed" | "rejected";
}

let abortController: AbortController | null = null;

/**
 * After a successful tool call, reload the affected UI panes
 * and navigate to newly created items so the user can see
 * the AI's changes in real time.
 */
async function reloadAfterToolCall(
  toolName: string,
  toolArgs: Record<string, unknown>,
  toolResult: unknown
) {
  const { getState } = useStore;
  const result = toolResult as Record<string, unknown> | null;

  // ── Presentation-level tools: reload presentation list ──
  if ([
    "create_presentation", "update_presentation", "delete_presentation",
    "list_presentations", "get_presentation_status",
  ].includes(toolName)) {
    await getState().loadPresentations();

    // Navigate to the newly created presentation
    if (toolName === "create_presentation") {
      const newId = (result as any)?.presentation?.id;
      if (newId) {
        const pres = getState().presentations.find((p) => p.id === newId);
        if (pres) {
          await getState().setActivePresentation(pres);
        }
      }
    }
    return;
  }

  // ── Slide-level tools: reload slide list and navigate ──
  if ([
    "create_slide", "delete_slide", "reorder_slide",
    "set_slide_background", "duplicate_slide", "set_slide_notes",
  ].includes(toolName)) {
    // If the tool targeted a different presentation, switch to it
    const slidePresentationId = toolArgs.presentation_id as string | undefined;
    if (slidePresentationId && slidePresentationId !== getState().activePresentation?.id) {
      const pres = getState().presentations.find((p) => p.id === slidePresentationId);
      if (pres) {
        await getState().setActivePresentation(pres);
      } else {
        await getState().loadPresentations();
        const freshPres = getState().presentations.find((p) => p.id === slidePresentationId);
        if (freshPres) await getState().setActivePresentation(freshPres);
      }
    }

    await getState().loadSlides();

    // Navigate to the newly created/duplicated slide
    if (toolName === "create_slide" || toolName === "duplicate_slide") {
      const newSlideId = (result as any)?.slide?.id;
      if (newSlideId) {
        getState().setActiveSlide(newSlideId);
      }
    }

    // On background change, reload elements too (thumbnail may update)
    if (toolName === "set_slide_background") {
      await getState().loadElements();
    }
    return;
  }

  // ── Element-level tools: reload elements for the affected slide ──
  if ([
    "add_text_element", "add_image_element", "add_shape_element",
    "add_chart_element", "update_element", "delete_element",
    "set_element_style", "set_element_position", "set_element_z_order",
    "set_chart_data", "set_chart_type", "set_chart_options",
  ].includes(toolName)) {
    // Determine which slide was affected — check args first, then result
    const elementSlideId =
      (toolArgs.slide_id as string) ||
      (result as any)?.element?.slideId ||
      (result as any)?.slideId;

    // If the element is on a different slide, navigate to it
    if (elementSlideId && elementSlideId !== getState().activeSlideId) {
      // Make sure we have the slide in our list
      await getState().loadSlides();
      const slideExists = getState().slides.find((s) => s.id === elementSlideId);
      if (slideExists) {
        getState().setActiveSlide(elementSlideId);
        return; // setActiveSlide triggers loadElements
      }
    }

    await getState().loadElements();
    return;
  }

  // ── Search tools: no UI reload needed ──
  if (["search_presentations", "search_presentations_semantic"].includes(toolName)) {
    return;
  }

  // ── Web tools: download_image may have added an upload ──
  if (toolName === "download_image") {
    // No immediate reload needed - the image URL will be used in a subsequent element tool
    return;
  }

  // ── Fallback: reload everything for unknown tools ──
  await getState().loadPresentations();
  await getState().loadSlides();
  await getState().loadElements();
}

export async function sendChatMessage(content: string) {
  const { getState, setState } = useStore;

  if (getState().isStreaming) return;

  const userMsg: ChatMessage = {
    id: nanoid(),
    role: "user",
    content,
    createdAt: new Date().toISOString(),
  };
  setState({ messages: [...getState().messages, userMsg], isStreaming: true });

  const pid = getState().project?.id;
  if (pid) {
    api.saveMessage(pid, {
      id: userMsg.id,
      role: userMsg.role,
      content: userMsg.content,
      createdAt: userMsg.createdAt,
    }).catch((e) => console.error("[chatStream] save user message failed", e));
  }

  const allMessages = [...getState().messages].map((m) => ({
    role: m.role,
    content: m.content,
  }));

  abortController = new AbortController();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: allMessages,
        projectId: getState().project?.id ?? null,
        activePresentationId: getState().activePresentation?.id ?? null,
        activeSlideId: getState().activeSlideId ?? null,
        selectedElementIds: getState().selectedElementIds.length > 0 ? getState().selectedElementIds : undefined,
      }),
      signal: abortController.signal,
    });

    if (!res.ok) throw new Error(`Chat error: ${res.statusText}`);

    const reader = res.body!.getReader();
    let assistantContent = "";
    let assistantThinking = "";
    const toolCalls: ToolCall[] = [];
    const segments: MessageSegment[] = [];
    let currentSegmentType: "thinking" | "text" | null = null;
    let assistantMsgId = nanoid();

    await parseSSEStream(reader, {
      onEvent: async (parsed) => {
        if (parsed.type === "assistant_msg_id") {
          assistantMsgId = parsed.id as string;
        }

        if (parsed.type === "thinking") {
          assistantThinking += (parsed.content || parsed.text || "");
          if (currentSegmentType === "thinking") {
            segments[segments.length - 1] = { type: "thinking", content: (segments[segments.length - 1] as { content: string }).content + (parsed.content || parsed.text || "") };
          } else {
            segments.push({ type: "thinking", content: (parsed.content || parsed.text || "") as string });
            currentSegmentType = "thinking";
          }
          setState((state: any) => {
            const existing = state.messages.find((m: any) => m.id === assistantMsgId);
            const msgData = { thinking: assistantThinking, segments: [...segments] };
            if (existing) {
              return { messages: state.messages.map((m: any) => m.id === assistantMsgId ? { ...m, ...msgData } : m) };
            }
            return {
              messages: [...state.messages, { id: assistantMsgId, role: "assistant", content: "", ...msgData, createdAt: new Date().toISOString() }],
            };
          });
        }

        if (parsed.type === "content") {
          assistantContent += (parsed.content || parsed.text || "");
          if (currentSegmentType === "text") {
            segments[segments.length - 1] = { type: "text", content: (segments[segments.length - 1] as { content: string }).content + (parsed.content || parsed.text || "") };
          } else {
            segments.push({ type: "text", content: (parsed.content || parsed.text || "") as string });
            currentSegmentType = "text";
          }
          setState((state: any) => {
            const existing = state.messages.find((m: any) => m.id === assistantMsgId);
            const msgData = { content: assistantContent, thinking: assistantThinking || undefined, segments: [...segments] };
            if (existing) {
              return { messages: state.messages.map((m: any) => m.id === assistantMsgId ? { ...m, ...msgData } : m) };
            }
            return {
              messages: [...state.messages, { id: assistantMsgId, role: "assistant", ...msgData, createdAt: new Date().toISOString() }],
            };
          });
        }

        if (parsed.type === "tool_call_result") {
          const tc = parsed;
          const toolCall: ToolCall = {
            id: tc.toolCallId as string,
            name: tc.name as string,
            arguments: tc.args as Record<string, unknown>,
            result: tc.result,
            status: tc.success ? "executed" : "rejected",
          };
          toolCalls.push(toolCall);
          segments.push({ type: "tool_call", content: tc.name as string, toolName: tc.name as string, toolCallId: tc.toolCallId as string, isSuccess: tc.success as boolean });
          currentSegmentType = null;
          setState((state: any) => ({
            messages: state.messages.map((m: any) =>
              m.id === assistantMsgId ? { ...m, toolCalls: JSON.stringify([...toolCalls]), segments: [...segments] } : m
            ),
          }));

          // Smart reload based on which tool was called
          if (tc.success) {
            try {
              await reloadAfterToolCall(
                tc.name as string,
                tc.args as Record<string, unknown>,
                (tc.result as any)?.result ?? tc.result
              );
            } catch (err) {
              console.error("[chatStream] reload after tool call failed:", err);
            }
          }
        }

        if (parsed.type === "context_status") {
          const used = parsed.used as number;
          const total = parsed.total as number;
          const percentage = total > 0 ? Math.round((used / total) * 100) : 0;
          setState({ contextStatus: { usedTokens: used, totalTokens: total, percentage } });
        }

        if (parsed.type === "summarizing") {
          setState({ isSummarizing: true });
        }

        if (parsed.type === "context_summarized") {
          const summary = parsed.summary as string;
          const pid2 = getState().project?.id;
          const summaryMsg: ChatMessage = {
            id: nanoid(),
            role: "system",
            content: summary,
            createdAt: new Date().toISOString(),
          };
          const currentMessages = getState().messages;
          const latestUserMsg = currentMessages[currentMessages.length - 1];
          setState({ messages: [summaryMsg, latestUserMsg], isSummarizing: false });
          if (pid2) {
            api.clearMessages(pid2)
              .then(() =>
                Promise.all([
                  api.saveMessage(pid2, { id: summaryMsg.id, role: summaryMsg.role, content: summaryMsg.content, createdAt: summaryMsg.createdAt }),
                  api.saveMessage(pid2, { id: latestUserMsg.id, role: latestUserMsg.role, content: latestUserMsg.content, createdAt: latestUserMsg.createdAt }),
                ])
              )
              .catch((e) => console.error("[chatStream] save summary failed", e));
          }
        }

        if (parsed.type === "done") {
          setState((state: any) => {
            const existing = state.messages.find((m: any) => m.id === assistantMsgId);
            if (!existing && (assistantContent || assistantThinking || toolCalls.length > 0)) {
              return {
                messages: [
                  ...state.messages,
                  {
                    id: assistantMsgId,
                    role: "assistant",
                    content: assistantContent,
                    thinking: assistantThinking || undefined,
                    toolCalls: toolCalls.length > 0 ? JSON.stringify(toolCalls) : undefined,
                    segments: segments.length > 0 ? [...segments] : undefined,
                    createdAt: new Date().toISOString(),
                  },
                ],
              };
            }
            return {};
          });

          const projId = getState().project?.id;
          if (projId && (assistantContent || assistantThinking || toolCalls.length > 0)) {
            const assistantMsg = getState().messages.find((m: any) => m.id === assistantMsgId);
            if (assistantMsg) {
              let parsedToolCalls: unknown = undefined;
              if (assistantMsg.toolCalls) {
                try { parsedToolCalls = JSON.parse(assistantMsg.toolCalls); } catch { parsedToolCalls = assistantMsg.toolCalls; }
              }
              api.saveMessage(projId, {
                id: assistantMsg.id,
                role: assistantMsg.role,
                content: assistantMsg.content,
                thinking: assistantMsg.thinking,
                toolCalls: parsedToolCalls,
                segments: assistantMsg.segments,
                createdAt: assistantMsg.createdAt,
              }).catch((e) => console.error("[chatStream] save assistant message failed", e));
            }
          }
        }

        if (parsed.type === "error") {
          console.error("[chat] Server error:", parsed.error || parsed.message);
          setState({
            messages: [
              ...getState().messages,
              { id: nanoid(), role: "assistant", content: `Error: ${parsed.error || parsed.message}`, createdAt: new Date().toISOString() },
            ],
          });
        }
      },
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      // User stopped
    } else {
      const err = e instanceof Error ? e : new Error(String(e));
      setState({
        messages: [
          ...getState().messages,
          { id: nanoid(), role: "assistant", content: `Error: ${err.message}`, createdAt: new Date().toISOString() },
        ],
      });
    }
  } finally {
    abortController = null;
    setState({ isStreaming: false });
  }
}

export function stopStreaming() {
  const { getState, setState } = useStore;
  if (abortController) {
    abortController.abort();
    abortController = null;
  }
  const msgs = getState().messages;
  const last = msgs[msgs.length - 1];
  if (last && last.role === "assistant") {
    setState({ messages: msgs.slice(0, -1), isStreaming: false });
  } else {
    setState({ isStreaming: false });
  }
}

export function retryLastMessage() {
  const { getState, setState } = useStore;
  if (getState().isStreaming) return;
  const msgs = getState().messages;
  let lastUserIdx = -1;
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].role === "user") { lastUserIdx = i; break; }
  }
  if (lastUserIdx === -1) return;
  const userContent = msgs[lastUserIdx].content;
  setState({ messages: msgs.slice(0, lastUserIdx) });
  sendChatMessage(userContent);
}

export async function restartFromMessage(messageId: string) {
  const { getState, setState } = useStore;
  if (getState().isStreaming) return;
  const msgs = getState().messages;
  const idx = msgs.findIndex((m) => m.id === messageId);
  if (idx === -1 || msgs[idx].role !== "user") return;
  const userContent = msgs[idx].content;
  const trimmed = msgs.slice(0, idx);
  setState({ messages: trimmed });

  // Delete messages after this point on the server
  const pid = getState().project?.id;
  if (pid && idx > 0) {
    api.deleteMessagesAfter(pid, msgs[idx - 1].id).catch(() => {});
  }

  sendChatMessage(userContent);
}
