import { findDockerContainers } from '../docker';
import { isKnownPortOpen } from '../ports';
import type { ScannerContext } from '../types';
import { createTool, hasAnySignal } from './helpers';

export async function detectOpenWebUI(context: ScannerContext) {
  const openPorts = [3000, 8080].filter((port) => isKnownPortOpen(context.ports, port));
  const containers = findDockerContainers(context.dockerContainers, ['open-webui', 'openwebui']);

  if (!hasAnySignal(openPorts, containers)) {
    return [];
  }

  const running = containers.some((container) => container.running);
  const selectedPort = openPorts[0] ?? 3000;

  return [
    createTool({
      id: 'open-webui',
      name: 'Open WebUI',
      category: 'LLM',
      status: openPorts.length > 0 || running ? 'online' : 'installed',
      scannedAt: context.scannedAt,
      ports: [3000, 8080],
      urls: [`http://localhost:${selectedPort}`],
      dockerContainers: containers.map((container) => container.name),
      detection: [
        openPorts.length > 0 ? `端口在线 ${openPorts.join(', ')}` : undefined,
        containers.length > 0 ? `Docker 容器 ${containers.length} 个` : undefined
      ].filter((item): item is string => Boolean(item)),
      actions: {
        launch: false,
        stop: false,
        openWeb: openPorts.length > 0,
        openFolder: false
      }
    })
  ];
}
