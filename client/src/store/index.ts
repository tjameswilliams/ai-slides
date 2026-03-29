import { create } from "zustand";
import { api } from "../api/client";
import type {
  Project,
  Presentation,
  Slide,
  SlideElement,
  ChatMessage,
  ContextStatus,
  Settings,
} from "../types";

interface AppState {
  // Projects
  projects: Project[];
  project: Project | null;
  loadProjects: () => Promise<void>;
  loadProject: (id: string) => Promise<void>;
  createProject: (name: string) => Promise<Project>;
  setProject: (project: Project | null) => void;

  // Presentations
  presentations: Presentation[];
  activePresentation: Presentation | null;
  loadPresentations: () => Promise<void>;
  setActivePresentation: (p: Presentation | null) => Promise<void>;
  createPresentation: (title: string) => Promise<Presentation>;
  updatePresentation: (id: string, data: Partial<Presentation>) => Promise<void>;
  deletePresentation: (id: string) => Promise<void>;

  // Slides
  slides: Slide[];
  activeSlideId: string | null;
  loadSlides: () => Promise<void>;
  setActiveSlide: (id: string | null) => void;
  createSlide: (order?: number) => Promise<Slide>;
  updateSlide: (id: string, data: Partial<Slide>) => Promise<void>;
  deleteSlide: (id: string) => Promise<void>;
  reorderSlide: (id: string, newOrder: number) => Promise<void>;

  // Elements
  elements: SlideElement[];
  selectedElementIds: string[];
  slideElementsMap: Record<string, SlideElement[]>;
  loadElements: () => Promise<void>;
  loadAllElements: () => Promise<void>;
  selectElement: (id: string, multi?: boolean) => void;
  deselectAll: () => void;
  createElement: (data: Partial<SlideElement>) => Promise<SlideElement>;
  updateElement: (id: string, data: Partial<SlideElement>) => Promise<void>;
  deleteElement: (id: string) => Promise<void>;
  selectElements: (ids: string[]) => void;
  duplicateSlide: (slideId: string) => Promise<void>;

  // Z-index
  bringToFront: (ids: string[]) => Promise<void>;
  sendToBack: (ids: string[]) => Promise<void>;
  moveUp: (ids: string[]) => Promise<void>;
  moveDown: (ids: string[]) => Promise<void>;

  // Clipboard
  clipboard: SlideElement[] | null;
  copyElements: () => void;
  pasteElements: () => Promise<void>;

  // Canvas state
  zoom: number;
  showGrid: boolean;
  setZoom: (zoom: number) => void;
  toggleGrid: () => void;

  // Chat
  messages: ChatMessage[];
  isStreaming: boolean;
  contextStatus: ContextStatus | null;
  isSummarizing: boolean;
  showChat: boolean;
  loadMessages: () => Promise<void>;
  clearMessages: () => Promise<void>;
  setIsStreaming: (v: boolean) => void;
  setContextStatus: (cs: ContextStatus | null) => void;
  setIsSummarizing: (v: boolean) => void;
  addMessage: (msg: ChatMessage) => void;
  updateLastAssistantMessage: (update: Partial<ChatMessage>) => void;
  toggleChat: () => void;

  // Settings
  settings: Settings;
  showSettings: boolean;
  loadSettings: () => Promise<void>;
  updateSettings: (settings: Settings) => Promise<void>;
  setShowSettings: (v: boolean) => void;

  // Presentation mode
  presentingSessionCode: string | null;
  startPresenting: (sessionCode: string) => void;
  stopPresenting: () => void;
}

