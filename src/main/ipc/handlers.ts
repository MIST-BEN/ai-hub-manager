import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import type { OpenDialogOptions, SaveDialogOptions } from 'electron';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AITool, ManualToolInput, ScanSettings, ToolActionResult } from '@shared/aiTool';
import { scanAll } from '../scanner';
import { scanLocalModels } from '../scanner/models';
import { scanProcesses, type ProcessInfo } from '../scanner/processes';
import { getCliAgentCommand } from '../scanner/tools/cliAgents';
import { configStore } from '../storage/configStore';

const execFileAsync = promisify(execFile);
const windowsLaunchExtensions = new Set(['.exe', '.bat', '.cmd', '.lnk']);
const shellOpenExtensions = new Set(['.lnk', '.bat', '.cmd', '.app']);
const dangerousWindowsPathPattern = /[\u0000-\u001f<>|?*]/;
const dangerousUnixPathPattern = /[\u0000-\u001f]/;
const allowedLocalWebHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function normalizePath(value: string | undefined): string | undefined {
  return value ? path.normalize(value).toLowerCase() : undefined;
}

function getOwnerWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
}

function getFolderPath(tool: AITool): string | undefined {
  if (tool.configPath && path.isAbsolute(tool.configPath)) {
    try {
      return fs.statSync(tool.configPath).isDirectory() ? tool.configPath : path.dirname(tool.configPath);
    } catch {
      // Fall through to install and executable paths.
    }
  }

  if (tool.installPath) {
    return path.extname(tool.installPath).toLowerCase() === '.app' ? path.dirname(tool.installPath) : tool.installPath;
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

function hasDangerousPathChars(filePath: string): boolean {
  return process.platform === 'win32' ? dangerousWindowsPathPattern.test(filePath) : dangerousUnixPathPattern.test(filePath);
}

function isSafeLaunchPath(filePath: string | undefined): filePath is string {
  if (!filePath || hasDangerousPathChars(filePath) || !path.isAbsolute(filePath)) {
    return false;
  }

  try {
    const stats = fs.statSync(filePath);
    const extension = path.extname(filePath).toLowerCase();

    if (process.platform === 'win32') {
      return stats.isFile() && windowsLaunchExtensions.has(extension);
    }

    if (process.platform === 'darwin' && extension === '.app') {
      return stats.isDirectory();
    }

    if (!stats.isFile()) {
      return false;
    }

    if (process.platform === 'linux') {
      return (stats.mode & 0o111) !== 0;
    }

    return true;
  } catch {
    return false;
  }
}

function getSafeLaunchArgs(args: string[] | undefined): string[] {
  return (args ?? []).filter((arg) => !/[\u0000-\u001f<>|&;`$]/.test(arg));
}

function getSafeCwd(cwd: string | undefined): string | undefined {
  if (!cwd || hasDangerousPathChars(cwd) || !path.isAbsolute(cwd)) {
    return undefined;
  }

  try {
    return fs.statSync(cwd).isDirectory() ? cwd : undefined;
  } catch {
    return undefined;
  }
}

async function launchTool(tool: AITool): Promise<ToolActionResult> {
  const launchCommand = tool.launchCommand;
  const executablePath = launchCommand?.command ?? tool.executablePath;
  if (!isSafeLaunchPath(executablePath)) {
    return {
      ok: false,
      message: 'No safe local executable path was found for this tool.'
    };
  }

  const extension = path.extname(executablePath).toLowerCase();
  if (shellOpenExtensions.has(extension)) {
    const errorMessage = await shell.openPath(executablePath);
    return errorMessage
      ? { ok: false, message: errorMessage }
      : {
          ok: true,
          message: `Started ${tool.name}.`
        };
  }

  try {
    const child = spawn(executablePath, getSafeLaunchArgs(launchCommand?.args), {
      cwd: getSafeCwd(launchCommand?.cwd) ?? getSafeCwd(getFolderPath(tool)),
      detached: true,
      stdio: 'ignore',
      windowsHide: process.platform === 'win32'
    });
    child.unref();

    return {
      ok: true,
      message: `Started ${tool.name}.`
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error)
    };
  }
}

async function stopProcessByPid(pid: number): Promise<void> {
  if (process.platform === 'win32') {
    await execFileAsync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `Stop-Process -Id ${pid} -ErrorAction Stop`], {
      timeout: 5000,
      windowsHide: true
    });
    return;
  }

  process.kill(pid, 'SIGTERM');
}

async function stopTool(tool: AITool): Promise<ToolActionResult> {
  const processes = await scanProcesses();
  const candidates = getCandidateProcesses(tool, processes);
  if (candidates.length === 0) {
    return {
      ok: false,
      message: 'No safely matched related process was found, so nothing was stopped.'
    };
  }

  const affectedProcessIds: number[] = [];
  const errors: string[] = [];
  for (const processInfo of candidates) {
    try {
      await stopProcessByPid(processInfo.pid);
      affectedProcessIds.push(processInfo.pid);
    } catch (error) {
      errors.push(`${processInfo.pid}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  if (affectedProcessIds.length === 0) {
    return {
      ok: false,
      message: errors.length > 0 ? `Failed to stop matched processes: ${errors.join('; ')}` : 'No process was stopped.'
    };
  }

  return {
    ok: true,
    message: `Stopped ${affectedProcessIds.length} related process(es).`,
    affectedProcessIds
  };
}

function getTerminalCwd(): string | undefined {
  return getSafeCwd(process.env.USERPROFILE || process.env.HOME);
}

function detachChild(child: ChildProcess): void {
  child.once('error', () => undefined);
  child.unref();
}

async function openTerminalForTool(tool: AITool): Promise<ToolActionResult> {
  const command = getCliAgentCommand(tool.id);
  if (!command) {
    return {
      ok: false,
      message: 'This tool is not a known CLI programming agent.'
    };
  }

  const cwd = getTerminalCwd();
  try {
    if (process.platform === 'win32') {
      const child = spawn('powershell.exe', ['-NoExit', '-NoProfile'], {
        cwd,
        detached: true,
        stdio: 'ignore',
        windowsHide: false
      });
      detachChild(child);
      return { ok: true, message: `Opened a terminal. Run "${command} --help" to use ${tool.name}.` };
    }

    if (process.platform === 'darwin') {
      const args = cwd ? ['-a', 'Terminal', cwd] : ['-a', 'Terminal'];
      const child = spawn('open', args, { detached: true, stdio: 'ignore' });
      detachChild(child);
      return { ok: true, message: `Opened a terminal. Run "${command} --help" to use ${tool.name}.` };
    }

    const child = spawn('x-terminal-emulator', [], {
      cwd,
      detached: true,
      stdio: 'ignore'
    });
    detachChild(child);
    return { ok: true, message: `Opened a terminal. Run "${command} --help" to use ${tool.name}.` };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error)
    };
  }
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

  ipcMain.handle('tool:openTerminal', async (_event, tool: AITool) => openTerminalForTool(tool));

  ipcMain.handle('tool:openWeb', async (_event, url: string): Promise<ToolActionResult> => {
    const safeUrl = normalizeLocalWebUrl(url);
    if (!safeUrl) {
      return { ok: false, message: 'Only local http/https URLs on localhost, 127.0.0.1, or ::1 can be opened.' };
    }

    try {
      await shell.openExternal(safeUrl);
      return { ok: true, message: 'Opened web console.' };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  });

  ipcMain.handle('tool:openFolder', async (_event, tool: AITool): Promise<ToolActionResult> => {
    const folderPath = getFolderPath(tool);
    if (!folderPath || !path.isAbsolute(folderPath) || !fs.existsSync(folderPath)) {
      return { ok: false, message: 'No local folder is available for this tool.' };
    }

    const errorMessage = await shell.openPath(folderPath);
    return errorMessage ? { ok: false, message: errorMessage } : { ok: true, message: 'Opened folder.' };
  });

  ipcMain.handle('models:scan', async (event, tools: AITool[] = []) => {
    return scanLocalModels(tools, (progress) => {
      event.sender.send('models:scanProgress', progress);
    });
  });

  ipcMain.handle('config:export', async (): Promise<ToolActionResult> => {
    const owner = getOwnerWindow();
    const options: SaveDialogOptions = {
      title: 'Export AI Hub Manager config',
      defaultPath: 'ai-hub-manager-config.json',
      filters: [{ name: 'JSON config', extensions: ['json'] }]
    };
    const result = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options);

    if (result.canceled || !result.filePath) {
      return { ok: false, message: 'Export canceled.' };
    }

    await configStore.exportTo(result.filePath);
    return { ok: true, message: `Exported to ${result.filePath}` };
  });

  ipcMain.handle('config:import', async (): Promise<ToolActionResult> => {
    const owner = getOwnerWindow();
    const options: OpenDialogOptions = {
      title: 'Import AI Hub Manager config',
      filters: [{ name: 'JSON config', extensions: ['json'] }],
      properties: ['openFile']
    };
    const result = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);

    if (result.canceled || !result.filePaths[0]) {
      return { ok: false, message: 'Import canceled.' };
    }

    await configStore.importFrom(result.filePaths[0]);
    return { ok: true, message: 'Config imported.' };
  });
}
