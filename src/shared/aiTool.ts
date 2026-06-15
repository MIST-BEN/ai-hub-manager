export type AIToolCategory =
  | 'LLM'
  | 'Image'
  | 'Agent'
  | 'IDE'
  | 'KnowledgeBase'
  | 'Runtime'
  | 'Other';

export type AIToolStatus = 'online' | 'offline' | 'installed' | 'unknown';

export type AIToolSource = 'auto' | 'manual';

export type AIToolActionFlags = {
  launch?: boolean;
  stop?: boolean;
  openWeb?: boolean;
  openFolder?: boolean;
};

export type ToolLaunchCommand = {
  command: string;
  args?: string[];
  cwd?: string;
};

export type AITool = {
  id: string;
  name: string;
  category: AIToolCategory;
  status: AIToolStatus;
  installPath?: string;
  executablePath?: string;
  processName?: string;
  ports?: number[];
  urls?: string[];
  version?: string;
  models?: string[];
  source: AIToolSource;
  actions: AIToolActionFlags;
  lastDetectedAt: string;
  notes?: string;
  launchCommand?: ToolLaunchCommand;
  dockerContainers?: string[];
  detection?: string[];
};

export type ManualToolInput = {
  name: string;
  category: AIToolCategory;
  executablePath?: string;
  urls?: string[];
  ports?: number[];
  notes?: string;
};

export type ScanSettings = {
  scanPaths: string[];
  customPorts: number[];
  autoScanOnStartup: boolean;
};

export type AppConfig = {
  settings: ScanSettings;
  manualTools: AITool[];
  lastScan?: ScanResult;
  updatedAt: string;
};

export type ScanSummary = {
  totalTools: number;
  onlineTools: number;
  installedTools: number;
  offlineOrUnknownTools: number;
  localModels: number;
  dockerContainers: number;
};

export type ScanResult = {
  tools: AITool[];
  summary: ScanSummary;
  scannedAt: string;
  durationMs: number;
  dockerContainers: DockerContainerInfo[];
  commandStatus: CommandInfo[];
  errors: string[];
};

export type CommandInfo = {
  name: string;
  available: boolean;
  path?: string;
  version?: string;
  error?: string;
};

export type DockerContainerInfo = {
  id: string;
  name: string;
  image?: string;
  status?: string;
  ports?: string;
  running: boolean;
};

export type ToolActionResult = {
  ok: boolean;
  message: string;
  affectedProcessIds?: number[];
};

export const TOOL_CATEGORIES: AIToolCategory[] = [
  'LLM',
  'Image',
  'Agent',
  'IDE',
  'KnowledgeBase',
  'Runtime',
  'Other'
];

export const DEFAULT_SCAN_SETTINGS: ScanSettings = {
  scanPaths: [],
  customPorts: [],
  autoScanOnStartup: true
};
