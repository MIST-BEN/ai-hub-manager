import type { AIToolStatus } from '../types/aiTool';

const statusText: Record<AIToolStatus, string> = {
  online: '在线',
  offline: '离线',
  installed: '已安装',
  'not-installed': '未安装',
  unknown: '未知'
};

type StatusBadgeProps = {
  status: AIToolStatus;
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  return <span className={`status-badge ${status}`}>{statusText[status]}</span>;
}
