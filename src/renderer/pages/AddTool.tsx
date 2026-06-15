import { FormEvent, useState } from 'react';
import type { AIToolCategory, ManualToolInput } from '../types/aiTool';
import { TOOL_CATEGORIES } from '../types/aiTool';

type AddToolProps = {
  onAdd: (input: ManualToolInput) => void;
};

function parsePorts(value: string): number[] {
  return value
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((port) => Number.isInteger(port) && port > 0 && port <= 65535);
}

export default function AddTool({ onAdd }: AddToolProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AIToolCategory>('Other');
  const [executablePath, setExecutablePath] = useState('');
  const [url, setUrl] = useState('');
  const [ports, setPorts] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onAdd({
      name,
      category,
      executablePath: executablePath.trim() || undefined,
      urls: url.trim() ? [url.trim()] : [],
      ports: parsePorts(ports),
      notes
    });

    setName('');
    setExecutablePath('');
    setUrl('');
    setPorts('');
    setNotes('');
    setCategory('Other');
  };

  return (
    <section className="page-section narrow">
      <div className="section-head">
        <div>
          <h2>手动添加工具</h2>
          <p>用于补充无法 100% 自动检测的本地工具或服务。</p>
        </div>
      </div>

      <form className="form-panel" onSubmit={handleSubmit}>
        <label>
          <span>名称</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：自定义 LLM 服务" required />
        </label>

        <label>
          <span>类型</span>
          <select value={category} onChange={(event) => setCategory(event.target.value as AIToolCategory)}>
            {TOOL_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>可执行文件路径</span>
          <input value={executablePath} onChange={(event) => setExecutablePath(event.target.value)} placeholder="C:\\Program Files\\Tool\\Tool.exe" />
        </label>

        <label>
          <span>本地服务地址</span>
          <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="http://localhost:8000" />
        </label>

        <label>
          <span>端口</span>
          <input value={ports} onChange={(event) => setPorts(event.target.value)} placeholder="8000, 9000" />
        </label>

        <label>
          <span>备注</span>
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="不会读取或展示 API Key 明文，可记录用途或启动方式。" />
        </label>

        <div className="form-actions">
          <button className="button primary" type="submit">
            保存工具
          </button>
        </div>
      </form>
    </section>
  );
}
