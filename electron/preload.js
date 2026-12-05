const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kairos", {
    openDirectory: path => ipcRenderer.invoke("open-directory", path),
});
