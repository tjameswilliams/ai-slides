import type {
  Project,
  Presentation,
  Slide,
  SlideElement,
  ChatMessage,
  Settings,
} from "../types";

const BASE = "/api";

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text}`);
  }
  return res.json();
}

export const api = {
  // Projects
  getProjects: () => json<Project[]>("/projects"),
  getProject: (id: string) => json<Project>(`/projects/${id}`),
  createProject: (name: string) =>
    json<Project>("/projects", { method: "POST", body: JSON.stringify({ name }) }),
  updateProject: (id: string, data: Partial<Project>) =>
    json<Project>(`/projects/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteProject: (id: string) =>
    json<void>(`/projects/${id}`, { method: "DELETE" }),

  // Presentations
  getPresentations: (projectId: string) =>
    json<Presentation[]>(`/projects/${projectId}/presentations`),
  getPresentation: (id: string) =>
    json<Presentation>(`/presentations/${id}`),
  createPresentation: (projectId: string, title: string) =>
    json<Presentation>(`/projects/${projectId}/presentations`, {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  updatePresentation: (id: string, data: Partial<Presentation>) =>
    json<Presentation>(`/presentations/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deletePresentation: (id: string) =>
    json<void>(`/presentations/${id}`, { method: "DELETE" }),
  getAllElements: (presentationId: string) =>
    json<Record<string, SlideElement[]>>(`/presentations/${presentationId}/all-elements`),

  // Slides
  getSlides: (presentationId: string) =>
    json<Slide[]>(`/presentations/${presentationId}/slides`),
  getSlide: (id: string) => json<Slide>(`/slides/${id}`),
  createSlide: (presentationId: string, order: number) =>
    json<Slide>(`/presentations/${presentationId}/slides`, {
      method: "POST",
      body: JSON.stringify({ order }),
    }),
  updateSlide: (id: string, data: Partial<Slide>) =>
    json<Slide>(`/slides/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteSlide: (id: string) =>
    json<void>(`/slides/${id}`, { method: "DELETE" }),
  reorderSlide: (id: string, newOrder: number) =>
    json<void>(`/slides/${id}/reorder`, {
      method: "PUT",
      body: JSON.stringify({ order: newOrder }),
    }),

  // Elements
  getElements: (slideId: string) =>
    json<SlideElement[]>(`/slides/${slideId}/elements`),
  getElement: (id: string) => json<SlideElement>(`/elements/${id}`),
  createElement: (slideId: string, data: Partial<SlideElement>) =>
    json<SlideElement>(`/slides/${slideId}/elements`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateElement: (id: string, data: Partial<SlideElement>) =>
    json<SlideElement>(`/elements/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteElement: (id: string) =>
    json<void>(`/elements/${id}`, { method: "DELETE" }),

  // Chat Messages
  getMessages: (projectId: string) =>
    json<ChatMessage[]>(`/projects/${projectId}/messages`),
  saveMessage: (projectId: string, msg: Record<string, unknown>) =>
    json<ChatMessage>(`/projects/${projectId}/messages`, {
      method: "POST",
      body: JSON.stringify(msg),
    }),
  clearMessages: (projectId: string) =>
    json<void>(`/projects/${projectId}/messages`, { method: "DELETE" }),
  deleteMessagesAfter: (projectId: string, messageId: string) =>
    json<void>(`/projects/${projectId}/messages/${messageId}/after`, {
      method: "DELETE",
    }),

  // Settings
  getSettings: () => json<Settings>("/settings"),
  updateSettings: (settings: Settings) =>
    json<void>("/settings", { method: "PUT", body: JSON.stringify(settings) }),

  // MCP Servers
  mcpServers: {
    list: () => json<any[]>("/mcp-servers"),
    create: (data: { name: string; command: string; args: string[]; env: Record<string, string> }) =>
      json<any>("/mcp-servers", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Record<string, unknown>) =>
      json<any>(`/mcp-servers/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    delete: (id: string) =>
      json<void>(`/mcp-servers/${id}`, { method: "DELETE" }),
    test: (id: string) =>
      json<{ success: boolean; tools?: string[]; error?: string }>(`/mcp-servers/${id}/test`, { method: "POST" }),
    reconnect: (id: string) =>
      json<{ success: boolean }>(`/mcp-servers/${id}/reconnect`, { method: "POST" }),
    getConfig: () => json<any>("/mcp-servers/config"),
    putConfig: (config: any) =>
      json<any>("/mcp-servers/config", { method: "PUT", body: JSON.stringify(config) }),
  },
};
