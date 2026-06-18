import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type { AITool, ManualToolInput, ModelScanDirectoryResult, ScanSettings } from '@shared/aiTool';

const api = {
  scanAll: () => ipcRenderer.invoke('scan:all'),
  getConfig: () => ipcRenderer.invoke('config:get'),
  updateSettings: (settings: Partial<ScanSettings>) => ipcRenderer.invoke('config:updateSettings', settings),
  addManualTool: (input: ManualToolInput) => ipcRenderer.invoke('manual:add', input),
  updateManualTool: (tool: AITool) => ipcRenderer.invoke('manual:update', tool),
  removeManualTool: (toolId: string) => ipcRenderer.invoke('manual:remove', toolId),
  launchTool: (tool: AITool) => ipcRenderer.invoke('tool:launch', tool),
  stopTool: (tool: AITool) => ipcRenderer.invoke('tool:stop', tool),
  openTerminal: (tool: AITool) => ipcRenderer.invoke('tool:openTerminal', tool),
  openWeb: (url: string) => ipcRenderer.invoke('tool:openWeb', url),
  openFolder: (tool: AITool) => ipcRenderer.invoke('tool:openFolder', tool),
  scanModels: (tools: AITool[]) => ipcRenderer.invoke('models:scan', tools),
  onModelScanProgress: (callback: (result: ModelScanDirectoryResult) => void) => {
    const listener = (_event: IpcRendererEvent, result: ModelScanDirectoryResult) => callback(result);
    ipcRenderer.on('models:scanProgress', listener);
    return () => {
      ipcRenderer.removeListener('models:scanProgress', listener);
    };
  },
  exportConfig: () => ipcRenderer.invoke('config:export'),
  importConfig: () => ipcRenderer.invoke('config:import')
};

contextBridge.exposeInMainWorld('aiHub', api);

export type AiHubApi = typeof api;
