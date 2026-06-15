import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { CommandInfo } from '@shared/aiTool';

const execFileAsync = promisify(execFile);

const VERSION_ARGS: Record<string, string[]> = {
  docker: ['--version'],
  git: ['--version'],
  node: ['--version'],
  npm: ['--version'],
  ollama: ['--version'],
  python: ['--version']
};

export async function runCommand(
  command: string,
  args: string[] = [],
  timeoutMs = 2500
): Promise<{ stdout: string; stderr: string }> {
  const { stdout, stderr } = await execFileAsync(command, args, {
    timeout: timeoutMs,
    windowsHide: true,
    maxBuffer: 1024 * 1024 * 8
  });

  return {
    stdout: String(stdout ?? ''),
    stderr: String(stderr ?? '')
  };
}

export async function findCommandPath(command: string): Promise<string | undefined> {
  try {
    const lookup = process.platform === 'win32' ? 'where.exe' : 'command';
    const args = process.platform === 'win32' ? [command] : ['-v', command];
    const result = await runCommand(lookup, args, 2500);
    return result.stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)[0];
  } catch {
    return undefined;
  }
}

export async function getCommandVersion(command: string): Promise<string | undefined> {
  const args = VERSION_ARGS[command];
  if (!args) {
    return undefined;
  }

  try {
    const result = await runCommand(command, args, 2500);
    return (result.stdout || result.stderr).split(/\r?\n/)[0]?.trim();
  } catch {
    return undefined;
  }
}

export async function scanCommand(command: string): Promise<CommandInfo> {
  const path = await findCommandPath(command);
  if (!path) {
    return {
      name: command,
      available: false
    };
  }

  return {
    name: command,
    available: true,
    path,
    version: await getCommandVersion(command)
  };
}

export async function scanCommands(commands: string[] = ['ollama', 'python', 'docker', 'git', 'node', 'npm']): Promise<CommandInfo[]> {
  const uniqueCommands = Array.from(new Set(commands.map((command) => command.trim()).filter(Boolean)));
  return Promise.all(uniqueCommands.map((command) => scanCommand(command)));
}
