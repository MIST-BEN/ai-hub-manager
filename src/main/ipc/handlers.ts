import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import type { OpenDialogOptions, SaveDialogOptions } from 'electron';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AITool, ManualToolInput, ScanSettings, ToolActionResult } from '@shared/aiTool';
import { scanAll } from '../scanner';
import { scanProcesses, type ProcessInfo } from '../scanner/processes';
import { configStore } from '../storage/configStore';

const execFileAsync = promisify(execFile);
const allowedLaunchExtensions = new Set(['.exe', '.bat', '.cmd', '.lnk']);
const dangerousPathPattern = /[\u0000-\u001f<>|?*]/;
const allowedLocalWebHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function normalizePath(value: string | undefined): string | undefined {
  return value ? path.normalize(value).toLowerCase() : undefined;
}

function getOwnerWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
}

function getFolderPath(tool: AITool): string | undefined {
  if (tool.installPath) {
    return tool.installPath;
  }

  if (tool.executablePath && path.isAbsolute(tool.executablePath)) {
    return path.dirname(tool.executablePath);
  }

  return undefined;
}

function getCandidateProcesses(tool: AITool, processes: ProcessInfo[]): ProcessInfo[] {
  const executablePath = normalizePath(tool.executablePath);
  const installPath = normalizePath(getFolderPath(tool));
  const candidates = processes.filter((processInfo) => {
    const processExecutable = normalizePath(processInfo.executablePath);
    const commandLine = processInfo.commandLine?.toLowerCase() ?? '';

    if (executablePath && processExecutable === executablePath) {
      return true;
    }

    if (installPath && commandLine.includes(installPath)) {
      return true;
    }

    return false;
  });

  if (candidates.length > 0) {
    return candidates;
  }

  if (!tool.processName) {
    return [];
  }

  const exactNameMatches = processes.filter((processInfo) => processInfo.name.toLowerCase() === tool.processName?.toLowerCase());
  return exactNameMatches.length === 1 ? exactNameMatches : [];
}

function normalizeLocalWebUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  const withProtocol = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase();
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return null;
    }

    if (!allowedLocalWebHosts.has(host)) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

function isSafeLaunchPath(filePath: string | undefined): filePath is string {
  if (!filePath || dangerousPathPattern.test(filePath) || !path.isAbsolute(filePath)) {
    return false;
  }

  const extension = path.extname(filePath).toLowerCase();
  return allowedLaunchExtensions.has(extension) && fs.existsSync(filePath);
}

function getSafeLaunchArgs(args: string[] | undefined): string[] {
  return (args ?? []).filter((arg) => !/[\u0000-\u001f<>|&;`$]/.test(arg));
}

async function launchTool(tool: AITool): Promise<ToolActionResult> {
  const launchCommand = tool.launchCommand;
  const executablePath = launchCommand?.command ?? tool.executablePath;
  if (!isSafeLaunchPath(executablePath)) {
    return {
      ok: false,
      message: '没有可安全启动的本地可执行文件路径。'
    };
  }

  const extension = path.extname(executablePath).toLowerCase();
  if (extension === '.lnk' || extension === '.bat' || extension === '.cmd') {
    const errorMessage = await shell.openPath(executablePath);
    return errorMessage
      ? { ok: false, message: errorMessage }
      : {
          ok: true,
          message: `已尝试启动 ${tool.name}。`
        };
  }

  try {
    const child = spawn(executablePath, getSafeLaunchArgs(launchCommand?.args), {
      cwd: launchCommand?.cwd ?? getFolderPath(tool),
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    });
    child.unref();

    return {
      ok: true,
      message: `已尝试启动 ${tool.name}。`
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error)
    };
  }
}

async function stopTool(tool: AITool): Promise<ToolActionResult> {
  const processes = await scanProcesses();
  const candidates = getCandidateProcesses(tool, processes);
  if (candidates.length === 0) {
    return {
      ok: false,
      message: '没有找到可安全匹配的相关进程，因此未执行停止操作。'
    };
  }

  const affectedProcessIds: number[] = [];
  for (const processInfo of candidates) {
    await execFileAsync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `Stop-Process -Id ${processInfo.pid} -ErrorAction Stop`], {
      timeout: 5000,
      windowsHide: true
    });
    affectedProcessIds.push(processInfo.pid);
  }

  return {
    ok: true,
    message: `已停止 ${affectedProcessIds.length} 个相关进程。`,
    affectedProcessIds
  };
}

export function registerIpcHandlers(): void {
  ipcMain.handle('scan:all', async () => {
    const config = await configStore.load();
    const result = await scanAll({
      scanPaths: config.settings.scanPaths,
      customPorts: config.settings.customPorts,
      manualTools: config.manualTools
    });
    await configStore.updateLastScan(result);
    return result;
  });

  ipcMain.handle('config:get', async () => configStore.load());

  ipcMain.handle('config:updateSettings', async (_event, settings: Partial<ScanSettings>) => configStore.updateSettings(settings));

  ipcMain.handle('manual:add', async (_event, input: ManualToolInput) => configStore.addManualTool(input));

  ipcMain.handle('manual:update', async (_event, tool: AITool) => configStore.updateManualTool(tool));

  ipcMain.handle('manual:remove', async (_event, toolId: string) => configStore.removeManualTool(toolId));

  ipcMain.handle('tool:launch', async (_event, tool: AITool) => launchTool(tool));

  ipcMain.handle('tool:stop', async (_event, tool: AITool) => stopTool(tool));

  ipcMain.handle('tool:openWeb', async (_event, url: string): Promise<ToolActionResult> => {
    const safeUrl = normalizeLocalWebUrl(url);
    if (!safeUrl) {
      return { ok: false, message: '只允许打开 localhost 或 127.0.0.1 的 http/https 地址。' };
    }

    try {
      await shell.openExternal(safeUrl);
      return { ok: true, message: '已打开网页控制台。' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  });

  ipcMain.handle('tool:openFolder', async (_event, tool: AITool): Promise<ToolActionResult> => {
    const folderPath = getFolderPath(tool);
    if (!folderPath || !path.isAbsolute(folderPath)) {
      return { ok: false, message: '没有可打开的本地目录。' };
    }

    const errorMessage = await shell.openPath(folderPath);
    return errorMessage ? { ok: false, message: errorMessage } : { ok: true, message: '已打开目录。' };
  });

  ipcMain.handle('config:export', async (): Promise<ToolActionResult> => {
    const owner = getOwnerWindow();
    const options: SaveDialogOptions = {
      title: '导出 AI Hub Manager 配置',
      defaultPath: 'ai-hub-manager-config.json',
      filters: [{ name: 'JSON 配置', extensions: ['json'] }]
    };
    const result = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options);

    if (result.canceled || !result.filePath) {
      return { ok: false, message: '已取消导出。' };
    }

    await configStore.exportTo(result.filePath);
    return { ok: true, message: `已导出到 ${result.filePath}` };
  });

  ipcMain.handle('config:import', async (): Promise<ToolActionResult> => {
    const owner = getOwnerWindow();
    const options: OpenDialogOptions = {
      title: '导入 AI Hub Manager 配置',
      filters: [{ name: 'JSON 配置', extensions: ['json'] }],
      properties: ['openFile']
    };
    const result = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);

    if (result.canceled || !result.filePaths[0]) {
      return { ok: false, message: '已取消导入。' };
    }

    await configStore.importFrom(result.filePaths[0]);
    return { ok: true, message: '配置已导入。' };
  });
}
