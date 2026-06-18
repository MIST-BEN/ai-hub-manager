import fs from 'node:fs/promises';
import type { FileHandle } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { AITool, LocalModelFile, ModelScanDirectoryResult, ModelScanResult } from '@shared/aiTool';
import { fetchJson } from './tools/helpers';

type ModelScanProgress = (result: ModelScanDirectoryResult) => void;
type ModelScanTask = {
  label: string;
  run: () => Promise<ModelScanDirectoryResult>;
};

type OllamaTagsResponse = {
  models?: Array<{
    name?: string;
    model?: string;
    size?: number;
    details?: {
      parameter_size?: string;
      quantization_level?: string;
      family?: string;
    };
  }>;
};

type OpenAIModelsResponse = {
  data?: Array<{ id?: string }>;
};

const MODEL_EXTENSIONS = new Set(['.gguf', '.safetensors', '.ckpt']);
const MAX_FILES_PER_DIRECTORY = 1200;
const MAX_SCAN_DEPTH = 9;
const MAX_SAFETENSORS_HEADER = 16 * 1024 * 1024;
const MAX_GGUF_STRING = 1024 * 1024;
const MAX_GGUF_METADATA_ITEMS = 4096;

function now(): string {
  return new Date().toISOString();
}

function homePath(...parts: string[]): string | undefined {
  const home = process.env.USERPROFILE || process.env.HOME;
  return home ? path.join(home, ...parts) : undefined;
}

