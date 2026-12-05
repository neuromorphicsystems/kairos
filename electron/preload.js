const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kairos", {
    showItemInFolder: path => ipcRenderer.invoke("show-item-in-folder", path),
});
