import fs from 'node:fs';
import path from 'node:path';
import type { AITool, ScanResult, ScanSummary } from '@shared/aiTool';
import { scanInstalledApps } from './apps';
import { scanCommands } from './commands';
import { scanDockerContainers } from './docker';
import { DEFAULT_AI_PORTS, scanPorts } from './ports';
import { scanProcesses } from './processes';
import type { ScannerContext } from './types';
import { detectCliAgents } from './tools/cliAgents';
import { detectComfyUI } from './tools/comfyui';
import { detectDesktopApps } from './tools/desktopApps';
import { detectLMStudio } from './tools/lmstudio';
import { detectOllama } from './tools/ollama';
import { detectOpenWebUI } from './tools/openWebUI';
import { detectFooocus, detectStableDiffusion } from './tools/stableDiffusion';

export type ScanAllOptions = {
  scanPaths?: string[];
  customPorts?: number[];
  manualTools?: AITool[];
};

const detectorList = [
  detectOllama,
  detectLMStudio,
  detectOpenWebUI,
  detectComfyUI,
  detectStableDiffusion,
  detectFooocus,
  detectCliAgents,
  detectDesktopApps
];

async function safe<T>(label: string, work: Promise<T>, fallback: T, errors: string[]): Promise<T> {
  try {
    return await work;
  } catch (error) {
    errors.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
    return fallback;
  }
}

function normalizePath(value: string | undefined): string | undefined {
  return value ? path.normalize(value).toLowerCase() : undefined;
}

function refreshManualTool(tool: AITool, context: ScannerContext): AITool {
  const openPorts = (tool.ports ?? []).filter((port) => context.ports.find((result) => result.port === port)?.open);
  const executablePath = normalizePath(tool.executablePath);
  const installPath = normalizePath(tool.installPath ?? (tool.executablePath ? path.dirname(tool.executablePath) : undefined));
  const matchingProcesses = context.processes.filter((processInfo) => {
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

  const executableExists = tool.executablePath ? fs.existsSync(tool.executablePath) : false;
  const status = openPorts.length > 0 || matchingProcesses.length > 0 ? 'online' : executableExists ? 'installed' : tool.ports?.length ? 'offline' : 'unknown';

  return {
    ...tool,
    status,
    processName: matchingProcesses[0]?.name ?? tool.processName,
    installPath: tool.installPath ?? (tool.executablePath ? path.dirname(tool.executablePath) : undefined),
    actions: {
      launch: Boolean(tool.executablePath),
      stop: matchingProcesses.length > 0,
      openWeb: Boolean(tool.urls?.length),
      openFolder: Boolean(tool.installPath || tool.executablePath),
      openTerminal: false
    },
    lastDetectedAt: context.scannedAt,
    source: 'manual'
  };
}

function mergeTools(tools: AITool[]): AITool[] {
  const map = new Map<string, AITool>();
  for (const tool of tools) {
    const existing = map.get(tool.id);
    if (!existing) {
      map.set(tool.id, tool);
      continue;
    }

    map.set(tool.id, {
      ...existing,
      ...tool,
      ports: Array.from(new Set([...(existing.ports ?? []), ...(tool.ports ?? [])])),
      urls: Array.from(new Set([...(existing.urls ?? []), ...(tool.urls ?? [])])),
      models: Array.from(new Set([...(existing.models ?? []), ...(tool.models ?? [])])),
      detection: Array.from(new Set([...(existing.detection ?? []), ...(tool.detection ?? [])])),
      actions: {
        launch: existing.actions.launch || tool.actions.launch,
        stop: existing.actions.stop || tool.actions.stop,
        openWeb: existing.actions.openWeb || tool.actions.openWeb,
        openFolder: existing.actions.openFolder || tool.actions.openFolder,
        openTerminal: existing.actions.openTerminal || tool.actions.openTerminal
      }
    });
  }

  return Array.from(map.values()).sort((a, b) => {
    const statusOrder = { online: 0, installed: 1, offline: 2, unknown: 3, 'not-installed': 4 };
    return statusOrder[a.status] - statusOrder[b.status] || a.name.localeCompare(b.name);
  });
}

function createSummary(tools: AITool[], dockerContainers: ScanResult['dockerContainers']): ScanSummary {
  const modelNames = new Set(tools.flatMap((tool) => tool.models ?? []));
  return {
    totalTools: tools.length,
    onlineTools: tools.filter((tool) => tool.status === 'online').length,
    installedTools: tools.filter((tool) => tool.status === 'installed').length,
    offlineOrUnknownTools: tools.filter((tool) => tool.status === 'offline' || tool.status === 'unknown' || tool.status === 'not-installed').length,
    localModels: modelNames.size,
    dockerContainers: dockerContainers.length
  };
}

export async function scanAll(options: ScanAllOptions = {}): Promise<ScanResult> {
  const started = Date.now();
  const errors: string[] = [];
  const scannedAt = new Date().toISOString();
  const customPorts = options.customPorts ?? [];
  const portsToScan = Array.from(new Set([...DEFAULT_AI_PORTS, ...customPorts]));

  const commands = await safe('命令扫描失败', scanCommands(['ollama', 'python', 'docker', 'git', 'node', 'npm', 'claude', 'codex', 'mimo']), [], errors);
  const dockerAvailable = commands.find((command) => command.name === 'docker')?.available === true;

  const [apps, processes, ports, dockerContainers] = await Promise.all([
    safe('安装路径扫描失败', scanInstalledApps(options.scanPaths ?? []), [], errors),
    safe('进程扫描失败', scanProcesses(), [], errors),
    safe('端口扫描失败', scanPorts(portsToScan), [], errors),
    safe('Docker 扫描失败', scanDockerContainers(dockerAvailable), [], errors)
  ]);

  const context: ScannerContext = {
    apps,
    processes,
    ports,
    commands,
    dockerContainers,
    customPorts,
    scannedAt
  };

  const detectedGroups = await Promise.all(detectorList.map((detector) => safe('工具识别失败', detector(context), [], errors)));
  const autoTools = detectedGroups.flat();
  const manualTools = (options.manualTools ?? []).map((tool) => refreshManualTool(tool, context));
  const tools = mergeTools([...autoTools, ...manualTools]);

  return {
    tools,
    summary: createSummary(tools, dockerContainers),
    scannedAt,
    durationMs: Date.now() - started,
    dockerContainers,
    commandStatus: commands,
    errors
  };
}