async function pathExists(targetPath: string | undefined): Promise<boolean> {
  if (!targetPath) {
    return false;
  }

  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function modelId(value: string): string {
  return createHash('sha1').update(value).digest('hex').slice(0, 16);
}

function scalarMetadata(value: unknown): Record<string, string | number | boolean> | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const result: Record<string, string | number | boolean> = {};
  for (const [key, rawValue] of Object.entries(value)) {
    if (['string', 'number', 'boolean'].includes(typeof rawValue)) {
      result[key] = rawValue as string | number | boolean;
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

function asText(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  return undefined;
}

function inferQuantizationFromName(fileName: string): string | undefined {
  const match = fileName.match(/\b((?:I?Q\d(?:_[A-Z0-9]+)+)|F16|BF16|F32)\b/i);
  return match?.[1]?.toUpperCase();
}

function inferParameterSizeFromName(fileName: string): string | undefined {
  const match = fileName.match(/\b(\d+(?:\.\d+)?\s?[bBmM])\b/);
  return match?.[1]?.replace(/\s+/g, '').toUpperCase();
}

async function parseSafeTensorsMetadata(filePath: string): Promise<Partial<LocalModelFile>> {
  const handle = await fs.open(filePath, 'r');
  try {
    const lengthBuffer = Buffer.alloc(8);
    await handle.read(lengthBuffer, 0, 8, 0);
    const headerLength = Number(lengthBuffer.readBigUInt64LE(0));
    if (!Number.isFinite(headerLength) || headerLength <= 0 || headerLength > MAX_SAFETENSORS_HEADER) {
      throw new Error('Invalid safetensors header length');
    }

    const headerBuffer = Buffer.alloc(headerLength);
    await handle.read(headerBuffer, 0, headerLength, 8);
    const header = JSON.parse(headerBuffer.toString('utf-8')) as { __metadata__?: Record<string, unknown> };
    const metadata = scalarMetadata(header.__metadata__);
    return {
      metadata,
      modelName: asText(metadata?.['modelspec.title']) ?? asText(metadata?.['ss_output_name']),
      architecture: asText(metadata?.['modelspec.architecture']),
      parameterSize: asText(metadata?.['modelspec.parameter_count']) ?? inferParameterSizeFromName(path.basename(filePath)),
      quantization: asText(metadata?.['format']) ?? inferQuantizationFromName(path.basename(filePath))
    };
  } finally {
    await handle.close();
  }
}

class GgufReader {
  private offset = 0;

  constructor(private readonly handle: FileHandle) {}

  private async read(length: number): Promise<Buffer> {
    const buffer = Buffer.alloc(length);
    const result = await this.handle.read(buffer, 0, length, this.offset);
    if (result.bytesRead !== length) {
      throw new Error('Unexpected end of GGUF file');
    }

    this.offset += length;
    return buffer;
  }

  async readMagic(): Promise<string> {
    return (await this.read(4)).toString('ascii');
  }

  async readU32(): Promise<number> {
    return (await this.read(4)).readUInt32LE(0);
  }

  async readI32(): Promise<number> {
    return (await this.read(4)).readInt32LE(0);
  }

  async readU64(): Promise<number> {
    const value = (await this.read(8)).readBigUInt64LE(0);
    if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error('GGUF integer is too large to scan safely');
    }

    return Number(value);
  }

  async readI64(): Promise<string | number> {
    const value = (await this.read(8)).readBigInt64LE(0);
    if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
      return value.toString();
    }

    return Number(value);
  }

  async readString(): Promise<string> {
    const length = await this.readU64();
    if (length > MAX_GGUF_STRING) {
      throw new Error('GGUF string is too large to scan safely');
    }

    return (await this.read(length)).toString('utf-8');
  }

  async readValue(type: number): Promise<unknown> {
    switch (type) {
      case 0:
        return (await this.read(1)).readUInt8(0);
      case 1:
        return (await this.read(1)).readInt8(0);
      case 2:
        return (await this.read(2)).readUInt16LE(0);
      case 3:
        return (await this.read(2)).readInt16LE(0);
      case 4:
        return await this.readU32();
      case 5:
        return await this.readI32();
      case 6:
        return (await this.read(4)).readFloatLE(0);
      case 7:
        return (await this.read(1)).readUInt8(0) !== 0;
      case 8:
        return await this.readString();
      case 9: {
        const itemType = await this.readU32();
        const length = await this.readU64();
        if (length > 256) {
          throw new Error('GGUF array is too large to scan safely');
        }

        const values: unknown[] = [];
        for (let index = 0; index < length; index += 1) {
          values.push(await this.readValue(itemType));
        }
        return values;
      }
      case 10:
        return await this.readU64();
      case 11:
        return await this.readI64();
      case 12:
        return (await this.read(8)).readDoubleLE(0);
      default:
        throw new Error(`Unsupported GGUF metadata value type ${type}`);
    }
  }
}

async function parseGgufMetadata(filePath: string): Promise<Partial<LocalModelFile>> {
  const handle = await fs.open(filePath, 'r');
  try {
    const reader = new GgufReader(handle);
    const magic = await reader.readMagic();
    if (magic !== 'GGUF') {
      throw new Error('Invalid GGUF magic');
    }

    const version = await reader.readU32();
    await reader.readU64();
    const metadataCount = await reader.readU64();
    if (metadataCount > MAX_GGUF_METADATA_ITEMS) {
      throw new Error('GGUF metadata table is too large to scan safely');
    }

    const metadata: Record<string, string | number | boolean> = {
      'gguf.version': version
    };
    for (let index = 0; index < metadataCount; index += 1) {
      try {
        const key = await reader.readString();
        const valueType = await reader.readU32();
        const value = await reader.readValue(valueType);
        if (['string', 'number', 'boolean'].includes(typeof value)) {
          metadata[key] = value as string | number | boolean;
        }
      } catch {
        break;
      }
    }

    const fileName = path.basename(filePath);
    return {
      metadata,
      modelName: asText(metadata['general.name']),
      architecture: asText(metadata['general.architecture']),
      quantization: inferQuantizationFromName(fileName) ?? asText(metadata['general.quantization_version']) ?? asText(metadata['general.file_type']),
      parameterSize: asText(metadata['general.size_label']) ?? inferParameterSizeFromName(fileName)
    };
  } finally {
    await handle.close();
  }
}

async function readModelMetadata(filePath: string, extension: string): Promise<Partial<LocalModelFile>> {
  try {
    if (extension === '.safetensors') {
      return await parseSafeTensorsMetadata(filePath);
    }

    if (extension === '.gguf') {
      return await parseGgufMetadata(filePath);
    }

    return {
      parameterSize: inferParameterSizeFromName(path.basename(filePath)),
      quantization: inferQuantizationFromName(path.basename(filePath))
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      parameterSize: inferParameterSizeFromName(path.basename(filePath)),
      quantization: inferQuantizationFromName(path.basename(filePath))
    };
  }
}

async function scanModelDirectory(input: {
  id: string;
  sourceToolId?: string;
  sourceToolName: string;
  directory: string;
}): Promise<ModelScanDirectoryResult> {
  if (!(await pathExists(input.directory))) {
    return {
      id: input.id,
      sourceToolId: input.sourceToolId,
      sourceToolName: input.sourceToolName,
      directory: input.directory,
      status: 'missing',
      models: []
    };
  }

  const models: LocalModelFile[] = [];
  const queue: Array<{ directory: string; depth: number }> = [{ directory: input.directory, depth: 0 }];
  let visited = 0;

  while (queue.length > 0 && models.length < MAX_FILES_PER_DIRECTORY && visited < MAX_FILES_PER_DIRECTORY * 8) {
    const current = queue.shift();
    if (!current) {
      break;
    }

    let entries;
    try {
      entries = await fs.readdir(current.directory, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      visited += 1;
      const fullPath = path.join(current.directory, entry.name);

      if (entry.isDirectory()) {
        if (current.depth < MAX_SCAN_DEPTH) {
          queue.push({ directory: fullPath, depth: current.depth + 1 });
        }
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const extension = path.extname(entry.name).toLowerCase();
      if (!MODEL_EXTENSIONS.has(extension)) {
        continue;
      }

      const stat = await fs.stat(fullPath);
      const metadata = await readModelMetadata(fullPath, extension);
      models.push({
        id: modelId(fullPath),
        sourceToolId: input.sourceToolId,
        sourceToolName: input.sourceToolName,
        detectedBy: 'file',
        fileName: entry.name,
        filePath: fullPath,
        directory: current.directory,
        format: extension.slice(1) as LocalModelFile['format'],
        sizeBytes: stat.size,
        modelName: metadata.modelName,
        architecture: metadata.architecture,
        quantization: metadata.quantization,
        parameterSize: metadata.parameterSize,
        metadata: metadata.metadata,
        error: metadata.error
      });
    }
  }

  return {
    id: input.id,
    sourceToolId: input.sourceToolId,
    sourceToolName: input.sourceToolName,
    directory: input.directory,
    status: 'scanned',
    models
  };
}

function createApiModel(input: {
  sourceToolId: string;
  sourceToolName: string;
  fileName: string;
  sizeBytes?: number;
  modelName?: string;
  architecture?: string;
  parameterSize?: string;
  quantization?: string;
}): LocalModelFile {
  return {
    id: modelId(`${input.sourceToolId}:${input.fileName}`),
    sourceToolId: input.sourceToolId,
    sourceToolName: input.sourceToolName,
    detectedBy: 'api',
    fileName: input.fileName,
    sizeBytes: input.sizeBytes,
    modelName: input.modelName ?? input.fileName,
    architecture: input.architecture,
    parameterSize: input.parameterSize,
    quantization: input.quantization
  };
}

async function scanOllama(): Promise<ModelScanDirectoryResult> {
  const response = await fetchJson<OllamaTagsResponse>('http://localhost:11434/api/tags', 1500);
  const apiModels =
    response.data?.models
      ?.map((model) =>
        model.name
          ? createApiModel({
              sourceToolId: 'ollama',
              sourceToolName: 'Ollama',
              fileName: model.name,
              sizeBytes: model.size,
              modelName: model.model ?? model.name,
              architecture: model.details?.family,
              parameterSize: model.details?.parameter_size,
              quantization: model.details?.quantization_level
            })
          : undefined
      )
      .filter((model): model is LocalModelFile => Boolean(model)) ?? [];

  if (apiModels.length > 0) {
    return {
      id: 'ollama-api',
      sourceToolId: 'ollama',
      sourceToolName: 'Ollama',
      status: 'api',
      models: apiModels
    };
  }

  return scanModelDirectory({
    id: 'ollama-files',
    sourceToolId: 'ollama',
    sourceToolName: 'Ollama',
    directory: homePath('.ollama', 'models') ?? ''
  });
}

async function scanLmStudio(): Promise<ModelScanDirectoryResult> {
  const directory = homePath('.cache', 'lm-studio', 'models') ?? '';
  if (await pathExists(directory)) {
    return scanModelDirectory({
      id: 'lm-studio-files',
      sourceToolId: 'lm-studio',
      sourceToolName: 'LM Studio',
      directory
    });
  }

  const response = await fetchJson<OpenAIModelsResponse>('http://localhost:1234/v1/models', 1500);
  const apiModels =
    response.data?.data
      ?.map((model) =>
        model.id
          ? createApiModel({
              sourceToolId: 'lm-studio',
              sourceToolName: 'LM Studio',
              fileName: model.id,
              modelName: model.id
            })
          : undefined
      )
      .filter((model): model is LocalModelFile => Boolean(model)) ?? [];

  if (apiModels.length > 0) {
    return {
      id: 'lm-studio-api',
      sourceToolId: 'lm-studio',
      sourceToolName: 'LM Studio',
      status: 'api',
      models: apiModels
    };
  }

  return {
    id: 'lm-studio-files',
    sourceToolId: 'lm-studio',
    sourceToolName: 'LM Studio',
    directory,
    status: 'missing',
    models: []
  };
}

function toolById(tools: AITool[], id: string): AITool | undefined {
  return tools.find((tool) => tool.id === id);
}

function directorySource(id: string, sourceToolName: string, directory: string | undefined, sourceToolId?: string) {
  return directory
    ? {
        id,
        sourceToolId,
        sourceToolName,
        directory
      }
    : undefined;
}

export async function scanLocalModels(tools: AITool[] = [], onProgress?: ModelScanProgress): Promise<ModelScanResult> {
  const started = Date.now();
  const scannedAt = now();
  const directories: ModelScanDirectoryResult[] = [];
  const errors: string[] = [];

  async function runTask(task: ModelScanTask): Promise<void> {
    try {
      const result = await task.run();
      directories.push(result);
      onProgress?.(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const result: ModelScanDirectoryResult = {
        id: task.label,
        sourceToolName: task.label,
        status: 'error',
        models: [],
        error: message
      };
      directories.push(result);
      errors.push(`${task.label}: ${message}`);
      onProgress?.(result);
    }
  }

  const comfyui = toolById(tools, 'comfyui');
  const stableDiffusion = toolById(tools, 'stable-diffusion-webui');
  const fooocus = toolById(tools, 'fooocus');

  const comfySources = ['checkpoints', 'loras', 'vae']
    .map((subdir) => directorySource(`comfyui-${subdir}`, `ComfyUI ${subdir}`, comfyui?.installPath ? path.join(comfyui.installPath, 'models', subdir) : undefined, 'comfyui'))
    .filter((source): source is NonNullable<typeof source> => Boolean(source));
  const stableDiffusionSource = directorySource(
    'stable-diffusion-models',
    'Stable Diffusion WebUI',
    stableDiffusion?.installPath ? path.join(stableDiffusion.installPath, 'models', 'Stable-diffusion') : undefined,
    'stable-diffusion-webui'
  );
  const fooocusSource = directorySource('fooocus-models', 'Fooocus', fooocus?.installPath ? path.join(fooocus.installPath, 'models', 'Stable-diffusion') : undefined, 'fooocus');

  const tasks: ModelScanTask[] = [
    { label: 'ollama', run: scanOllama },
    { label: 'lm-studio', run: scanLmStudio },
    {
      label: 'huggingface-cache',
      run: () =>
        scanModelDirectory({
        id: 'huggingface-cache',
        sourceToolName: 'HuggingFace Cache',
        directory: homePath('.cache', 'huggingface', 'hub') ?? ''
      })
    },
    ...comfySources.map((source) => ({
      label: source.id,
      run: () => scanModelDirectory(source)
    })),
    ...(stableDiffusionSource
      ? [
          {
            label: stableDiffusionSource.id,
            run: () => scanModelDirectory(stableDiffusionSource)
          }
        ]
      : []),
    ...(fooocusSource
      ? [
          {
            label: fooocusSource.id,
            run: () => scanModelDirectory(fooocusSource)
          }
        ]
      : [])
  ];

  for (const task of tasks) {
    await runTask(task);
  }

  const models = directories.flatMap((directory) => directory.models);
  return {
    models,
    directories,
    scannedAt,
    durationMs: Date.now() - started,
    errors
  };
}
