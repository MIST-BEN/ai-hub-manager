import path from 'node:path';
import { findAppsByKey } from '../apps';
import { isKnownPortOpen } from '../ports';
import { findProcesses } from '../processes';
import type { ScannerContext } from '../types';
import { createTool, dirnameIfPath, fetchJson, firstExecutable, firstInstallPath, hasAnySignal, processDisplayName } from './helpers';

type OllamaTagsResponse = {
  models?: Array<{ name?: string }>;
};

export async function detectOllama(context: ScannerContext) {
  const apps = findAppsByKey(context.apps, 'ollama');
  const processes = findProcesses(context.processes, {
    nameIncludes: ['ollama'],
    commandIncludes: ['ollama']
  });
  const command = context.commands.find((item) => item.name === 'ollama');
  const serviceOnline = isKnownPortOpen(context.ports, 11434);

  if (!hasAnySignal(apps, processes, command?.available, serviceOnline)) {
    return [];
  }

  let models: string[] = [];
  if (serviceOnline) {
    const tags = await fetchJson<OllamaTagsResponse>('http://localhost:11434/api/tags', 1500);
    models =
      tags.data?.models
        ?.map((model) => model.name)
        .filter((name): name is string => Boolean(name))
        .sort((a, b) => a.localeCompare(b)) ?? [];
  }

  const executablePath = firstExecutable(apps) ?? command?.path;
  const installPath = firstInstallPath(apps) ?? dirnameIfPath(command?.path);
  const detection = [
    command?.available ? '命令可用' : undefined,
    processes.length > 0 ? `进程 ${processes.length} 个` : undefined,
    serviceOnline ? '11434 服务在线' : undefined,
    apps.length > 0 ? '发现安装路径' : undefined
  ].filter((item): item is string => Boolean(item));

  return [
    createTool({
      id: 'ollama',
      name: 'Ollama',
      category: 'LLM',
      status: serviceOnline ? 'online' : 'installed',
      scannedAt: context.scannedAt,
      installPath,
      executablePath,
      processName: processDisplayName(processes, 'ollama.exe'),
      ports: [11434],
      urls: ['http://localhost:11434'],
      version: command?.version,
      models,
      detection,
      actions: {
        launch: Boolean(executablePath),
        stop: processes.length > 0,
        openWeb: serviceOnline,
        openFolder: Boolean(installPath)
      },
      launchCommand: executablePath
        ? {
            command: executablePath,
            args: path.basename(executablePath).toLowerCase().startsWith('ollama') && !executablePath.toLowerCase().endsWith('.app') ? ['serve'] : []
          }
        : undefined
    })
  ];
}
