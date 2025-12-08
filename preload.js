const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    analyzeChat: (folderPath) => ipcRenderer.invoke('analyze-chat', folderPath),
    getSettings: () => ipcRenderer.invoke('get-settings'),
    saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
    getDefaultSettings: () => ipcRenderer.invoke('get-default-settings')
});
