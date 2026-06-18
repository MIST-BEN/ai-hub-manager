import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AITool, AppConfig, ManualToolInput, ModelScanDirectoryResult, ModelScanResult, ScanResult, ToolActionResult } from './types/aiTool';
import AddTool from './pages/AddTool';
import Dashboard from './pages/Dashboard';
import Settings from './pages/Settings';
import Tools from './pages/Tools';
import Sidebar, { type AppPage } from './components/Sidebar';

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function createEmptyModelScanResult(): ModelScanResult {
  return {
    models: [],
    directories: [],
    scannedAt: new Date().toISOString(),
    durationMs: 0,
    errors: []
  };
}

function mergeModelProgress(previous: ModelScanResult | null, progress: ModelScanDirectoryResult): ModelScanResult {
  const base = previous ?? createEmptyModelScanResult();
  const directories = [...base.directories.filter((directory) => directory.id !== progress.id), progress];
  return {
    ...base,
    directories,
    models: directories.flatMap((directory) => directory.models),
    errors: directories.filter((directory) => directory.error).map((directory) => `${directory.sourceToolName}: ${directory.error}`)
  };
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [modelScanResult, setModelScanResult] = useState<ModelScanResult | null>(null);
  const [modelScanLoading, setModelScanLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const showNotice = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4200);
  }, []);

  const loadConfig = useCallback(async () => {
    const nextConfig = (await window.aiHub.getConfig()) as AppConfig;
    setConfig(nextConfig);
    return nextConfig;
  }, []);

  const refreshScan = useCallback(async () => {
    setLoading(true);
    try {
      const result = (await window.aiHub.scanAll()) as ScanResult;
      setScanResult(result);
      showNotice('success', `扫描完成：发现 ${result.summary.totalTools} 个工具，用时 ${result.durationMs}ms。`);
      await loadConfig();
      return result;
    } catch (error) {
      showNotice('error', `扫描失败：${getErrorMessage(error)}`);
      return null;
    } finally {
      setLoading(false);
    }
  }, [loadConfig, showNotice]);

  useEffect(() => {
    const unsubscribe = window.aiHub.onModelScanProgress((progress) => {
      setModelScanResult((current) => mergeModelProgress(current, progress));
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        const nextConfig = (await window.aiHub.getConfig()) as AppConfig;
        if (!mounted) {
          return;
        }

        setConfig(nextConfig);
        if (nextConfig.lastScan) {
          setScanResult(nextConfig.lastScan);
        }

        if (nextConfig.settings.autoScanOnStartup) {
          await refreshScan();
        }
      } catch (error) {
        showNotice('error', `初始化失败：${getErrorMessage(error)}`);
      }
    }

    bootstrap();
    return () => {
      mounted = false;
    };
  }, [refreshScan, showNotice]);

  const tools = useMemo(() => scanResult?.tools ?? [], [scanResult]);

  const refreshModelScan = useCallback(async () => {
    setModelScanLoading(true);
    setModelScanResult(createEmptyModelScanResult());

    try {
      const result = (await window.aiHub.scanModels(tools)) as ModelScanResult;
      setModelScanResult(result);
      showNotice('success', `模型扫描完成：发现 ${result.models.length} 个模型文件。`);
    } catch (error) {
      showNotice('error', `模型扫描失败：${getErrorMessage(error)}`);
    } finally {
      setModelScanLoading(false);
    }
  }, [showNotice, tools]);

  const runToolAction = useCallback(
    async (action: 'launch' | 'stop' | 'openWeb' | 'openFolder' | 'openTerminal' | 'remove', tool: AITool) => {
      try {
        let result: ToolActionResult | AppConfig;

        if (action === 'launch') {
          result = (await window.aiHub.launchTool(tool)) as ToolActionResult;
        } else if (action === 'stop') {
          const confirmed = window.confirm(`确定要停止 ${tool.name} 吗？\n\n系统会尽量只停止路径或命令行匹配的相关进程。`);
          if (!confirmed) {
            return;
          }
          result = (await window.aiHub.stopTool(tool)) as ToolActionResult;
        } else if (action === 'openWeb') {
          const url = tool.urls?.[0];
          if (!url) {
            showNotice('error', '这个工具没有可打开的网页地址。');
            return;
          }
          result = (await window.aiHub.openWeb(url)) as ToolActionResult;
        } else if (action === 'openFolder') {
          result = (await window.aiHub.openFolder(tool)) as ToolActionResult;
        } else if (action === 'openTerminal') {
          result = (await window.aiHub.openTerminal(tool)) as ToolActionResult;
        } else {
          const confirmed = window.confirm(`确定移除手动工具 ${tool.name} 吗？`);
          if (!confirmed) {
            return;
          }
          result = (await window.aiHub.removeManualTool(tool.id)) as AppConfig;
          setConfig(result);
          await refreshScan();
          showNotice('success', '手动工具已移除。');
          return;
        }

        const actionResult = result as ToolActionResult;
        showNotice(actionResult.ok ? 'success' : 'error', actionResult.message);

        if (action === 'launch' || action === 'stop') {
          window.setTimeout(() => {
            refreshScan();
          }, 1200);
        }
      } catch (error) {
        showNotice('error', getErrorMessage(error));
      }
    },
    [refreshScan, showNotice]
  );

  const addManualTool = useCallback(
    async (input: ManualToolInput) => {
      if (!input.name.trim()) {
        showNotice('error', '请填写工具名称。');
        return;
      }

      try {
        const nextConfig = (await window.aiHub.addManualTool(input)) as AppConfig;
        setConfig(nextConfig);
        showNotice('success', '手动工具已添加。');
        setActivePage('tools');
        await refreshScan();
      } catch (error) {
        showNotice('error', getErrorMessage(error));
      }
    },
    [refreshScan, showNotice]
  );

  const updateSettings = useCallback(
    async (settings: Partial<AppConfig['settings']>) => {
      try {
        const nextConfig = (await window.aiHub.updateSettings(settings)) as AppConfig;
        setConfig(nextConfig);
        showNotice('success', '设置已保存。');
      } catch (error) {
        showNotice('error', getErrorMessage(error));
      }
    },
    [showNotice]
  );

  const importConfig = useCallback(async () => {
    const result = (await window.aiHub.importConfig()) as ToolActionResult;
    showNotice(result.ok ? 'success' : 'info', result.message);
    if (result.ok) {
      await loadConfig();
      await refreshScan();
    }
  }, [loadConfig, refreshScan, showNotice]);

  const exportConfig = useCallback(async () => {
    const result = (await window.aiHub.exportConfig()) as ToolActionResult;
    showNotice(result.ok ? 'success' : 'info', result.message);
  }, [showNotice]);

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      <main className="main-panel">
        <header className="topbar">
          <div>
            <p className="eyebrow">Windows 本地 AI 工具面板</p>
            <h1>AI Hub Manager</h1>
          </div>
          <div className="topbar-actions">
            <button className="button ghost" onClick={() => setActivePage('add')}>
              手动添加
            </button>
            <button className="button primary" onClick={refreshScan} disabled={loading}>
              {loading ? '扫描中...' : '重新扫描'}
            </button>
          </div>
        </header>

        {notice ? <div className={`notice ${notice.type}`}>{notice.text}</div> : null}

        {activePage === 'dashboard' ? <Dashboard scanResult={scanResult} loading={loading} onRefresh={refreshScan} /> : null}
        {activePage === 'tools' ? (
          <Tools
            tools={tools}
            loading={loading}
            errors={scanResult?.errors ?? []}
            onRefresh={refreshScan}
            onLaunch={(tool) => runToolAction('launch', tool)}
            onStop={(tool) => runToolAction('stop', tool)}
            onOpenWeb={(tool) => runToolAction('openWeb', tool)}
            onOpenFolder={(tool) => runToolAction('openFolder', tool)}
            onOpenTerminal={(tool) => runToolAction('openTerminal', tool)}
            onRemove={(tool) => runToolAction('remove', tool)}
            modelScanResult={modelScanResult}
            modelScanLoading={modelScanLoading}
            onScanModels={refreshModelScan}
          />
        ) : null}
        {activePage === 'add' ? <AddTool onAdd={addManualTool} /> : null}
        {activePage === 'settings' && config ? (
          <Settings config={config} onUpdateSettings={updateSettings} onExport={exportConfig} onImport={importConfig} />
        ) : null}
      </main>
    </div>
  );
}
