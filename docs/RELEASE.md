# Release Guide

AI Hub Manager 使用 GitHub Actions 构建 Windows、macOS、Linux 三个平台的桌面端安装包，并由统一的 `publish` job 创建 GitHub Release。

## 手动发布

1. 打开 GitHub 仓库。
2. 进入 Actions。
3. 选择 `Release` workflow。
4. 点击 `Run workflow`。
5. 输入版本号，例如 `v0.2.0`。
6. 等待 Windows、macOS、Linux 三个平台构建完成。
7. 打开 Releases 页面，确认所有产物已经上传。

## 命令行发布

```bash
git tag v0.2.0
git push origin v0.2.0
```

推送 `v*.*.*` tag 后，GitHub Actions 会自动运行 Release workflow。

## 本地版本准备

发布前建议先修改 `package.json` 的 `version`，并完成本地验证：

```bash
npm install
npm run build
```

如果在对应平台本机验证安装包：

```bash
npm run dist:win
npm run dist:mac
npm run dist:linux
```

注意：macOS 包需要在 macOS 上构建，Linux 包需要在 Linux 上构建，Windows 包需要在 Windows 上构建。GitHub Actions 已经分别使用 `macos-latest`、`ubuntu-latest`、`windows-latest`。

## 构建平台

- Windows：`windows-latest`，运行 `npm run dist:win`
- macOS：`macos-latest`，运行 `npm run dist:mac`
- Linux：`ubuntu-latest`，运行 `npm run dist:linux`
- Release：由 `publish` job 下载三个平台 artifact 后统一创建

## 预期产物

Windows:

- `AI Hub Manager Setup x.x.x.exe`
- `AI Hub Manager Portable x.x.x.exe`
- `AI Hub Manager-x.x.x-win-x64.zip`

macOS:

- `AI Hub Manager-x.x.x-mac-x64.dmg`
- `AI Hub Manager-x.x.x-mac-arm64.dmg`
- `AI Hub Manager-x.x.x-mac-x64.zip`
- `AI Hub Manager-x.x.x-mac-arm64.zip`

Linux:

- `AI Hub Manager-x.x.x-linux-x64.AppImage`
- `AI Hub Manager-x.x.x-linux-x64.deb`
- `AI Hub Manager-x.x.x-linux-x64.tar.gz`

## macOS 签名说明

当前项目没有配置 Apple Developer 证书，macOS 产物是未签名包。用户首次打开时可能需要右键选择“打开”，或执行：

```bash
xattr -dr com.apple.quarantine "/Applications/AI Hub Manager.app"
```

后续如果需要正式分发，可以增加 Apple Developer 签名、notarization 和自动更新。
