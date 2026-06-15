import { findAppsByKey } from '../apps';
import { isKnownPortOpen } from '../ports';
import { findProcesses } from '../processes';
import type { ScannerContext } from '../types';
import { createTool, fetchJson, firstExecutable, firstInstallPath, hasAnySignal, processDisplayName } from './helpers';

type OpenAIModelsResponse = {
  data?: Array<{ id?: string }>;
};

export async function detectLMStudio(context: ScannerContext) {
  const apps = findAppsByKey(context.apps, 'lmstudio');
  const processes = findProcesses(context.processes, {
    nameIncludes: ['lm studio'],
    commandIncludes: ['lm studio', 'lm-studio']
  });
  const portOpen = isKnownPortOpen(context.ports, 1234);

  let apiOnline = false;
  let models: string[] = [];
  if (portOpen) {
    const response = await fetchJson<OpenAIModelsResponse>('http://localhost:1234/v1/models', 1400);
    apiOnline = response.ok;
    models =
      response.data?.data
        ?.map((model) => model.id)
        .filter((name): name is string => Boolean(name))
        .sort((a, b) => a.localeCompare(b)) ?? [];
  }

  if (!hasAnySignal(apps, processes, portOpen)) {
    return [];
  }

  const executablePath = firstExecutable(apps);
  const installPath = firstInstallPath(apps);
  const detection = [
    apps.length > 0 ? '发现安装路径' : undefined,
    processes.length > 0 ? `进程 ${processes.length} 个` : undefined,
    apiOnline ? 'OpenAI API 在线' : portOpen ? '1234 端口开放' : undefined
  ].filter((item): item is string => Boolean(item));

  return [
    createTool({
      id: 'lm-studio',
      name: 'LM Studio',
      category: 'LLM',
      status: apiOnline ? 'online' : apps.length > 0 || processes.length > 0 ? 'installed' : 'unknown',
      scannedAt: context.scannedAt,
      installPath,
      executablePath,
      processName: processDisplayName(processes, 'LM Studio.exe'),
      ports: [1234],
      urls: ['http://localhost:1234'],
      models,
      detection,
      actions: {
        launch: Boolean(executablePath),
        stop: processes.length > 0,
        openWeb: portOpen,
        openFolder: Boolean(installPath)
      }
    })
  ];
}
