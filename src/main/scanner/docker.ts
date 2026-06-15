import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { DockerContainerInfo } from '@shared/aiTool';

const execFileAsync = promisify(execFile);

type DockerPsRow = {
  ID?: string;
  Names?: string;
  Image?: string;
  Status?: string;
  Ports?: string;
};

export async function scanDockerContainers(dockerAvailable: boolean): Promise<DockerContainerInfo[]> {
  if (!dockerAvailable) {
    return [];
  }

  const { stdout } = await execFileAsync('docker', ['ps', '-a', '--format', '{{json .}}'], {
    timeout: 6000,
    windowsHide: true,
    maxBuffer: 1024 * 1024 * 8
  });

  return String(stdout ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line): DockerContainerInfo | null => {
      try {
        const row = JSON.parse(line) as DockerPsRow;
        return {
          id: row.ID ?? '',
          name: row.Names ?? '',
          image: row.Image,
          status: row.Status,
          ports: row.Ports,
          running: String(row.Status ?? '').toLowerCase().includes('up')
        };
      } catch {
        return null;
      }
    })
    .filter((row): row is DockerContainerInfo => Boolean(row && row.id && row.name));
}

export function findDockerContainers(containers: DockerContainerInfo[], terms: string[]): DockerContainerInfo[] {
  const normalizedTerms = terms.map((term) => term.toLowerCase());
  return containers.filter((container) => {
    const haystack = `${container.name} ${container.image ?? ''}`.toLowerCase();
    return normalizedTerms.some((term) => haystack.includes(term));
  });
}
