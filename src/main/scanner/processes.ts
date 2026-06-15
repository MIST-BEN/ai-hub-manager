import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type ProcessInfo = {
  pid: number;
  name: string;
  executablePath?: string;
  commandLine?: string;
};

function normalizeProcess(raw: Record<string, unknown>): ProcessInfo | null {
  const pid = Number(raw.ProcessId ?? raw.pid);
  const name = String(raw.Name ?? raw.name ?? '').trim();
  if (!pid || !name) {
    return null;
  }

  return {
    pid,
    name,
    executablePath: typeof raw.ExecutablePath === 'string' ? raw.ExecutablePath : undefined,
    commandLine: typeof raw.CommandLine === 'string' ? raw.CommandLine : undefined
  };
}

export async function scanWindowsProcesses(): Promise<ProcessInfo[]> {
  const script =
    'Get-CimInstance Win32_Process | Select-Object ProcessId,Name,ExecutablePath,CommandLine | ConvertTo-Json -Compress -Depth 3';
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], {
    timeout: 10000,
    windowsHide: true,
    maxBuffer: 1024 * 1024 * 50
  });

  const trimmed = String(stdout ?? '').trim();
  if (!trimmed) {
    return [];
  }

  const parsed = JSON.parse(trimmed) as Record<string, unknown> | Record<string, unknown>[];
  const rows = Array.isArray(parsed) ? parsed : [parsed];
  return rows.map(normalizeProcess).filter((processInfo): processInfo is ProcessInfo => Boolean(processInfo));
}

export async function scanUnixProcesses(): Promise<ProcessInfo[]> {
  const { stdout } = await execFileAsync('ps', ['-axo', 'pid=,comm=,args='], {
    timeout: 10000,
    maxBuffer: 1024 * 1024 * 20
  });

  return String(stdout ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line): ProcessInfo | null => {
      const match = line.match(/^(\d+)\s+(\S+)\s*(.*)$/);
      if (!match) {
        return null;
      }

      return {
        pid: Number(match[1]),
        name: match[2],
        commandLine: match[3]
      };
    })
    .filter((processInfo): processInfo is ProcessInfo => Boolean(processInfo));
}

export async function scanProcesses(): Promise<ProcessInfo[]> {
  if (process.platform === 'win32') {
    return scanWindowsProcesses();
  }

  return scanUnixProcesses();
}

export function findProcesses(
  processes: ProcessInfo[],
  options: {
    nameIncludes?: string[];
    commandIncludes?: string[];
  }
): ProcessInfo[] {
  const nameTerms = (options.nameIncludes ?? []).map((term) => term.toLowerCase());
  const commandTerms = (options.commandIncludes ?? []).map((term) => term.toLowerCase());

  return processes.filter((processInfo) => {
    const name = processInfo.name.toLowerCase();
    const commandLine = processInfo.commandLine?.toLowerCase() ?? '';
    const executablePath = processInfo.executablePath?.toLowerCase() ?? '';

    const matchesName = nameTerms.some((term) => name.includes(term));
    const matchesCommand = commandTerms.some((term) => commandLine.includes(term) || executablePath.includes(term));
    return matchesName || matchesCommand;
  });
}
