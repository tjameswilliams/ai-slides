import { useEffect, lazy, Suspense } from "react";
import { useStore } from "./store";
import ThumbnailPanel from "./components/thumbnails/ThumbnailPanel";
import SlideCanvas from "./components/canvas/SlideCanvas";
import CanvasToolbar from "./components/canvas/CanvasToolbar";
import PropertiesPanel from "./components/properties/PropertiesPanel";
import ChatPane from "./components/chat/ChatPane";
import SettingsModal from "./components/SettingsModal";

const PresenterView = lazy(() => import("./components/present/PresenterView"));

export default function App() {
  const loadSettings = useStore((s) => s.loadSettings);
  const loadProjects = useStore((s) => s.loadProjects);
  const project = useStore((s) => s.project);
  const createProject = useStore((s) => s.createProject);
  const activePresentation = useStore((s) => s.activePresentation);
  const createPresentation = useStore((s) => s.createPresentation);
  const showSettings = useStore((s) => s.showSettings);
  const showChat = useStore((s) => s.showChat);
  const selectedElementIds = useStore((s) => s.selectedElementIds);
  const presentingSessionCode = useStore((s) => s.presentingSessionCode);

  useEffect(() => {
    loadSettings();
    loadProjects();
  }, []);

  // Auto-create a default project if none exists
  useEffect(() => {
    if (project === null) {
      // loadProjects sets project to first one; if still null after load, projects is empty
      const timer = setTimeout(async () => {
        const state = useStore.getState();
        if (state.projects.length === 0) {
          await createProject("My Slides");
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [project]);

  // Auto-create a default presentation if none exists
  useEffect(() => {
    if (project && activePresentation === null) {
      const timer = setTimeout(async () => {
        const state = useStore.getState();
        if (state.presentations.length === 0) {
          await createPresentation("Untitled Presentation");
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [project, activePresentation]);

  // Show presenter view when in presentation mode
  if (presentingSessionCode) {
    return (
      <Suspense fallback={<div className="fixed inset-0 bg-gray-900" />}>
        <PresenterView />
      </Suspense>
    );
  }

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Left: Slide Thumbnails */}
      <div className="w-56 flex-shrink-0 bg-gray-50 border-r border-gray-200 flex flex-col">
        <ThumbnailPanel />
      </div>

      {/* Center: Canvas Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <CanvasToolbar />
        <div className="flex-1 min-h-0">
          <SlideCanvas />
        </div>
        {/* Properties panel — always reserve space so canvas doesn't shift */}
        <div className="flex-shrink-0 border-t border-gray-200 bg-white overflow-x-auto" style={{ height: 130 }}>
          {selectedElementIds.length > 0 && <PropertiesPanel />}
        </div>
      </div>

      {/* Right: Chat Pane */}
      {showChat && (
        <div className="w-96 flex-shrink-0 border-l border-gray-200 bg-white flex flex-col">
          <ChatPane />
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && <SettingsModal />}
    </div>
  );
}
