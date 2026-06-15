import type { ScanResult } from '../types/aiTool';

type DashboardProps = {
  scanResult: ScanResult | null;
  loading: boolean;
  onRefresh: () => void;
};

const emptySummary = {
  totalTools: 0,
  onlineTools: 0,
  installedTools: 0,
  offlineOrUnknownTools: 0,
  localModels: 0,
  dockerContainers: 0
};

export default function Dashboard({ scanResult, loading, onRefresh }: DashboardProps) {
  const summary = scanResult?.summary ?? emptySummary;
  const categoryCount = new Map<string, number>();
  for (const tool of scanResult?.tools ?? []) {
    categoryCount.set(tool.category, (categoryCount.get(tool.category) ?? 0) + 1);
  }

  return (
    <section className="page-section">
      <div className="section-head">
        <div>
          <h2>本地 AI 环境总览</h2>
          <p>启动时自动扫描一次，也可以随时手动刷新。</p>
        </div>
        <button className="button primary" onClick={onRefresh} disabled={loading}>
          {loading ? '扫描中...' : '立即扫描'}
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span>已检测工具</span>
          <strong>{summary.totalTools}</strong>
        </div>
        <div className="stat-card online">
          <span>在线服务</span>
          <strong>{summary.onlineTools}</strong>
        </div>
        <div className="stat-card">
          <span>本地模型</span>
          <strong>{summary.localModels}</strong>
        </div>
        <div className="stat-card">
          <span>Docker 容器</span>
          <strong>{summary.dockerContainers}</strong>
        </div>
        <div className="stat-card warning">
          <span>离线/未知</span>
          <strong>{summary.offlineOrUnknownTools}</strong>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel-block">
          <h3>最近检测</h3>
          {scanResult ? (
            <div className="scan-facts">
              <p>
                扫描时间：<strong>{new Date(scanResult.scannedAt).toLocaleString()}</strong>
              </p>
              <p>
                扫描耗时：<strong>{scanResult.durationMs}ms</strong>
              </p>
              <p>
                命令状态：
                <strong>
                  {scanResult.commandStatus
                    .filter((command) => command.available)
                    .map((command) => command.name)
                    .join(', ') || '未检测到常用命令'}
                </strong>
              </p>
            </div>
          ) : (
            <div className="empty-state">
              <strong>还没有扫描结果</strong>
              <span>点击“立即扫描”开始检测本机 AI 工具。</span>
            </div>
          )}
        </div>

        <div className="panel-block">
          <h3>工具类型</h3>
          {categoryCount.size ? (
            <div className="category-bars">
              {Array.from(categoryCount.entries()).map(([category, count]) => (
                <div className="category-row" key={category}>
                  <span>{category}</span>
                  <div>
                    <i style={{ width: `${Math.max(12, (count / Math.max(1, summary.totalTools)) * 100)}%` }} />
                  </div>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state compact">扫描后这里会显示类型分布。</div>
          )}
        </div>
      </div>
    </section>
  );
}
