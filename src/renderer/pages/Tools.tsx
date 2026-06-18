import { useMemo, useState } from 'react';
import type { AITool, AIToolCategory, AIToolStatus, LocalModelFile, ModelScanResult } from '../types/aiTool';
import ToolCard from '../components/ToolCard';

type ToolsProps = {
  tools: AITool[];
  loading: boolean;
  errors: string[];
  modelScanResult: ModelScanResult | null;
  modelScanLoading: boolean;
  onRefresh: () => void;
  onScanModels: () => void;
  onLaunch: (tool: AITool) => void;
  onStop: (tool: AITool) => void;
  onOpenWeb: (tool: AITool) => void;
  onOpenFolder: (tool: AITool) => void;
  onOpenTerminal: (tool: AITool) => void;
  onRemove: (tool: AITool) => void;
};

const statusOptions: Array<{ value: 'all' | AIToolStatus; label: string }> = [
  { value: 'all', label: '全部状态' },
  { value: 'online', label: '在线' },
  { value: 'installed', label: '已安装' },
  { value: 'not-installed', label: '未安装' },
  { value: 'offline', label: '离线' },
  { value: 'unknown', label: '未知' }
];

const categoryOptions: Array<{ value: 'all' | AIToolCategory; label: string }> = [
  { value: 'all', label: '全部类型' },
  { value: 'LLM', label: 'LLM' },
  { value: 'Image', label: 'Image' },
  { value: 'Agent', label: 'Agent' },
  { value: 'IDE', label: 'IDE' },
  { value: 'KnowledgeBase', label: 'KnowledgeBase' },
  { value: 'Runtime', label: 'Runtime' },
  { value: 'Other', label: 'Other' }
];

