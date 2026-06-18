import fs from 'node:fs';
import path from 'node:path';
import type { AITool } from '@shared/aiTool';
import { runCommandAllowFailure } from '../commands';
import type { ScannerContext } from '../types';
import { createTool, dirnameIfPath } from './helpers';

/**
 * Manifest for CLI programming agents.
 *
 * Fields:
 * - id: stable AI Hub Manager tool id.
 * - name: user-facing display name.
 * - command: fixed executable name to look up in PATH and run with versionArgs.
 * - npmPackage: exact global npm package name to match in npm ls -g output.
 * - configLocations: read-only user-home-relative folders/files that indicate the tool has local config.
 * - documentationUrl: optional public docs/homepage URL displayed in the UI.
 * - versionArgs: fixed arguments used with execFile(command, versionArgs), never shell-concatenated.
 */
type CliAgentDefinition = {
  id: string;
  name: string;
  command: 'claude' | 'codex' | 'mimo';
  npmPackage: string;
  configLocations: Array<{
    directory: string[];
    file?: string[];
    optional?: boolean;
  }>;
  documentationUrl?: string;
  versionArgs?: string[];
};

type NpmGlobalDependency = {
  version?: string;
};

type NpmGlobalList = {
  dependencies?: Record<string, NpmGlobalDependency>;
};

const cliAgentDefinitions: CliAgentDefinition[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    command: 'claude',
    npmPackage: '@anthropic-ai/claude-code',
    configLocations: [{ directory: ['.claude'], file: ['.claude', 'settings.json'] }],
    documentationUrl: 'https://github.com/anthropics/claude-code',
    versionArgs: ['--version']
  },
  {
    id: 'codex-cli',
    name: 'Codex CLI (OpenAI)',
    command: 'codex',
    npmPackage: '@openai/codex',
    configLocations: [{ directory: ['.codex'], file: ['.codex', 'config.toml'] }],
    documentationUrl: 'https://github.com/openai/codex',
    versionArgs: ['--version']
  },
  {
    id: 'mimo-code',
    name: 'MiMo Code',
    command: 'mimo',
    npmPackage: '@mimo-ai/cli',
    configLocations: [
      { directory: ['.mimo'], optional: true },
      { directory: ['.config', 'mimo'], optional: true }
    ],
    documentationUrl: 'https://mimo.xiaomi.com/en/mimocode',
    versionArgs: ['--version']
  }
];

function homePath(...parts: string[]): string | undefined {
  const home = process.env.USERPROFILE || process.env.HOME;
  return home ? path.join(home, ...parts) : undefined;
}

function pathExists(targetPath: string | undefined): boolean {
  return Boolean(targetPath && fs.existsSync(targetPath));
}

function findConfigPath(definition: CliAgentDefinition): string | undefined {
  for (const location of definition.configLocations) {
    const filePath = location.file ? homePath(...location.file) : undefined;
    if (pathExists(filePath)) {
      return filePath;
    }

    const directoryPath = homePath(...location.directory);
    if (pathExists(directoryPath)) {
      return directoryPath;
    }
  }

  return undefined;
}

async function scanGlobalNpmPackages(npmAvailable: boolean): Promise<Map<string, NpmGlobalDependency>> {
  if (!npmAvailable) {
    return new Map();
  }

  const result = await runCommandAllowFailure('npm', ['ls', '-g', '--depth=0', '--json'], 8000);
  if (!result.stdout.trim()) {
    return new Map();
  }

  try {
    const parsed = JSON.parse(result.stdout) as NpmGlobalList;
    return new Map(Object.entries(parsed.dependencies ?? {}));
  } catch {
    return new Map();
  }
}

async function getVersion(command: string, versionArgs: string[] | undefined, fallback: string | undefined): Promise<string | undefined> {
  if (!versionArgs?.length) {
    return fallback;
  }

  const result = await runCommandAllowFailure(command, versionArgs, 2500);
  const firstLine = (result.stdout || result.stderr)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)[0];
  return firstLine || fallback;
}

export function getCliAgentCommand(toolId: string): string | undefined {
  return cliAgentDefinitions.find((definition) => definition.id === toolId)?.command;
}

export async function detectCliAgents(context: ScannerContext): Promise<AITool[]> {
  const npmAvailable = context.commands.find((command) => command.name === 'npm')?.available === true;
  const npmPackages = await scanGlobalNpmPackages(npmAvailable);

  return Promise.all(
    cliAgentDefinitions.map(async (definition) => {
      const command = context.commands.find((item) => item.name === definition.command);
      const npmPackage = npmPackages.get(definition.npmPackage);
      const configPath = findConfigPath(definition);
      const installed = Boolean(command?.available || npmPackage || configPath);
      const version = installed
        ? await getVersion(definition.command, definition.versionArgs, command?.version ?? npmPackage?.version)
        : undefined;
      const detection = [
        command?.available ? `PATH 命令: ${definition.command}` : undefined,
        npmPackage ? `npm 全局包: ${definition.npmPackage}${npmPackage.version ? `@${npmPackage.version}` : ''}` : undefined,
        configPath ? `配置: ${configPath}` : undefined,
        !installed ? '未发现 PATH 命令、npm 全局包或配置目录' : undefined
      ].filter((item): item is string => Boolean(item));

      return createTool({
        id: definition.id,
        name: definition.name,
        category: 'Agent',
        kind: 'cli-agent',
        status: installed ? 'installed' : 'not-installed',
        scannedAt: context.scannedAt,
        installPath: dirnameIfPath(command?.path),
        executablePath: command?.path,
        configPath,
        documentationUrl: definition.documentationUrl,
        version,
        detection,
        actions: {
          launch: false,
          stop: false,
          openWeb: false,
          openFolder: Boolean(configPath || command?.path),
          openTerminal: Boolean(command?.available)
        }
      });
    })
  );
}
