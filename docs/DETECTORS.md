# Detector Manifests

AI Hub Manager 的检测器应优先复用 `src/main/scanner` 中的统一上下文和 `AITool` 数据结构。新增工具时不要创建另一套状态、动作或 UI 数据模型。

## CLI Programming Agents

CLI 编程 Agent 检测器位于 `src/main/scanner/tools/cliAgents.ts`。这类工具通常不是常驻服务，也不占用固定端口，因此状态只表示“已安装 / 未安装”，操作也只提供打开终端、打开配置目录和重新检测。

Manifest 字段说明：

- `id`: AI Hub Manager 内部稳定 ID，必须唯一。
- `name`: UI 显示名称。
- `command`: PATH 中检测的固定命令名。只能使用代码里显式声明的命令，不能来自用户输入。
- `npmPackage`: `npm ls -g --depth=0 --json` 中匹配的全局包名，必须是准确包名。
- `configLocations`: 只读检测的用户目录配置路径。`directory` 和 `file` 都是相对用户主目录的路径片段。
- `optional`: 配置目录是否仅作为弱信号。可选目录不存在时不能导致扫描失败。
- `documentationUrl`: UI 展示的官网或文档链接。
- `versionArgs`: 获取版本的固定参数，例如 `["--version"]`。使用 `execFile(command, versionArgs)`，不拼接 shell 字符串。

当前内置条目：

- Claude Code: `claude`, `@anthropic-ai/claude-code`, `%USERPROFILE%\.claude`
- Codex CLI (OpenAI): `codex`, `@openai/codex`, `%USERPROFILE%\.codex`
- MiMo Code: `mimo`, `@mimo-ai/cli`, 可选检测 `%USERPROFILE%\.mimo` 和 `%USERPROFILE%\.config\mimo`

## Model File Scanner

模型扫描器位于 `src/main/scanner/models.ts`。扫描范围必须限定在已知目录，不做全盘扫描。

支持的文件类型：

- `.gguf`
- `.safetensors`
- `.ckpt`

扫描规则：

- Ollama 优先调用 `http://localhost:11434/api/tags`，API 不可用时回退到 `%USERPROFILE%\.ollama\models`。
- LM Studio 优先扫描 `%USERPROFILE%\.cache\lm-studio\models`，目录不存在时尝试 `http://localhost:1234/v1/models`。
- HuggingFace 缓存扫描 `%USERPROFILE%\.cache\huggingface\hub`。
- ComfyUI 使用已检测安装目录下的 `models\checkpoints`、`models\loras`、`models\vae`。
- Stable Diffusion WebUI / Fooocus 使用已检测安装目录下的 `models\Stable-diffusion`。

`.safetensors` 和 `.gguf` 只读取文件头部元数据。单个文件解析失败时只记录该文件错误，不中断整体扫描。
