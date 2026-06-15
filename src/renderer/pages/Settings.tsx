import { FormEvent, useEffect, useState } from 'react';
import type { AppConfig, ScanSettings } from '../types/aiTool';

type SettingsProps = {
  config: AppConfig;
  onUpdateSettings: (settings: Partial<ScanSettings>) => void;
  onExport: () => void;
  onImport: () => void;
};

function parsePort(value: string): number | null {
  const port = Number(value.trim());
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
}

export default function Settings({ config, onUpdateSettings, onExport, onImport }: SettingsProps) {
  const [scanPaths, setScanPaths] = useState<string[]>(config.settings.scanPaths);
  const [customPorts, setCustomPorts] = useState<number[]>(config.settings.customPorts);
  const [autoScanOnStartup, setAutoScanOnStartup] = useState(config.settings.autoScanOnStartup);
  const [newPath, setNewPath] = useState('');
  const [newPort, setNewPort] = useState('');

  useEffect(() => {
    setScanPaths(config.settings.scanPaths);
    setCustomPorts(config.settings.customPorts);
    setAutoScanOnStartup(config.settings.autoScanOnStartup);
  }, [config]);

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    onUpdateSettings({
      scanPaths,
      customPorts,
      autoScanOnStartup
    });
  };

  const addPath = () => {
    const clean = newPath.trim();
    if (!clean) {
      return;
    }
    setScanPaths((current) => Array.from(new Set([...current, clean])));
    setNewPath('');
  };

  const addPort = () => {
    const port = parsePort(newPort);
    if (!port) {
      return;
    }
    setCustomPorts((current) => Array.from(new Set([...current, port])).sort((a, b) => a - b));
    setNewPort('');
  };

  return (
    <section className="page-section narrow">
      <div className="section-head">
        <div>
          <h2>设置</h2>
          <p>管理自定义扫描路径、服务端口和本地配置文件。</p>
        </div>
      </div>

      <form className="form-panel" onSubmit={handleSave}>
        <div className="settings-block">
          <h3>扫描路径</h3>
          <div className="inline-input">
            <input value={newPath} onChange={(event) => setNewPath(event.target.value)} placeholder="例如：D:\\AI\\Tools" />
            <button className="button" type="button" onClick={addPath}>
              添加路径
            </button>
          </div>
          <div className="list-editor">
            {scanPaths.length ? (
              scanPaths.map((item) => (
                <div key={item}>
                  <code>{item}</code>
                  <button type="button" onClick={() => setScanPaths((current) => current.filter((path) => path !== item))}>
                    移除
                  </button>
                </div>
              ))
            ) : (
              <span>未添加自定义路径，将使用 Windows 常见安装目录。</span>
            )}
          </div>
        </div>

        <div className="settings-block">
          <h3>自定义端口</h3>
          <div className="inline-input">
            <input value={newPort} onChange={(event) => setNewPort(event.target.value)} placeholder="例如：5000" />
            <button className="button" type="button" onClick={addPort}>
              添加端口
            </button>
          </div>
          <div className="list-editor compact">
            {customPorts.length ? (
              customPorts.map((item) => (
                <div key={item}>
                  <code>{item}</code>
                  <button type="button" onClick={() => setCustomPorts((current) => current.filter((port) => port !== item))}>
                    移除
                  </button>
                </div>
              ))
            ) : (
              <span>未添加自定义端口。</span>
            )}
          </div>
        </div>

        <label className="checkbox-row">
          <input type="checkbox" checked={autoScanOnStartup} onChange={(event) => setAutoScanOnStartup(event.target.checked)} />
          <span>启动时自动扫描</span>
        </label>

        <div className="form-actions split">
          <div>
            <button className="button" type="button" onClick={onExport}>
              导出配置 JSON
            </button>
            <button className="button" type="button" onClick={onImport}>
              导入配置 JSON
            </button>
          </div>
          <button className="button primary" type="submit">
            保存设置
          </button>
        </div>
      </form>
    </section>
  );
}
