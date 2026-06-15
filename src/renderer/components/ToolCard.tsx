import type { AITool } from '../types/aiTool';
import StatusBadge from './StatusBadge';

type ToolCardProps = {
  tool: AITool;
  onLaunch: (tool: AITool) => void;
  onStop: (tool: AITool) => void;
  onOpenWeb: (tool: AITool) => void;
  onOpenFolder: (tool: AITool) => void;
  onRefresh: () => void;
  onRemove: (tool: AITool) => void;
};

function valueOrEmpty(value: string | undefined): string {
  return value || '未检测到';
}

export default function ToolCard({ tool, onLaunch, onStop, onOpenWeb, onOpenFolder, onRefresh, onRemove }: ToolCardProps) {
  return (
    <article className="tool-card">
      <div className="tool-card-head">
        <div>
          <div className="tool-title-row">
            <h3>{tool.name}</h3>
            {tool.source === 'manual' ? <span className="source-pill">手动</span> : <span className="source-pill auto">自动</span>}
          </div>
          <p>{tool.category}</p>
        </div>
        <StatusBadge status={tool.status} />
      </div>

      <div className="tool-meta">
        <div>
          <span>路径</span>
          <strong title={tool.installPath ?? tool.executablePath}>{valueOrEmpty(tool.installPath ?? tool.executablePath)}</strong>
        </div>
        <div>
          <span>端口</span>
          <strong>{tool.ports?.length ? tool.ports.join(', ') : '未设置'}</strong>
        </div>
        <div>
          <span>进程</span>
          <strong>{valueOrEmpty(tool.processName)}</strong>
        </div>
        <div>
          <span>更新时间</span>
          <strong>{new Date(tool.lastDetectedAt).toLocaleString()}</strong>
        </div>
      </div>

      {tool.urls?.length ? (
        <div className="inline-list">
          <span>网页</span>
          {tool.urls.map((url) => (
            <code key={url}>{url}</code>
          ))}
        </div>
      ) : null}

      {tool.models?.length ? (
        <div className="chip-section">
          <span>模型</span>
          <div className="chip-list">
            {tool.models.slice(0, 8).map((model) => (
              <span className="chip" key={model}>
                {model}
              </span>
            ))}
            {tool.models.length > 8 ? <span className="chip muted">+{tool.models.length - 8}</span> : null}
          </div>
        </div>
      ) : null}

      {tool.detection?.length ? (
        <div className="chip-section subtle">
          <span>检测信号</span>
          <div className="chip-list">
            {tool.detection.map((signal) => (
              <span className="chip muted" key={signal}>
                {signal}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {tool.notes ? <p className="tool-notes">{tool.notes}</p> : null}

      <div className="tool-actions">
        <button className="button small" onClick={() => onLaunch(tool)} disabled={!tool.actions.launch}>
          启动
        </button>
        <button className="button small danger" onClick={() => onStop(tool)} disabled={!tool.actions.stop}>
          停止
        </button>
        <button className="button small" onClick={() => onOpenWeb(tool)} disabled={!tool.actions.openWeb}>
          打开网页
        </button>
        <button className="button small" onClick={() => onOpenFolder(tool)} disabled={!tool.actions.openFolder}>
          打开文件夹
        </button>
        <button className="button small ghost" onClick={onRefresh}>
          重新检测
        </button>
        {tool.source === 'manual' ? (
          <button className="button small ghost danger-text" onClick={() => onRemove(tool)}>
            移除
          </button>
        ) : null}
      </div>
    </article>
  );
}
