import { findAppsByKey } from '../apps';
import { isKnownPortOpen } from '../ports';
import { findProcesses } from '../processes';
import type { ScannerContext } from '../types';
import { createTool, extractDirectoryFromCommand, firstExecutable, firstInstallPath, hasAnySignal, processDisplayName } from './helpers';

export async function detectStableDiffusion(context: ScannerContext) {
  const apps = findAppsByKey(context.apps, 'stable-diffusion-webui');
  const processes = findProcesses(context.processes, {
    nameIncludes: ['python'],
    commandIncludes: ['stable-diffusion-webui', 'webui-user', 'launch.py', 'automatic1111']
  });
  const serviceOnline = isKnownPortOpen(context.ports, 7860);

  if (!hasAnySignal(apps, processes, serviceOnline)) {
    return [];
  }

  const processPath =
    extractDirectoryFromCommand(processes[0]?.commandLine, 'stable-diffusion-webui') ??
    extractDirectoryFromCommand(processes[0]?.commandLine, 'sd-webui-aki-v4');
  const installPath = firstInstallPath(apps) ?? processPath;
  const executablePath = firstExecutable(apps);
  const detection = [
    apps.length > 0 ? '发现 WebUI 目录' : undefined,
    processes.length > 0 ? 'Python 命令行包含 launch.py/webui' : undefined,
    serviceOnline ? '7860 服务在线' : undefined
  ].filter((item): item is string => Boolean(item));

  return [
    createTool({
      id: 'stable-diffusion-webui',
      name: 'Stable Diffusion WebUI',
      category: 'Image',
      status: serviceOnline ? 'online' : 'installed',
      scannedAt: context.scannedAt,
      installPath,
      executablePath,
      processName: processDisplayName(processes, 'python.exe'),
      ports: [7860],
      urls: ['http://localhost:7860'],
      detection,
      actions: {
        launch: Boolean(executablePath),
        stop: processes.length > 0,
        openWeb: serviceOnline,
        openFolder: Boolean(installPath)
      }
    })
  ];
}

export async function detectFooocus(context: ScannerContext) {
  const apps = findAppsByKey(context.apps, 'fooocus');
  const processes = findProcesses(context.processes, {
    nameIncludes: ['python'],
    commandIncludes: ['fooocus']
  });
  const serviceOnline = isKnownPortOpen(context.ports, 7865);

  if (!hasAnySignal(apps, processes, serviceOnline)) {
    return [];
  }

  const processPath = extractDirectoryFromCommand(processes[0]?.commandLine, 'Fooocus');
  const installPath = firstInstallPath(apps) ?? processPath;
  const executablePath = firstExecutable(apps);
  const detection = [
    apps.length > 0 ? '发现 Fooocus 目录' : undefined,
    processes.length > 0 ? 'Python 命令行包含 Fooocus' : undefined,
    serviceOnline ? '7865 服务在线' : undefined
  ].filter((item): item is string => Boolean(item));

  return [
    createTool({
      id: 'fooocus',
      name: 'Fooocus',
      category: 'Image',
      status: serviceOnline ? 'online' : 'installed',
      scannedAt: context.scannedAt,
      installPath,
      executablePath,
      processName: processDisplayName(processes, 'python.exe'),
      ports: [7865],
      urls: ['http://localhost:7865'],
      detection,
      actions: {
        launch: Boolean(executablePath),
        stop: processes.length > 0,
        openWeb: serviceOnline,
        openFolder: Boolean(installPath)
      }
    })
  ];
}
