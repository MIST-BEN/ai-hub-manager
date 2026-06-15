import net from 'node:net';

export type PortScanResult = {
  port: number;
  host: string;
  open: boolean;
  error?: string;
};

export const DEFAULT_AI_PORTS = [11434, 1234, 3000, 3001, 8080, 8188, 7860, 7865, 1337];

export function isPortOpen(port: number, host = '127.0.0.1', timeoutMs = 650): Promise<PortScanResult> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (result: PortScanResult): void => {
      if (settled) {
        return;
      }

      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);

    socket.once('connect', () => {
      finish({ port, host, open: true });
    });

    socket.once('timeout', () => {
      finish({ port, host, open: false, error: 'timeout' });
    });

    socket.once('error', (error) => {
      finish({ port, host, open: false, error: error.message });
    });

    socket.connect(port, host);
  });
}

export async function scanPorts(ports: number[], host = '127.0.0.1'): Promise<PortScanResult[]> {
  const uniquePorts = Array.from(
    new Set(
      ports
        .map((port) => Number(port))
        .filter((port) => Number.isInteger(port) && port > 0 && port <= 65535)
    )
  ).sort((a, b) => a - b);

  return Promise.all(uniquePorts.map((port) => isPortOpen(port, host)));
}

export function getPortResult(results: PortScanResult[], port: number): PortScanResult | undefined {
  return results.find((result) => result.port === port);
}

export function isKnownPortOpen(results: PortScanResult[], port: number): boolean {
  return getPortResult(results, port)?.open === true;
}