function formatBytes(sizeBytes: number | undefined): string {
  if (!sizeBytes) {
    return '未知大小';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = sizeBytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function modelTitle(model: LocalModelFile): string {
  return model.modelName || model.fileName;
}

function ModelScanPanel({
  result,
  loading,
  onScanModels
}: {
  result: ModelScanResult | null;
  loading: boolean;
  onScanModels: () => void;
}) {
  const models = result?.models ?? [];
  const directories = result?.directories ?? [];
  const visibleModels = models.slice(0, 60);

  return (
    <div className="model-panel">
      <div className="model-panel-head">
        <div>
          <h3>本地模型文件</h3>
          <p>扫描 Ollama、LM Studio、HuggingFace、ComfyUI、Stable Diffusion 和 Fooocus 的已知模型目录。</p>
        </div>
        <button className="button" onClick={onScanModels} disabled={loading}>
          {loading ? '模型扫描中...' : '扫描模型文件'}
        </button>
      </div>

      {result ? (
        <div className="model-summary">
          <span>来源 {directories.length} 个</span>
          <span>模型 {models.length} 个</span>
          <span>用时 {result.durationMs}ms</span>
        </div>
      ) : (
        <div className="empty-state compact">点击“扫描模型文件”后，会逐步显示每个目录的扫描结果。</div>
      )}

      {directories.length ? (
        <div className="model-source-grid">
          {directories.map((directory) => (
            <div key={directory.id} className={`model-source ${directory.status}`}>
              <strong>{directory.sourceToolName}</strong>
              <span>{directory.status === 'api' ? 'API' : directory.status === 'missing' ? '目录不存在' : directory.status === 'error' ? '扫描失败' : '已扫描'}</span>
              <small title={directory.directory}>{directory.directory ?? directory.error ?? '本地接口'}</small>
              <em>{directory.models.length} 个</em>
            </div>
          ))}
        </div>
      ) : null}

      {visibleModels.length ? (
        <div className="model-list">
          {visibleModels.map((model) => (
            <div className="model-row" key={model.id}>
              <div>
                <strong title={model.filePath ?? model.fileName}>{modelTitle(model)}</strong>
                <span>{model.sourceToolName}</span>
              </div>
              <div className="model-meta">
                <span>{model.format?.toUpperCase() ?? model.detectedBy.toUpperCase()}</span>
                <span>{formatBytes(model.sizeBytes)}</span>
                {model.parameterSize ? <span>{model.parameterSize}</span> : null}
                {model.quantization ? <span>{model.quantization}</span> : null}
                {model.architecture ? <span>{model.architecture}</span> : null}
                {model.error ? <span className="warning">元数据解析失败</span> : null}
              </div>
              {model.filePath ? <code>{model.filePath}</code> : null}
            </div>
          ))}
          {models.length > visibleModels.length ? <div className="empty-state compact">还有 {models.length - visibleModels.length} 个模型未展开显示。</div> : null}
        </div>
      ) : result ? (
        <div className="empty-state compact">暂未发现 .gguf、.safetensors 或 .ckpt 模型文件。</div>
      ) : null}
    </div>
  );
}

export default function Tools({
  tools,
  loading,
  errors,
  modelScanResult,
  modelScanLoading,
  onRefresh,
  onScanModels,
  onLaunch,
  onStop,
  onOpenWeb,
  onOpenFolder,
  onOpenTerminal,
  onRemove
}: ToolsProps) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | AIToolStatus>('all');
  const [category, setCategory] = useState<'all' | AIToolCategory>('all');

  const filteredTools = useMemo(() => {
    const lowerQuery = query.trim().toLowerCase();
    return tools.filter((tool) => {
      const matchesQuery =
        !lowerQuery ||
        `${tool.name} ${tool.installPath ?? ''} ${tool.executablePath ?? ''} ${tool.configPath ?? ''} ${tool.documentationUrl ?? ''} ${tool.ports?.join(' ') ?? ''}`
          .toLowerCase()
          .includes(lowerQuery);
      const matchesStatus = status === 'all' || tool.status === status;
      const matchesCategory = category === 'all' || tool.category === category;
      return matchesQuery && matchesStatus && matchesCategory;
    });
  }, [category, query, status, tools]);

  const serviceTools = filteredTools.filter((tool) => tool.kind !== 'cli-agent');
  const cliAgentTools = filteredTools.filter((tool) => tool.kind === 'cli-agent');

  const renderToolGroup = (title: string, description: string, groupTools: AITool[]) =>
    groupTools.length ? (
      <div className="tool-group" key={title}>
        <div className="group-head">
          <div>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
          <span>{groupTools.length} 个</span>
        </div>
        <div className="tool-grid">
          {groupTools.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              onLaunch={onLaunch}
              onStop={onStop}
              onOpenWeb={onOpenWeb}
              onOpenFolder={onOpenFolder}
              onOpenTerminal={onOpenTerminal}
              onRefresh={onRefresh}
              onRemove={onRemove}
            />
          ))}
        </div>
      </div>
    ) : null;

  return (
    <section className="page-section">
      <div className="section-head">
        <div>
          <h2>工具列表</h2>
          <p>展示自动检测与手动添加的本地 AI 工具。</p>
        </div>
        <button className="button primary" onClick={onRefresh} disabled={loading}>
          {loading ? '扫描中...' : '重新扫描'}
        </button>
      </div>

      <div className="filter-bar">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索名称、路径或端口" />
        <select value={category} onChange={(event) => setCategory(event.target.value as 'all' | AIToolCategory)}>
          {categoryOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value as 'all' | AIToolStatus)}>
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {errors.length ? (
        <div className="error-list">
          <strong>扫描提示</strong>
          {errors.map((error) => (
            <span key={error}>{error}</span>
          ))}
        </div>
      ) : null}

      <ModelScanPanel result={modelScanResult} loading={modelScanLoading} onScanModels={onScanModels} />

      {filteredTools.length ? (
        <>
          {renderToolGroup('本地服务与桌面应用', 'Ollama、LM Studio、ComfyUI、Stable Diffusion、IDE 等本地工具。', serviceTools)}
          {renderToolGroup('CLI 编程助手', 'Claude Code、Codex CLI、MiMo Code 等 PATH 或 npm 全局安装的命令行工具。', cliAgentTools)}
        </>
      ) : (
        <div className="empty-state large">
          <strong>没有匹配的工具</strong>
          <span>可以修改筛选条件，或在“手动添加”里补充无法自动检测的工具。</span>
        </div>
      )}
    </section>
  );
}
