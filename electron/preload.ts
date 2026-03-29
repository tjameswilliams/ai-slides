// Preload — context bridge for renderer process
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  isElectron: true,
  // Presentation mode
  getDisplays: () => ipcRenderer.invoke("present:get-displays"),
  startPresentation: (opts: { sessionCode: string; displayId: number }) =>
    ipcRenderer.invoke("present:start", opts),
  stopPresentation: () => ipcRenderer.invoke("present:stop"),
  getLanUrl: () => ipcRenderer.invoke("get-lan-url"),
});
