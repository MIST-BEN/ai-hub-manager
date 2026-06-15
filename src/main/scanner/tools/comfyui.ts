import { findAppsByKey } from '../apps';
import { isKnownPortOpen } from '../ports';
import { findProcesses } from '../processes';
import type { ScannerContext } from '../types';
import { createTool, extractDirectoryFromCommand, firstInstallPath, hasAnySignal, processDisplayName } from './helpers';

export async function detectComfyUI(context: ScannerContext) {
  const apps = findAppsByKey(context.apps, 'comfyui');
  const processes = findProcesses(context.processes, {
    nameIncludes: ['python'],
    commandIncludes: ['comfyui']
  });
  const serviceOnline = isKnownPortOpen(context.ports, 8188);

  if (!hasAnySignal(apps, processes, serviceOnline)) {
    return [];
  }

  const processPath = extractDirectoryFromCommand(processes[0]?.commandLine, 'ComfyUI');
  const installPath = firstInstallPath(apps) ?? processPath;
  const detection = [
    apps.length > 0 ? '发现 ComfyUI 目录' : undefined,
    processes.length > 0 ? 'Python 进程包含 ComfyUI' : undefined,
    serviceOnline ? '8188 服务在线' : undefined
  ].filter((item): item is string => Boolean(item));

  return [
    createTool({
      id: 'comfyui',
      name: 'ComfyUI',
      category: 'Image',
      status: serviceOnline ? 'online' : 'installed',
      scannedAt: context.scannedAt,
      installPath,
      processName: processDisplayName(processes, 'python.exe'),
      ports: [8188],
      urls: ['http://localhost:8188'],
      detection,
      actions: {
        launch: false,
        stop: processes.length > 0,
        openWeb: serviceOnline,
        openFolder: Boolean(installPath)
      }
    })
  ];
}
