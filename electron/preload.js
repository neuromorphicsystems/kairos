const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kairos", {
    openPath: path => ipcRenderer.invoke("open-path", path),
});
