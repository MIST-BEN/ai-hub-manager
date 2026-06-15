import { useMemo, useState } from 'react';
import type { AITool, AIToolCategory, AIToolStatus } from '../types/aiTool';
import ToolCard from '../components/ToolCard';

type ToolsProps = {
  tools: AITool[];
  loading: boolean;
  errors: string[];
  onRefresh: () => void;
  onLaunch: (tool: AITool) => void;
  onStop: (tool: AITool) => void;
  onOpenWeb: (tool: AITool) => void;
  onOpenFolder: (tool: AITool) => void;
  onRemove: (tool: AITool) => void;
};

const statusOptions: Array<{ value: 'all' | AIToolStatus; label: string }> = [
  { value: 'all', label: '全部状态' },
  { value: 'online', label: '在线' },
  { value: 'installed', label: '已安装' },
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

export default function Tools({ tools, loading, errors, onRefresh, onLaunch, onStop, onOpenWeb, onOpenFolder, onRemove }: ToolsProps) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | AIToolStatus>('all');
  const [category, setCategory] = useState<'all' | AIToolCategory>('all');

  const filteredTools = useMemo(() => {
    const lowerQuery = query.trim().toLowerCase();
    return tools.filter((tool) => {
      const matchesQuery =
        !lowerQuery ||
        `${tool.name} ${tool.installPath ?? ''} ${tool.executablePath ?? ''} ${tool.ports?.join(' ') ?? ''}`
          .toLowerCase()
          .includes(lowerQuery);
      const matchesStatus = status === 'all' || tool.status === status;
      const matchesCategory = category === 'all' || tool.category === category;
      return matchesQuery && matchesStatus && matchesCategory;
    });
  }, [category, query, status, tools]);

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

      {filteredTools.length ? (
        <div className="tool-grid">
          {filteredTools.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              onLaunch={onLaunch}
              onStop={onStop}
              onOpenWeb={onOpenWeb}
              onOpenFolder={onOpenFolder}
              onRefresh={onRefresh}
              onRemove={onRemove}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state large">
          <strong>没有匹配的工具</strong>
          <span>可以修改筛选条件，或在“手动添加”里补充无法自动检测的工具。</span>
        </div>
      )}
    </section>
  );
}
