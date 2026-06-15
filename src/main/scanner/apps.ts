import fs from 'node:fs/promises';
import type { Dirent } from 'node:fs';
import path from 'node:path';

export type DetectedApp = {
  key: string;
  name: string;
  matchedPath: string;
  installPath?: string;
  executablePath?: string;
  matchType: 'direct' | 'directory' | 'file' | 'shortcut';
};

type AppSearchPattern = {
  key: string;
  name: string;
  executableNames?: string[];
  directoryNames?: string[];
  directPaths?: Array<string | undefined>;
};

function env(name: string): string | undefined {
  const entries = Object.entries(process.env);
  const found = entries.find(([key]) => key.toLowerCase() === name.toLowerCase());
  return found?.[1];
}

function envPath(name: string, ...parts: string[]): string | undefined {
  const root = env(name);
  return root ? path.join(root, ...parts) : undefined;
}

function windowsPath(fallback: string): string | undefined {
  return process.platform === 'win32' ? fallback : undefined;
}

const appCatalog: AppSearchPattern[] = [
  {
    key: 'ollama',
    name: 'Ollama',
    executableNames: ['ollama.exe', 'ollama app.exe'],
    directoryNames: ['Ollama'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Ollama', 'ollama app.exe'),
      envPath('LOCALAPPDATA', 'Programs', 'Ollama', 'ollama.exe'),
      envPath('LOCALAPPDATA', 'Ollama', 'ollama.exe'),
      envPath('ProgramFiles', 'Ollama', 'ollama.exe')
    ]
  },
  {
    key: 'lmstudio',
    name: 'LM Studio',
    executableNames: ['LM Studio.exe'],
    directoryNames: ['LM Studio', 'lm-studio'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'LM Studio', 'LM Studio.exe'),
      envPath('ProgramFiles', 'LM Studio', 'LM Studio.exe')
    ]
  },
  {
    key: 'comfyui',
    name: 'ComfyUI',
    directoryNames: ['ComfyUI'],
    directPaths: [
      envPath('USERPROFILE', 'Desktop', 'ComfyUI'),
      envPath('USERPROFILE', 'Downloads', 'ComfyUI'),
      envPath('USERPROFILE', 'Documents', 'ComfyUI')
    ]
  },
  {
    key: 'stable-diffusion-webui',
    name: 'Stable Diffusion WebUI',
    executableNames: ['webui-user.bat', 'webui.bat'],
    directoryNames: ['stable-diffusion-webui', 'sd-webui-aki-v4'],
    directPaths: [
      envPath('USERPROFILE', 'Desktop', 'stable-diffusion-webui'),
      envPath('USERPROFILE', 'Downloads', 'stable-diffusion-webui'),
      envPath('USERPROFILE', 'Documents', 'stable-diffusion-webui')
    ]
  },
  {
    key: 'fooocus',
    name: 'Fooocus',
    executableNames: ['run.bat'],
    directoryNames: ['Fooocus'],
    directPaths: [
      envPath('USERPROFILE', 'Desktop', 'Fooocus'),
      envPath('USERPROFILE', 'Downloads', 'Fooocus'),
      envPath('USERPROFILE', 'Documents', 'Fooocus')
    ]
  },
  {
    key: 'pinokio',
    name: 'Pinokio',
    executableNames: ['Pinokio.exe'],
    directoryNames: ['Pinokio', 'pinokio'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Pinokio', 'Pinokio.exe'),
      envPath('LOCALAPPDATA', 'Programs', 'pinokio', 'Pinokio.exe'),
      envPath('ProgramFiles', 'Pinokio', 'Pinokio.exe')
    ]
  },
  {
    key: 'anythingllm',
    name: 'AnythingLLM',
    executableNames: ['AnythingLLM.exe', 'Anything LLM.exe'],
    directoryNames: ['AnythingLLM', 'Anything LLM', 'anythingllm'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'AnythingLLM', 'AnythingLLM.exe'),
      envPath('LOCALAPPDATA', 'Programs', 'anythingllm', 'AnythingLLM.exe'),
      envPath('ProgramFiles', 'AnythingLLM', 'AnythingLLM.exe')
    ]
  },
  {
    key: 'jan',
    name: 'Jan',
    executableNames: ['Jan.exe'],
    directoryNames: ['Jan'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Jan', 'Jan.exe'),
      envPath('ProgramFiles', 'Jan', 'Jan.exe')
    ]
  },
  {
    key: 'cherrystudio',
    name: 'Cherry Studio',
    executableNames: ['Cherry Studio.exe', 'CherryStudio.exe'],
    directoryNames: ['Cherry Studio', 'CherryStudio'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Cherry Studio', 'Cherry Studio.exe'),
      envPath('LOCALAPPDATA', 'Programs', 'CherryStudio', 'CherryStudio.exe'),
      envPath('ProgramFiles', 'Cherry Studio', 'Cherry Studio.exe')
    ]
  },
  {
    key: 'cursor',
    name: 'Cursor',
    executableNames: ['Cursor.exe'],
    directoryNames: ['Cursor'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Cursor', 'Cursor.exe'),
      envPath('ProgramFiles', 'Cursor', 'Cursor.exe')
    ]
  },
  {
    key: 'vscode',
    name: 'VS Code',
    executableNames: ['Code.exe'],
    directoryNames: ['Microsoft VS Code', 'Visual Studio Code'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Microsoft VS Code', 'Code.exe'),
      envPath('ProgramFiles', 'Microsoft VS Code', 'Code.exe'),
      envPath('ProgramFiles(x86)', 'Microsoft VS Code', 'Code.exe')
    ]
  }
];

