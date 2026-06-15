# AI Hub Manager

AI Hub Manager 是一个 Windows 优先的本地 AI 工具管理器。它会扫描本机常见 AI 桌面应用、模型服务、端口服务、Docker 容器和开发工具，并在一个 Electron 桌面面板里统一展示状态、路径、端口、模型和常用操作。

第一版目标是可运行、可扫描、可展示、可管理。所有数据只保存在本地 JSON 文件，不上传服务器。

## 功能列表

- 启动时自动扫描一次，也可手动重新扫描。
- 自动检测常见安装路径、进程、命令、端口和 Docker 容器。
- Ollama 在线时调用 `http://localhost:11434/api/tags` 获取本地模型列表。
- LM Studio 端口在线时探测 OpenAI-compatible API `http://localhost:1234/v1/models`。
- 支持打开网页控制台、打开本地目录、启动可执行文件。
- 停止进程前由 UI 确认，主进程优先按可执行路径、安装路径或唯一进程名匹配，避免粗暴强杀所有同名进程。
- 支持手动添加无法自动检测的工具。
- 支持自定义扫描路径和端口。
- 支持导出/导入本地配置 JSON。
- UI 支持搜索、类型筛选和状态筛选。

## 支持检测的 AI 工具

当前 MVP 已内置以下检测逻辑：

- Ollama
  - `ollama` 命令
  - `ollama.exe` 进程
  - 默认端口 `11434`
  - `/api/tags` 模型列表
- LM Studio
  - 常见安装路径
  - `LM Studio.exe` 进程
  - 默认端口 `1234`
  - `/v1/models` OpenAI-compatible API
- Open WebUI
  - 常见端口 `3000`、`8080`
  - Docker 容器名或镜像名包含 `open-webui`
- ComfyUI
  - 常见目录名 `ComfyUI`
  - `python` 进程命令行包含 `ComfyUI`
  - 默认端口 `8188`
- Stable Diffusion WebUI / AUTOMATIC1111
  - 常见目录名 `stable-diffusion-webui`
  - `python` 进程命令行包含 `launch.py`、`webui-user`、`automatic1111`
  - 默认端口 `7860`
- Fooocus
  - 常见目录名 `Fooocus`
  - 默认端口 `7865`
- Pinokio
  - 常见安装路径
  - `Pinokio` 进程
- AnythingLLM
  - 常见安装路径
  - Docker 容器名或镜像名包含 `anythingllm`
  - 默认端口 `3001`
- Jan
  - 常见安装路径
  - `Jan` 进程
  - 预留本地端口 `1337`
- Cherry Studio
  - 常见安装路径
  - `Cherry Studio` 进程
- Cursor / VS Code
  - 常见安装路径
  - 相关进程
  - 只做应用检测，不读取隐私配置

## 安装方法

```bash
npm install
```

## 运行方法

```bash
npm run dev
```

开发模式会启动 Electron 桌面窗口。启动后默认自动扫描一次。

## 构建方法

```bash
npm run build
```

## 打包方法

```bash
npm run package
```

当前 `package` 使用 `electron-builder --dir` 生成未压缩的本地应用目录，输出在 `release/` 下。脚本内已设置 Electron 下载镜像并关闭签名自动探测，减少 Windows 环境下打包卡在 GitHub 下载的概率。后续需要安装包时可以改为直接运行 `electron-builder`。

## 本地配置与隐私说明

- 配置文件保存在 Electron 的 `userData/ai-hub-manager/config.json`。
- 不上传任何数据到服务器。
- 不读取、不展示 API Key 明文。
- 对 Cursor、VS Code、Cherry Studio 等工具只检测安装路径和进程，不读取个人配置。
- 进程扫描会在本机读取进程名、可执行路径和命令行，用于判断工具是否运行。扫描结果只用于本地 UI 展示和本地配置缓存。

## 下一步测试建议

1. 运行 `npm run dev`，确认应用能打开。
2. 如果已安装 Ollama，先执行 `ollama serve` 或打开 Ollama，再点击“重新扫描”。
3. 在工具列表中确认 Ollama 状态为“在线”，并显示模型数量和模型名称。
4. 启动 LM Studio 的 Local Server，确认 `1234` 端口检测和模型接口状态。
5. 启动 ComfyUI 或 Stable Diffusion WebUI，确认 `8188` 或 `7860` 端口检测。
6. 打开“手动添加”，添加一个本地服务地址，例如 `http://localhost:8000`，确认能保存并展示。
7. 在“设置”里添加自定义扫描路径和端口，再重新扫描。
8. 测试导出和导入配置 JSON。

## 后续计划

- 增加工具级别的自定义启动参数。
- 增加 Docker 容器启动/停止操作。
- 增加配置文件存在性检测，但继续避免读取 API Key 明文。
- 增加 macOS / Linux 扫描适配。
- 增加系统托盘、后台扫描和变更提醒。
- 增加检测规则插件化，方便社区贡献新的 AI 工具适配。
