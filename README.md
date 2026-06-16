# AI Hub Manager

一个用于 Windows 的本地 AI 工具管理器，可以扫描、管理和启动 Ollama、LM Studio、Open WebUI、ComfyUI、Stable Diffusion 等本地 AI 工具。

## 下载方式

前往 GitHub 右侧 **Releases** 下载最新版：

- 下载 `AI Hub Manager Setup.exe` 安装版
- 或下载 `AI Hub Manager Portable.exe` 免安装版
- 或下载 `.zip` 压缩包，解压后直接运行

## 安装方式

- 安装版：双击 `AI Hub Manager Setup.exe`，按安装向导完成安装。
- 免安装版：下载 portable 版本后直接运行。
- ZIP 版本：解压后运行 `AI Hub Manager.exe`。

## 功能列表

- 自动扫描本机 AI 工具
- 检测运行状态
- 检测端口
- 检测本地模型
- 启动工具
- 停止工具
- 打开 Web UI
- 手动添加工具
- 导入/导出配置

## 支持检测的工具

- Ollama：命令、进程、`11434` 端口、`/api/tags` 模型列表
- LM Studio：常见安装路径、进程、`1234` OpenAI-compatible API
- Open WebUI：`3000`、`8080` 端口和 Docker 容器
- ComfyUI：`8188` 端口、目录名和 Python 命令行
- Stable Diffusion WebUI / AUTOMATIC1111：`7860` 端口、目录名和启动脚本
- Fooocus：`7865` 端口和常见目录
- Pinokio、AnythingLLM、Jan、Cherry Studio
- Cursor、VS Code 等开发 AI 工具

## 截图

截图待补充：`docs/screenshots/main.png`

## 本地开发

```bash
npm install
npm run dev
npm run build
npm run dist:win
```

常用脚本：

- `npm run dev`：启动 Electron + Vite 开发模式
- `npm run build`：构建前端和 Electron 主进程
- `npm run dist:win`：生成 Windows 安装包、portable 免安装版和 ZIP 包

## 发布新版本

项目使用 GitHub Actions 自动发布 Windows 桌面端构建产物。发布步骤见 [docs/RELEASE.md](docs/RELEASE.md)。

简版流程：

```bash
git add .
git commit -m "chore: release v0.1.0"
git tag v0.1.0
git push origin main --tags
```

推送 `v*.*.*` 标签后，GitHub Actions 会在 `windows-latest` 上运行构建，并把安装包、portable 和 ZIP 上传到 GitHub Release。

## 隐私与安全

- 所有数据只保存在本地 Electron `userData/ai-hub-manager/config.json`。
- 不上传扫描结果到服务器。
- 不读取、不展示 API Key 明文。
- Cursor、VS Code、Cherry Studio 等工具只检测安装路径和进程，不读取个人配置。
- 打开网页时仅允许 `localhost`、`127.0.0.1`、`::1` 的 `http/https` 地址，禁止 `file://`、`cmd://`、`powershell://` 等协议。
- 启动工具时只启动本地可执行文件或已知脚本文件路径，不支持执行任意 shell 字符串。

## Roadmap

- 自动更新
- macOS 支持
- Linux 支持
- 插件市场
- 更多 AI 工具识别规则
