# AI Hub Manager

一个跨平台本地 AI 工具管理器，用于扫描、管理和启动 Ollama、LM Studio、Open WebUI、ComfyUI、Stable Diffusion 等本地 AI 工具。

## 支持平台

- Windows：完整支持
- macOS：实验性支持
- Linux：实验性支持

## 下载方式

前往 [GitHub Releases 最新版](https://github.com/MIST-BEN/ai-hub-manager/releases/latest) 下载对应平台的桌面端安装包。

### Windows

- 下载 `AI Hub Manager Setup x.x.x.exe` 安装版
- 或下载 `AI Hub Manager Portable x.x.x.exe` 免安装版
- 或下载 `AI Hub Manager-x.x.x-win-x64.zip`，解压后运行 `AI Hub Manager.exe`

### macOS

- Apple Silicon 芯片下载 `AI Hub Manager-x.x.x-mac-arm64.dmg`
- Intel 芯片下载 `AI Hub Manager-x.x.x-mac-x64.dmg`
- 也可以下载 `AI Hub Manager-x.x.x-mac-arm64.zip` 或 `AI Hub Manager-x.x.x-mac-x64.zip`

macOS 包目前未使用 Apple Developer 证书签名。首次打开时如果提示“无法验证开发者”，可以右键点击 `AI Hub Manager.app`，选择“打开”，再确认打开。也可以在终端执行：

```bash
xattr -dr com.apple.quarantine "/Applications/AI Hub Manager.app"
```

这是开源未签名 App 的常见限制，不代表软件一定存在问题。

### Linux

- 推荐下载 `AI Hub Manager-x.x.x-linux-x64.AppImage`
- Debian / Ubuntu 用户可以下载 `AI Hub Manager-x.x.x-linux-x64.deb`
- 其他发行版可以下载 `AI Hub Manager-x.x.x-linux-x64.tar.gz`

## 安装方式

- Windows 安装版：双击 `AI Hub Manager Setup x.x.x.exe`，按安装向导完成安装
- Windows 免安装版：双击 `AI Hub Manager Portable x.x.x.exe`
- ZIP / tar.gz：解压后运行其中的 `AI Hub Manager` 可执行文件
- macOS DMG：打开 DMG，将 `AI Hub Manager.app` 拖入 Applications
- Linux AppImage：赋予执行权限后运行，例如 `chmod +x "AI Hub Manager-0.2.0-linux-x64.AppImage"`

## 功能列表

- 自动扫描本机 AI 工具
- 检测运行状态
- 检测常见本地服务端口
- 检测 Ollama 本地模型
- 扫描本地 `.gguf`、`.safetensors`、`.ckpt` 模型文件
- 检测 Claude Code、Codex CLI、MiMo Code 等 CLI 编程助手
- 启动工具
- 停止工具
- 打开 Web UI
- 打开 CLI 工具终端
- 打开工具目录
- 手动添加工具
- 导入/导出本地配置

## 支持检测的 AI 工具

- Ollama：命令、进程、`11434` 端口、`/api/tags` 模型列表
- LM Studio：常见安装路径、进程、`1234` OpenAI-compatible API
- Open WebUI：`3000`、`8080` 端口和 Docker 容器
- ComfyUI：`8188` 端口、目录名和 Python 命令行
- Stable Diffusion WebUI / AUTOMATIC1111：`7860` 端口、目录名和启动脚本
- Fooocus：`7865` 端口和常见目录
- Pinokio、AnythingLLM、Jan、Cherry Studio
- Cursor、VS Code 等开发 AI 工具
- Claude Code：`claude` 命令、`@anthropic-ai/claude-code` 全局 npm 包、`.claude` 配置目录
- Codex CLI (OpenAI)：`codex` 命令、`@openai/codex` 全局 npm 包、`.codex` 配置目录
- MiMo Code：`mimo` 命令、`@mimo-ai/cli` 全局 npm 包、可选 `.mimo` / `.config/mimo` 配置目录

## 本地模型文件扫描

模型扫描不会全盘搜索，只扫描已知本地 AI 工具目录，并且只识别 `.gguf`、`.safetensors`、`.ckpt` 文件：

- Ollama：优先读取 `http://localhost:11434/api/tags`，不可用时扫描 `%USERPROFILE%\.ollama\models`
- LM Studio：扫描 `%USERPROFILE%\.cache\lm-studio\models`，目录不存在时尝试 `http://localhost:1234/v1/models`
- HuggingFace 缓存：`%USERPROFILE%\.cache\huggingface\hub`
- ComfyUI：已检测安装目录下的 `models\checkpoints`、`models\loras`、`models\vae`
- Stable Diffusion WebUI / Fooocus：已检测安装目录下的 `models\Stable-diffusion`

`.safetensors` 和 `.gguf` 只读取文件头部元数据，解析失败时会降级展示文件名和大小，不会中断整体扫描。

检测器 manifest 字段说明见 [docs/DETECTORS.md](docs/DETECTORS.md)。

## 截图

截图待补充：`docs/screenshots/main.png`

## 本地开发

```bash
npm install
npm run dev
npm run build
npm run dist:win
npm run dist:mac
npm run dist:linux
```

常用脚本：

- `npm run dev`：启动 Electron + Vite 开发模式
- `npm run build`：构建前端和 Electron 主进程
- `npm run dist`：构建当前平台安装包
- `npm run dist:win`：生成 Windows 安装包、portable 免安装版和 ZIP
- `npm run dist:mac`：在 macOS 上生成 DMG 和 ZIP
- `npm run dist:linux`：在 Linux 上生成 AppImage、deb 和 tar.gz

## 发布新版本

推荐使用 GitHub Actions 手动发布：

1. 打开仓库的 Actions 页面
2. 选择 `Release` workflow
3. 点击 `Run workflow`
4. 输入版本号，例如 `v0.2.0`
5. 等待 Windows、macOS、Linux 三个平台构建完成
6. 到 Releases 页面下载产物

也可以使用 tag 触发：

```bash
git tag v0.2.0
git push origin v0.2.0
```

详细流程见 [docs/RELEASE.md](docs/RELEASE.md)。

## 隐私与安全

- 所有数据只保存在本地 Electron `userData/ai-hub-manager/config.json`
- 不上传扫描结果到服务器
- 不读取、不展示 API Key 明文
- Cursor、VS Code、Cherry Studio 等工具只检测安装路径和进程，不读取个人配置
- 打开网页时仅允许 `localhost`、`127.0.0.1`、`::1` 的 `http/https` 地址，禁止 `file://`、`cmd://`、`powershell://` 等协议
- 启动工具时只启动本地可执行文件、macOS `.app` 或已知脚本路径，不执行任意 shell 字符串

## Roadmap

- 自动更新
- macOS 支持稳定化
- Linux 支持稳定化
- 插件市场
- 更多 AI 工具识别规则