export const useStore = create<AppState>((set, get) => ({
  // ── Projects ──
  projects: [],
  project: null,

  loadProjects: async () => {
    const projects = await api.getProjects();
    set({ projects });
    if (projects.length > 0 && !get().project) {
      // Priority: URL hash > localStorage > first project
      const hashId = window.location.hash.replace("#/project/", "");
      const storedId = localStorage.getItem("ai-slides-project-id");
      const targetId = (hashId && projects.find((p) => p.id === hashId))
        ? hashId
        : (storedId && projects.find((p) => p.id === storedId))
          ? storedId
          : projects[0].id;
      await get().loadProject(targetId);
    }
  },

  loadProject: async (id: string) => {
    const project = await api.getProject(id);
    set({ project, activePresentation: null, slides: [], elements: [], slideElementsMap: {}, messages: [] });
    // Persist project ID
    window.location.hash = `#/project/${id}`;
    localStorage.setItem("ai-slides-project-id", id);
    await get().loadPresentations();
    await get().loadMessages();
  },

  createProject: async (name: string) => {
    const project = await api.createProject(name);
    set((s) => ({ projects: [...s.projects, project], project }));
    window.location.hash = `#/project/${project.id}`;
    localStorage.setItem("ai-slides-project-id", project.id);
    await get().loadPresentations();
    return project;
  },

  setProject: (project) => set({ project }),

  // ── Presentations ──
  presentations: [],
  activePresentation: null,

  loadPresentations: async () => {
    const proj = get().project;
    if (!proj) return;
    const presentations = await api.getPresentations(proj.id);
    set({ presentations });
    if (presentations.length > 0 && !get().activePresentation) {
      await get().setActivePresentation(presentations[0]);
    } else if (presentations.length === 0) {
      set({ activePresentation: null, slides: [], elements: [] });
    }
  },

  setActivePresentation: async (p) => {
    set({ activePresentation: p, activeSlideId: null, elements: [], selectedElementIds: [] });
    if (p) {
      await get().loadSlides();
    }
  },

  createPresentation: async (title: string) => {
    const proj = get().project;
    if (!proj) throw new Error("No project selected");
    const presentation = await api.createPresentation(proj.id, title);
    set((s) => ({ presentations: [...s.presentations, presentation] }));
    await get().setActivePresentation(presentation);
    return presentation;
  },

  updatePresentation: async (id, data) => {
    await api.updatePresentation(id, data);
    set((s) => ({
      presentations: s.presentations.map((p) => (p.id === id ? { ...p, ...data } : p)),
      activePresentation: s.activePresentation?.id === id ? { ...s.activePresentation, ...data } as Presentation : s.activePresentation,
    }));
  },

  deletePresentation: async (id) => {
    await api.deletePresentation(id);
    const remaining = get().presentations.filter((p) => p.id !== id);
    set({ presentations: remaining });
    if (get().activePresentation?.id === id) {
      await get().setActivePresentation(remaining[0] || null);
    }
  },

  // ── Slides ──
  slides: [],
  activeSlideId: null,

  loadSlides: async () => {
    const pres = get().activePresentation;
    if (!pres) return;
    const slides = await api.getSlides(pres.id);
    set({ slides });

    // Load all elements for thumbnail previews (single request)
    get().loadAllElements().catch(() => {});

    if (slides.length > 0) {
      const currentId = get().activeSlideId;
      if (!currentId || !slides.find((s) => s.id === currentId)) {
        set({ activeSlideId: slides[0].id });
        await get().loadElements();
      }
    } else {
      set({ activeSlideId: null, elements: [], slideElementsMap: {} });
    }
  },

  setActiveSlide: (id) => {
    set({ activeSlideId: id, selectedElementIds: [] });
    if (id) get().loadElements();
  },

  createSlide: async (order?: number) => {
    const pres = get().activePresentation;
    if (!pres) throw new Error("No presentation selected");
    const slide = await api.createSlide(pres.id, order ?? get().slides.length);
    await get().loadSlides();
    set({ activeSlideId: slide.id });
    await get().loadElements();
    return slide;
  },

  updateSlide: async (id, data) => {
    await api.updateSlide(id, data);
    set((s) => ({
      slides: s.slides.map((sl) => (sl.id === id ? { ...sl, ...data } : sl)),
    }));
  },

  deleteSlide: async (id) => {
    await api.deleteSlide(id);
    await get().loadSlides();
  },

  reorderSlide: async (id, newOrder) => {
    await api.reorderSlide(id, newOrder);
    await get().loadSlides();
  },

  // ── Elements ──
  elements: [],
  selectedElementIds: [],
  slideElementsMap: {},

  loadElements: async () => {
    const slideId = get().activeSlideId;
    if (!slideId) return;
    const elements = await api.getElements(slideId);
    set((s) => ({
      elements,
      // Also update the map for this slide so thumbnails stay in sync
      slideElementsMap: { ...s.slideElementsMap, [slideId]: elements },
    }));
  },

  loadAllElements: async () => {
    const pres = get().activePresentation;
    if (!pres) return;
    const map = await api.getAllElements(pres.id);
    set({ slideElementsMap: map });
  },

  selectElement: (id, multi = false) => {
    set((s) => ({
      selectedElementIds: multi
        ? s.selectedElementIds.includes(id)
          ? s.selectedElementIds.filter((eid) => eid !== id)
          : [...s.selectedElementIds, id]
        : [id],
    }));
  },

  deselectAll: () => set({ selectedElementIds: [] }),

  createElement: async (data) => {
    const slideId = get().activeSlideId;
    if (!slideId) throw new Error("No slide selected");
    const element = await api.createElement(slideId, data);
    set((s) => ({ elements: [...s.elements, element] }));
    return element;
  },

  updateElement: async (id, data) => {
    await api.updateElement(id, data);
    set((s) => ({
      elements: s.elements.map((el) => (el.id === id ? { ...el, ...data } : el)),
    }));
  },

  deleteElement: async (id) => {
    await api.deleteElement(id);
    set((s) => ({
      elements: s.elements.filter((el) => el.id !== id),
      selectedElementIds: s.selectedElementIds.filter((eid) => eid !== id),
    }));
  },

  selectElements: (ids) => set({ selectedElementIds: ids }),

  duplicateSlide: async (slideId) => {
    const pres = get().activePresentation;
    if (!pres) return;
    const sourceSlide = get().slides.find((s) => s.id === slideId);
    if (!sourceSlide) return;
    const sourceElements = get().slideElementsMap[slideId] || [];
    const newSlide = await api.createSlide(pres.id, sourceSlide.order + 1);
    for (const el of sourceElements) {
      await api.createElement(newSlide.id, {
        type: el.type, x: el.x, y: el.y, width: el.width, height: el.height,
        rotation: el.rotation, zIndex: el.zIndex, content: el.content,
        styleJson: el.styleJson, chartDataJson: el.chartDataJson,
      });
    }
    await get().loadSlides();
    set({ activeSlideId: newSlide.id });
    await get().loadElements();
  },

  // ── Z-index ──
  bringToFront: async (ids) => {
    const maxZ = Math.max(...get().elements.map((el) => el.zIndex), 0);
    for (let i = 0; i < ids.length; i++) {
      await get().updateElement(ids[i], { zIndex: maxZ + 1 + i });
    }
  },

  sendToBack: async (ids) => {
    const minZ = Math.min(...get().elements.map((el) => el.zIndex), 0);
    for (let i = 0; i < ids.length; i++) {
      await get().updateElement(ids[i], { zIndex: minZ - ids.length + i });
    }
  },

  moveUp: async (ids) => {
    for (const id of ids) {
      const el = get().elements.find((e) => e.id === id);
      if (el) await get().updateElement(id, { zIndex: el.zIndex + 1 });
    }
  },

  moveDown: async (ids) => {
    for (const id of ids) {
      const el = get().elements.find((e) => e.id === id);
      if (el) await get().updateElement(id, { zIndex: el.zIndex - 1 });
    }
  },

  // ── Clipboard ──
  clipboard: null,
  copyElements: () => {
    const { elements, selectedElementIds } = get();
    const selected = elements.filter((el) => selectedElementIds.includes(el.id));
    set({ clipboard: selected });
  },

  pasteElements: async () => {
    const { clipboard } = get();
    if (!clipboard) return;
    for (const el of clipboard) {
      await get().createElement({
        type: el.type,
        x: el.x + 20,
        y: el.y + 20,
        width: el.width,
        height: el.height,
        rotation: el.rotation,
        content: el.content,
        styleJson: el.styleJson,
        chartDataJson: el.chartDataJson,
      });
    }
  },

  // ── Canvas ──
  zoom: 1,
  showGrid: false,
  setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(4, zoom)) }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),

  // ── Chat ──
  messages: [],
  isStreaming: false,
  contextStatus: null,
  isSummarizing: false,
  showChat: true,

  loadMessages: async () => {
    const proj = get().project;
    if (!proj) return;
    const messages = await api.getMessages(proj.id);
    set({ messages });
  },

  clearMessages: async () => {
    const proj = get().project;
    if (!proj) return;
    await api.clearMessages(proj.id);
    set({ messages: [] });
  },

  setIsStreaming: (v) => set({ isStreaming: v }),
  setContextStatus: (cs) => set({ contextStatus: cs }),
  setIsSummarizing: (v) => set({ isSummarizing: v }),

  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),

  updateLastAssistantMessage: (update) =>
    set((s) => {
      const msgs = [...s.messages];
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === "assistant") {
          msgs[i] = { ...msgs[i], ...update };
          break;
        }
      }
      return { messages: msgs };
    }),

  toggleChat: () => set((s) => ({ showChat: !s.showChat, zoom: 1 })),

  // ── Settings ──
  settings: {},
  showSettings: false,

  loadSettings: async () => {
    const settings = await api.getSettings();
    set({ settings });
  },

  updateSettings: async (newSettings) => {
    await api.updateSettings(newSettings);
    set((s) => ({ settings: { ...s.settings, ...newSettings } }));
  },

  setShowSettings: (v) => set({ showSettings: v }),

  // ── Presentation mode ──
  presentingSessionCode: null,
  startPresenting: (sessionCode) => set({ presentingSessionCode: sessionCode }),
  stopPresenting: () => set({ presentingSessionCode: null }),
}));
