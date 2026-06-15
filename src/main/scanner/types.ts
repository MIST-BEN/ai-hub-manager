import type { AITool, CommandInfo, DockerContainerInfo } from '@shared/aiTool';
import type { DetectedApp } from './apps';
import type { PortScanResult } from './ports';
import type { ProcessInfo } from './processes';

export type ScannerContext = {
  apps: DetectedApp[];
  processes: ProcessInfo[];
  ports: PortScanResult[];
  commands: CommandInfo[];
  dockerContainers: DockerContainerInfo[];
  customPorts: number[];
  scannedAt: string;
};

export type ToolDetector = (context: ScannerContext) => Promise<AITool[]>;
