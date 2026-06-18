import path from 'node:path';
import type { AITool, AIToolCategory, AIToolKind, AIToolStatus } from '@shared/aiTool';
import type { DetectedApp } from '../apps';
import type { ProcessInfo } from '../processes';

export async function fetchJson<T>(url: string, timeoutMs = 1200): Promise<{ ok: boolean; status?: number; data?: T; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal
    });

    const contentType = response.headers.get('content-type') ?? '';
    const data = contentType.includes('application/json') ? ((await response.json()) as T) : undefined;
    return {
      ok: response.ok,
      status: response.status,
      data
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function dirnameIfPath(value: string | undefined): string | undefined {
  if (!value || !path.isAbsolute(value)) {
    return undefined;
  }

  return path.dirname(value);
}

export function firstExecutable(apps: DetectedApp[]): string | undefined {
  return apps.find((app) => app.executablePath)?.executablePath;
}

export function firstInstallPath(apps: DetectedApp[]): string | undefined {
  return apps.find((app) => app.installPath)?.installPath;
}

export function hasAnySignal(...signals: Array<unknown[] | string | boolean | undefined>): boolean {
  return signals.some((signal) => {
    if (Array.isArray(signal)) {
      return signal.length > 0;
    }

    return Boolean(signal);
  });
}

export function createTool(input: {
  id: string;
  name: string;
  category: AIToolCategory;
  status: AIToolStatus;
  kind?: AIToolKind;
  scannedAt: string;
  installPath?: string;
  executablePath?: string;
  configPath?: string;
  processName?: string;
  ports?: number[];
  urls?: string[];
  documentationUrl?: string;
  version?: string;
  models?: string[];
  actions?: Partial<AITool['actions']>;
  notes?: string;
  dockerContainers?: string[];
  detection?: string[];
  launchCommand?: AITool['launchCommand'];
}): AITool {
  return {
    id: input.id,
    name: input.name,
    category: input.category,
    status: input.status,
    kind: input.kind,
    installPath: input.installPath,
    executablePath: input.executablePath,
    configPath: input.configPath,
    processName: input.processName,
    ports: input.ports,
    urls: input.urls,
    documentationUrl: input.documentationUrl,
    version: input.version,
    models: input.models,
    source: 'auto',
    actions: {
      launch: Boolean(input.actions?.launch),
      stop: Boolean(input.actions?.stop),
      openWeb: Boolean(input.actions?.openWeb),
      openFolder: Boolean(input.actions?.openFolder),
      openTerminal: Boolean(input.actions?.openTerminal)
    },
    lastDetectedAt: input.scannedAt,
    notes: input.notes,
    dockerContainers: input.dockerContainers,
    detection: input.detection,
    launchCommand: input.launchCommand
  };
}

export function processDisplayName(processes: ProcessInfo[], fallback?: string): string | undefined {
  return processes[0]?.name ?? fallback;
}

export function commandContains(processInfo: ProcessInfo, terms: string[]): boolean {
  const haystack = `${processInfo.name} ${processInfo.executablePath ?? ''} ${processInfo.commandLine ?? ''}`.toLowerCase();
  return terms.some((term) => haystack.includes(term.toLowerCase()));
}

export function extractDirectoryFromCommand(commandLine: string | undefined, marker: string): string | undefined {
  if (!commandLine) {
    return undefined;
  }

  const lower = commandLine.toLowerCase();
  const markerIndex = lower.indexOf(marker.toLowerCase());
  if (markerIndex < 0) {
    return undefined;
  }

  const beforeMarker = commandLine.slice(0, markerIndex + marker.length);
  const match = beforeMarker.match(/[A-Za-z]:\\[^"<>|?*\r\n]+$/);
  return match?.[0];
}
