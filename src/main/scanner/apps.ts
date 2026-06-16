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

function platformPath(platforms: NodeJS.Platform[], targetPath: string): string | undefined {
  return platforms.includes(process.platform) ? targetPath : undefined;
}

function homePath(...parts: string[]): string | undefined {
  const home = env('HOME') ?? env('USERPROFILE');
  return home ? path.join(home, ...parts) : undefined;
}

const appCatalog: AppSearchPattern[] = [
  {
    key: 'ollama',
    name: 'Ollama',
    executableNames: ['ollama.exe', 'ollama app.exe', 'ollama'],
    directoryNames: ['Ollama', 'Ollama.app'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Ollama', 'ollama app.exe'),
      envPath('LOCALAPPDATA', 'Programs', 'Ollama', 'ollama.exe'),
      envPath('LOCALAPPDATA', 'Ollama', 'ollama.exe'),
      envPath('ProgramFiles', 'Ollama', 'ollama.exe'),
      platformPath(['darwin'], '/Applications/Ollama.app'),
      platformPath(['linux', 'darwin'], '/usr/local/bin/ollama'),
      platformPath(['darwin'], '/opt/homebrew/bin/ollama'),
      platformPath(['linux'], '/usr/bin/ollama'),
      homePath('.local', 'bin', 'ollama')
    ]
  },
  {
    key: 'lmstudio',
    name: 'LM Studio',
    executableNames: ['LM Studio.exe', 'lmstudio', 'lm-studio'],
    directoryNames: ['LM Studio', 'LM Studio.app', 'lm-studio'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'LM Studio', 'LM Studio.exe'),
      envPath('ProgramFiles', 'LM Studio', 'LM Studio.exe'),
      platformPath(['darwin'], '/Applications/LM Studio.app'),
      homePath('Applications', 'LM Studio.app')
    ]
  },
  {
    key: 'comfyui',
    name: 'ComfyUI',
    directoryNames: ['ComfyUI'],
    directPaths: [
      envPath('USERPROFILE', 'Desktop', 'ComfyUI'),
      envPath('USERPROFILE', 'Downloads', 'ComfyUI'),
      envPath('USERPROFILE', 'Documents', 'ComfyUI'),
      homePath('ComfyUI'),
      homePath('Downloads', 'ComfyUI'),
      platformPath(['linux', 'darwin'], '/opt/ComfyUI')
    ]
  },
  {
    key: 'stable-diffusion-webui',
    name: 'Stable Diffusion WebUI',
    executableNames: ['webui-user.bat', 'webui.bat', 'webui.sh'],
    directoryNames: ['stable-diffusion-webui', 'sd-webui-aki-v4'],
    directPaths: [
      envPath('USERPROFILE', 'Desktop', 'stable-diffusion-webui'),
      envPath('USERPROFILE', 'Downloads', 'stable-diffusion-webui'),
      envPath('USERPROFILE', 'Documents', 'stable-diffusion-webui'),
      homePath('stable-diffusion-webui'),
      homePath('Downloads', 'stable-diffusion-webui'),
      platformPath(['linux', 'darwin'], '/opt/stable-diffusion-webui')
    ]
  },
  {
    key: 'fooocus',
    name: 'Fooocus',
    executableNames: ['run.bat', 'run.sh'],
    directoryNames: ['Fooocus'],
    directPaths: [
      envPath('USERPROFILE', 'Desktop', 'Fooocus'),
      envPath('USERPROFILE', 'Downloads', 'Fooocus'),
      envPath('USERPROFILE', 'Documents', 'Fooocus'),
      homePath('Fooocus'),
      homePath('Downloads', 'Fooocus'),
      platformPath(['linux', 'darwin'], '/opt/Fooocus')
    ]
  },
  {
    key: 'pinokio',
    name: 'Pinokio',
    executableNames: ['Pinokio.exe', 'pinokio'],
    directoryNames: ['Pinokio', 'Pinokio.app', 'pinokio'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Pinokio', 'Pinokio.exe'),
      envPath('LOCALAPPDATA', 'Programs', 'pinokio', 'Pinokio.exe'),
      envPath('ProgramFiles', 'Pinokio', 'Pinokio.exe'),
      platformPath(['darwin'], '/Applications/Pinokio.app'),
      homePath('Applications', 'Pinokio.app')
    ]
  },
  {
    key: 'anythingllm',
    name: 'AnythingLLM',
    executableNames: ['AnythingLLM.exe', 'Anything LLM.exe', 'anythingllm'],
    directoryNames: ['AnythingLLM', 'Anything LLM', 'AnythingLLM.app', 'anythingllm'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'AnythingLLM', 'AnythingLLM.exe'),
      envPath('LOCALAPPDATA', 'Programs', 'anythingllm', 'AnythingLLM.exe'),
      envPath('ProgramFiles', 'AnythingLLM', 'AnythingLLM.exe'),
      platformPath(['darwin'], '/Applications/AnythingLLM.app'),
      homePath('Applications', 'AnythingLLM.app')
    ]
  },
  {
    key: 'jan',
    name: 'Jan',
    executableNames: ['Jan.exe', 'jan'],
    directoryNames: ['Jan', 'Jan.app'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Jan', 'Jan.exe'),
      envPath('ProgramFiles', 'Jan', 'Jan.exe'),
      platformPath(['darwin'], '/Applications/Jan.app'),
      homePath('Applications', 'Jan.app')
    ]
  },
  {
    key: 'cherrystudio',
    name: 'Cherry Studio',
    executableNames: ['Cherry Studio.exe', 'CherryStudio.exe', 'cherry-studio'],
    directoryNames: ['Cherry Studio', 'Cherry Studio.app', 'CherryStudio'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Cherry Studio', 'Cherry Studio.exe'),
      envPath('LOCALAPPDATA', 'Programs', 'CherryStudio', 'CherryStudio.exe'),
      envPath('ProgramFiles', 'Cherry Studio', 'Cherry Studio.exe'),
      platformPath(['darwin'], '/Applications/Cherry Studio.app'),
      homePath('Applications', 'Cherry Studio.app')
    ]
  },
  {
    key: 'cursor',
    name: 'Cursor',
    executableNames: ['Cursor.exe', 'cursor'],
    directoryNames: ['Cursor', 'Cursor.app'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Cursor', 'Cursor.exe'),
      envPath('ProgramFiles', 'Cursor', 'Cursor.exe'),
      platformPath(['darwin'], '/Applications/Cursor.app'),
      homePath('Applications', 'Cursor.app'),
      platformPath(['linux'], '/usr/bin/cursor'),
      platformPath(['linux'], '/usr/local/bin/cursor'),
      homePath('.local', 'bin', 'cursor')
    ]
  },
  {
    key: 'vscode',
    name: 'VS Code',
    executableNames: ['Code.exe', 'code'],
    directoryNames: ['Microsoft VS Code', 'Visual Studio Code', 'Visual Studio Code.app'],
    directPaths: [
      envPath('LOCALAPPDATA', 'Programs', 'Microsoft VS Code', 'Code.exe'),
      envPath('ProgramFiles', 'Microsoft VS Code', 'Code.exe'),
      envPath('ProgramFiles(x86)', 'Microsoft VS Code', 'Code.exe'),
      platformPath(['darwin'], '/Applications/Visual Studio Code.app'),
      homePath('Applications', 'Visual Studio Code.app'),
      platformPath(['linux'], '/usr/bin/code'),
      platformPath(['linux'], '/usr/local/bin/code'),
      homePath('.local', 'bin', 'code')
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
  'windowsapps',
  'snap',
  'flatpak'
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

  if (lower.endsWith('.desktop')) {
    const desktopName = lower.replace(/\.desktop$/, '').replace(/[-_]/g, ' ');
    return pattern.directoryNames?.some((name) => desktopName.includes(name.toLowerCase().replace(/[-_]/g, ' '))) ?? false;
  }

  return false;
}

function matchDirectory(pattern: AppSearchPattern, directoryName: string): boolean {
  const lower = directoryName.toLowerCase();
  return pattern.directoryNames?.some((name) => lower === name.toLowerCase() || lower === `${name.toLowerCase()}.app`) ?? false;
}

function getDefaultScanRoots(): string[] {
  const userProfile = env('USERPROFILE');
  const programData = env('ProgramData');
  const windowsRoots = [
    env('ProgramFiles') ?? windowsPath('C:\\Program Files'),
    env('ProgramFiles(x86)') ?? windowsPath('C:\\Program Files (x86)'),
    env('LOCALAPPDATA'),
    env('APPDATA'),
    userProfile ? path.join(userProfile, 'Desktop') : undefined,
    userProfile ? path.join(userProfile, 'Downloads') : undefined,
    userProfile ? path.join(userProfile, 'Documents') : undefined,
    programData ? path.join(programData, 'Microsoft', 'Windows', 'Start Menu', 'Programs') : undefined,
    env('APPDATA') ? path.join(env('APPDATA') as string, 'Microsoft', 'Windows', 'Start Menu', 'Programs') : undefined
  ];

  const macRoots = [
    platformPath(['darwin'], '/Applications'),
    homePath('Applications'),
    platformPath(['darwin'], '/usr/local/bin'),
    platformPath(['darwin'], '/opt/homebrew/bin'),
    platformPath(['darwin'], '/opt')
  ];

  const linuxRoots = [
    platformPath(['linux'], '/usr/bin'),
    platformPath(['linux'], '/usr/local/bin'),
    homePath('.local', 'bin'),
    platformPath(['linux'], '/opt'),
    platformPath(['linux'], '/usr/share/applications')
  ];

  const roots = [...windowsRoots, ...macRoots, ...linuxRoots].filter((root): root is string => Boolean(root));

  return Array.from(new Set(roots));
}

async function scanDirectPaths(pattern: AppSearchPattern, matches: DetectedApp[]): Promise<void> {
  for (const directPath of pattern.directPaths ?? []) {
    if (!directPath || !(await pathExists(directPath))) {
      continue;
    }

    const stat = await fs.stat(directPath);
    const isMacApp = process.platform === 'darwin' && directPath.toLowerCase().endsWith('.app');
    const isExecutable = stat.isFile();
    pushMatch(matches, {
      key: pattern.key,
      name: pattern.name,
      matchedPath: directPath,
      installPath: getInstallPath(directPath, isExecutable),
      executablePath: isExecutable || isMacApp ? directPath : undefined,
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
            const isMacApp = process.platform === 'darwin' && entry.name.toLowerCase().endsWith('.app');
            pushMatch(matches, {
              key: pattern.key,
              name: pattern.name,
              matchedPath: fullPath,
              installPath: fullPath,
              executablePath: isMacApp ? fullPath : undefined,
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
    const maxDepth = lower.includes('appdata') || lower === '/opt' ? 4 : 3;
    await scanRoot(root, maxDepth, matches);
  }

  return matches;
}

export function findAppsByKey(apps: DetectedApp[], key: string): DetectedApp[] {
  return apps.filter((app) => app.key === key);
}