const skipDirectoryNames = new Set([
  '$recycle.bin',
  '.git',
  'cache',
  'caches',
  'node_modules',
  'package cache',
  'temp',
  'tmp',
  'windowsapps'
]);

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function getInstallPath(matchedPath: string, isExecutable: boolean): string {
  return isExecutable ? path.dirname(matchedPath) : matchedPath;
}

function pushMatch(matches: DetectedApp[], match: DetectedApp): void {
  const normalized = `${match.key}:${match.matchedPath}`.toLowerCase();
  const alreadyExists = matches.some((item) => `${item.key}:${item.matchedPath}`.toLowerCase() === normalized);
  if (!alreadyExists) {
    matches.push(match);
  }
}

function matchFile(pattern: AppSearchPattern, fileName: string): boolean {
  const lower = fileName.toLowerCase();
  const executableNames = pattern.executableNames?.map((item) => item.toLowerCase()) ?? [];
  if (executableNames.includes(lower)) {
    return true;
  }

  if (lower.endsWith('.lnk')) {
    const shortcutName = lower.replace(/\.lnk$/, '');
    return pattern.directoryNames?.some((name) => shortcutName.includes(name.toLowerCase())) ?? false;
  }

  return false;
}

function matchDirectory(pattern: AppSearchPattern, directoryName: string): boolean {
  const lower = directoryName.toLowerCase();
  return pattern.directoryNames?.some((name) => lower === name.toLowerCase()) ?? false;
}

function getDefaultScanRoots(): string[] {
  const userProfile = env('USERPROFILE');
  const programData = env('ProgramData');
  const roots = [
    env('ProgramFiles') ?? windowsPath('C:\\Program Files'),
    env('ProgramFiles(x86)') ?? windowsPath('C:\\Program Files (x86)'),
    env('LOCALAPPDATA'),
    env('APPDATA'),
    userProfile ? path.join(userProfile, 'Desktop') : undefined,
    userProfile ? path.join(userProfile, 'Downloads') : undefined,
    userProfile ? path.join(userProfile, 'Documents') : undefined,
    programData ? path.join(programData, 'Microsoft', 'Windows', 'Start Menu', 'Programs') : undefined,
    env('APPDATA') ? path.join(env('APPDATA') as string, 'Microsoft', 'Windows', 'Start Menu', 'Programs') : undefined
  ].filter((root): root is string => Boolean(root));

  return Array.from(new Set(roots));
}

async function scanDirectPaths(pattern: AppSearchPattern, matches: DetectedApp[]): Promise<void> {
  for (const directPath of pattern.directPaths ?? []) {
    if (!directPath || !(await pathExists(directPath))) {
      continue;
    }

    const stat = await fs.stat(directPath);
    const isExecutable = stat.isFile();
    pushMatch(matches, {
      key: pattern.key,
      name: pattern.name,
      matchedPath: directPath,
      installPath: getInstallPath(directPath, isExecutable),
      executablePath: isExecutable ? directPath : undefined,
      matchType: 'direct'
    });
  }
}

async function scanRoot(root: string, maxDepth: number, matches: DetectedApp[], maxEntries = 6000): Promise<void> {
  if (!(await pathExists(root))) {
    return;
  }

  const queue: Array<{ directory: string; depth: number }> = [{ directory: root, depth: 0 }];
  let visited = 0;

  while (queue.length > 0 && visited < maxEntries) {
    const current = queue.shift();
    if (!current) {
      break;
    }

    let entries: Dirent<string>[];
    try {
      entries = await fs.readdir(current.directory, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (visited >= maxEntries) {
        break;
      }

      visited += 1;
      const fullPath = path.join(current.directory, entry.name);

      if (entry.isDirectory()) {
        for (const pattern of appCatalog) {
          if (matchDirectory(pattern, entry.name)) {
            pushMatch(matches, {
              key: pattern.key,
              name: pattern.name,
              matchedPath: fullPath,
              installPath: fullPath,
              matchType: 'directory'
            });
          }
        }

        if (current.depth < maxDepth && !skipDirectoryNames.has(entry.name.toLowerCase())) {
          queue.push({ directory: fullPath, depth: current.depth + 1 });
        }
        continue;
      }

      if (entry.isFile()) {
        for (const pattern of appCatalog) {
          if (matchFile(pattern, entry.name)) {
            const isShortcut = entry.name.toLowerCase().endsWith('.lnk');
            pushMatch(matches, {
              key: pattern.key,
              name: pattern.name,
              matchedPath: fullPath,
              installPath: path.dirname(fullPath),
              executablePath: isShortcut ? undefined : fullPath,
              matchType: isShortcut ? 'shortcut' : 'file'
            });
          }
        }
      }
    }
  }
}

export async function scanInstalledApps(extraScanPaths: string[] = []): Promise<DetectedApp[]> {
  const matches: DetectedApp[] = [];
  await Promise.all(appCatalog.map((pattern) => scanDirectPaths(pattern, matches)));

  const roots = Array.from(new Set([...getDefaultScanRoots(), ...extraScanPaths.filter(Boolean)]));
  for (const root of roots) {
    const lower = root.toLowerCase();
    const maxDepth = lower.includes('appdata') ? 4 : 3;
    await scanRoot(root, maxDepth, matches);
  }

  return matches;
}

export function findAppsByKey(apps: DetectedApp[], key: string): DetectedApp[] {
  return apps.filter((app) => app.key === key);
}
