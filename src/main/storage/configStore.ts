import { app } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AITool, AppConfig, ManualToolInput, ScanResult, ScanSettings } from '@shared/aiTool';
import { DEFAULT_SCAN_SETTINGS } from '@shared/aiTool';

function now(): string {
  return new Date().toISOString();
}

function getConfigFilePath(): string {
  return path.join(app.getPath('userData'), 'ai-hub-manager', 'config.json');
}

function normalizeConfig(raw: Partial<AppConfig> | undefined): AppConfig {
  return {
    settings: {
      ...DEFAULT_SCAN_SETTINGS,
      ...(raw?.settings ?? {}),
      scanPaths: Array.isArray(raw?.settings?.scanPaths) ? raw.settings.scanPaths : [],
      customPorts: Array.isArray(raw?.settings?.customPorts) ? raw.settings.customPorts : []
    },
    manualTools: Array.isArray(raw?.manualTools) ? raw.manualTools : [],
    lastScan: raw?.lastScan,
    updatedAt: raw?.updatedAt ?? now()
  };
}

function createManualTool(input: ManualToolInput): AITool {
  const cleanPorts = (input.ports ?? [])
    .map((port) => Number(port))
    .filter((port) => Number.isInteger(port) && port > 0 && port <= 65535);
  const cleanUrls = (input.urls ?? []).map((url) => url.trim()).filter(Boolean);

  return {
    id: `manual-${Date.now()}-${randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    category: input.category,
    status: 'unknown',
    kind: 'manual',
    executablePath: input.executablePath?.trim() || undefined,
    installPath: input.executablePath ? path.dirname(input.executablePath) : undefined,
    ports: cleanPorts,
    urls: cleanUrls,
    notes: input.notes?.trim() || undefined,
    source: 'manual',
    actions: {
      launch: Boolean(input.executablePath),
      stop: false,
      openWeb: cleanUrls.length > 0,
      openFolder: Boolean(input.executablePath),
      openTerminal: false
    },
    lastDetectedAt: now()
  };
}

export class ConfigStore {
  async getConfigPath(): Promise<string> {
    const filePath = getConfigFilePath();
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    return filePath;
  }

  async load(): Promise<AppConfig> {
    const filePath = await this.getConfigPath();
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      return normalizeConfig(JSON.parse(raw) as Partial<AppConfig>);
    } catch {
      const config = normalizeConfig(undefined);
      await this.save(config);
      return config;
    }
  }

  async save(config: AppConfig): Promise<AppConfig> {
    const filePath = await this.getConfigPath();
    const normalized = normalizeConfig({
      ...config,
      updatedAt: now()
    });
    await fs.writeFile(filePath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf-8');
    return normalized;
  }

  async updateSettings(settings: Partial<ScanSettings>): Promise<AppConfig> {
    const config = await this.load();
    return this.save({
      ...config,
      settings: {
        ...config.settings,
        ...settings,
        scanPaths: settings.scanPaths ?? config.settings.scanPaths,
        customPorts: settings.customPorts ?? config.settings.customPorts
      }
    });
  }

  async addManualTool(input: ManualToolInput): Promise<AppConfig> {
    const config = await this.load();
    return this.save({
      ...config,
      manualTools: [...config.manualTools, createManualTool(input)]
    });
  }

  async updateManualTool(tool: AITool): Promise<AppConfig> {
    const config = await this.load();
    return this.save({
      ...config,
      manualTools: config.manualTools.map((item) => (item.id === tool.id ? { ...tool, source: 'manual' } : item))
    });
  }

  async removeManualTool(toolId: string): Promise<AppConfig> {
    const config = await this.load();
    return this.save({
      ...config,
      manualTools: config.manualTools.filter((tool) => tool.id !== toolId)
    });
  }

  async updateLastScan(lastScan: ScanResult): Promise<AppConfig> {
    const config = await this.load();
    return this.save({
      ...config,
      lastScan
    });
  }

  async exportTo(filePath: string): Promise<void> {
    const config = await this.load();
    await fs.writeFile(filePath, `${JSON.stringify(config, null, 2)}\n`, 'utf-8');
  }

  async importFrom(filePath: string): Promise<AppConfig> {
    const raw = await fs.readFile(filePath, 'utf-8');
    const imported = normalizeConfig(JSON.parse(raw) as Partial<AppConfig>);
    return this.save(imported);
  }
}

export const configStore = new ConfigStore();
