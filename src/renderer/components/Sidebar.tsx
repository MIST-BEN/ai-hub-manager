export type AppPage = 'dashboard' | 'tools' | 'add' | 'settings';

type SidebarProps = {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
};

const navItems: Array<{ page: AppPage; label: string; hint: string }> = [
  { page: 'dashboard', label: '首页', hint: '总览' },
  { page: 'tools', label: '工具列表', hint: '扫描结果' },
  { page: 'add', label: '手动添加', hint: '补充入口' },
  { page: 'settings', label: '设置', hint: '路径与端口' }
];

export default function Sidebar({ activePage, onNavigate }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">AI</div>
        <div>
          <strong>AI Hub</strong>
          <span>Manager</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <button
            key={item.page}
            className={`sidebar-link ${activePage === item.page ? 'active' : ''}`}
            onClick={() => onNavigate(item.page)}
          >
            <span>{item.label}</span>
            <small>{item.hint}</small>
          </button>
        ))}
      </nav>

      <div className="sidebar-foot">
        <strong>本地优先</strong>
        <span>配置保存在 Electron userData 下，不上传服务器。</span>
      </div>
    </aside>
  );
}
