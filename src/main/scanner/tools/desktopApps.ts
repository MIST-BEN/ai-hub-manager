import type { AIToolCategory } from '@shared/aiTool';
import { findAppsByKey } from '../apps';
import { findDockerContainers } from '../docker';
import { isKnownPortOpen } from '../ports';
import { findProcesses } from '../processes';
import type { ScannerContext } from '../types';
import { createTool, firstExecutable, firstInstallPath, hasAnySignal, processDisplayName } from './helpers';

type DesktopToolDefinition = {
  id: string;
  key: string;
  name: string;
  category: AIToolCategory;
  processNameIncludes: string[];
  commandIncludes: string[];
  ports?: number[];
  urls?: string[];
  dockerTerms?: string[];
};

const desktopToolDefinitions: DesktopToolDefinition[] = [
  {
    id: 'pinokio',
    key: 'pinokio',
    name: 'Pinokio',
    category: 'Agent',
    processNameIncludes: ['pinokio'],
    commandIncludes: ['pinokio']
  },
  {
    id: 'anythingllm',
    key: 'anythingllm',
    name: 'AnythingLLM',
    category: 'KnowledgeBase',
    processNameIncludes: ['anythingllm', 'anything llm'],
    commandIncludes: ['anythingllm', 'anything llm'],
    ports: [3001],
    urls: ['http://localhost:3001'],
    dockerTerms: ['anythingllm', 'anything-llm']
  },
  {
    id: 'jan',
    key: 'jan',
    name: 'Jan',
    category: 'LLM',
    processNameIncludes: ['jan'],
    commandIncludes: ['\\jan\\', 'jan.exe'],
    ports: [1337],
    urls: ['http://localhost:1337']
  },
  {
    id: 'cherry-studio',
    key: 'cherrystudio',
    name: 'Cherry Studio',
    category: 'LLM',
    processNameIncludes: ['cherry studio', 'cherrystudio'],
    commandIncludes: ['cherry studio', 'cherrystudio']
  },
  {
    id: 'cursor',
    key: 'cursor',
    name: 'Cursor',
    category: 'IDE',
    processNameIncludes: ['cursor'],
    commandIncludes: ['\\cursor\\', 'cursor.exe']
  },
  {
    id: 'vscode',
    key: 'vscode',
    name: 'VS Code',
    category: 'IDE',
    processNameIncludes: ['code'],
    commandIncludes: ['microsoft vs code', 'visual studio code', 'code.exe']
  }
];

export async function detectDesktopApps(context: ScannerContext) {
  return desktopToolDefinitions.flatMap((definition) => {
    const apps = findAppsByKey(context.apps, definition.key);
    const processes = findProcesses(context.processes, {
      nameIncludes: definition.processNameIncludes,
      commandIncludes: definition.commandIncludes
    });
    const openPorts = (definition.ports ?? []).filter((port) => isKnownPortOpen(context.ports, port));
    const dockerContainers = definition.dockerTerms ? findDockerContainers(context.dockerContainers, definition.dockerTerms) : [];
    const dockerRunning = dockerContainers.some((container) => container.running);

    if (!hasAnySignal(apps, processes, openPorts, dockerContainers)) {
      return [];
    }

    const executablePath = firstExecutable(apps);
    const installPath = firstInstallPath(apps);
    const isRunning = processes.length > 0 || dockerRunning;
    const status = openPorts.length > 0 || isRunning ? 'online' : apps.length > 0 || dockerContainers.length > 0 ? 'installed' : 'unknown';
    const detection = [
      apps.length > 0 ? '发现安装路径' : undefined,
      processes.length > 0 ? `相关进程 ${processes.length} 个` : undefined,
      openPorts.length > 0 ? `端口在线 ${openPorts.join(', ')}` : undefined,
      dockerContainers.length > 0 ? `Docker 容器 ${dockerContainers.length} 个` : undefined
    ].filter((item): item is string => Boolean(item));

    return [
      createTool({
        id: definition.id,
        name: definition.name,
        category: definition.category,
        status,
        scannedAt: context.scannedAt,
        installPath,
        executablePath,
        processName: processDisplayName(processes),
        ports: definition.ports,
        urls: definition.urls,
        dockerContainers: dockerContainers.map((container) => container.name),
        detection,
        actions: {
          launch: Boolean(executablePath),
          stop: processes.length > 0,
          openWeb: openPorts.length > 0,
          openFolder: Boolean(installPath)
        }
      })
    ];
  });
}
