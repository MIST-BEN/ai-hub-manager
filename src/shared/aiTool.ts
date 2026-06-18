export type AIToolCategory =
  | 'LLM'
  | 'Image'
  | 'Agent'
  | 'IDE'
  | 'KnowledgeBase'
  | 'Runtime'
  | 'Other';

export type AIToolStatus = 'online' | 'offline' | 'installed' | 'unknown' | 'not-installed';

export type AIToolSource = 'auto' | 'manual';

export type AIToolKind = 'service' | 'desktop' | 'cli-agent' | 'manual';

export type AIToolActionFlags = {
  launch?: boolean;
  stop?: boolean;
  openWeb?: boolean;
  openFolder?: boolean;
  openTerminal?: boolean;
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
  kind?: AIToolKind;
  installPath?: string;
  executablePath?: string;
  configPath?: string;
  processName?: string;
  ports?: number[];
  urls?: string[];
  documentationUrl?: string;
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
  modelFiles?: number;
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

export type LocalModelFormat = 'gguf' | 'safetensors' | 'ckpt';

export type LocalModelFile = {
  id: string;
  sourceToolId?: string;
  sourceToolName: string;
  detectedBy: 'api' | 'file';
  fileName: string;
  filePath?: string;
  directory?: string;
  format?: LocalModelFormat;
  sizeBytes?: number;
  modelName?: string;
  architecture?: string;
  quantization?: string;
  parameterSize?: string;
  metadata?: Record<string, string | number | boolean>;
  error?: string;
};

export type ModelScanDirectoryResult = {
  id: string;
  sourceToolId?: string;
  sourceToolName: string;
  directory?: string;
  status: 'api' | 'scanned' | 'missing' | 'error';
  models: LocalModelFile[];
  error?: string;
};

export type ModelScanResult = {
  models: LocalModelFile[];
  directories: ModelScanDirectoryResult[];
  scannedAt: string;
  durationMs: number;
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
