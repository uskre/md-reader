<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.png">
    <img src="docs/logo.png" alt="MD Reader" width="360">
  </picture>
</p>

<p align="center">中文 · <a href="README.en.md">English</a></p>

<p align="center">在 Windows 上双击 md 阅读，选中文字写修改意见，把文件交给 AI 按意见修改，再像 Word 修订一样逐条接受或拒绝 AI 的改动。</p>

<p align="center">
  <a href="../../releases/latest">下载安装包</a> · 安装包 1.8 MB · Windows 10 / 11 · MIT
</p>

MD Reader 把批注直接写进 md 文件，并在文件开头注明批注的写法。你把文件发给 Claude、ChatGPT 或其他 AI，它能读出你标记了哪段原文、对这段原文提了什么意见，不需要另外解释。AI 改稿时用修订标记写出每处增删，你回到 MD Reader 里看到红色删除线和绿色下划线，逐条接受或拒绝，也可以一次全部接受。阅读时可以调整字体、字号、行距和背景色，文件被 AI 改写后会自动刷新。

![MD Reader 界面](docs/screenshot.jpg)

## 功能

- **双击打开**：安装包会把程序登记为 .md、.markdown 文件的打开方式。安装包约 1.8 MB，装好后约 4 MB，用 Windows 自带的 WebView2 显示内容。安装后 .md 文件会显示专用的文档图标。
- **可调版式**：可以选字体（黑体、宋体、楷体）、字号、行距、页边距、对齐方式、段首缩进，还有六种背景色（白、暖白、米黄、护眼绿、深色、纯黑）。设置会自动记住。
- **高亮和批注**：选中文字后可以高亮，也可以写修改意见。点高亮文字可以修改意见或删除标记。右侧的批注列表汇总了所有批注，并能一键复制成清单发给 AI。
- **修订模式**：AI 用修订标记写出的新增、删除和替换会显示成绿色下划线和红色删除线，AI 写的修改理由显示在旁边。点一处修订可以接受或拒绝，右侧列表可以一键全部接受或全部拒绝。接受或拒绝后文件立即保存，修订标记从原文中去掉。
- **完整的 Markdown 显示**：支持表格、LaTeX 公式（KaTeX）、代码高亮、任务清单、脚注、YAML 文件头，相对路径的图片也能显示。
- **自动刷新**：文件被其他程序修改后，1 秒内自动重新显示，滚动位置不变。用 AI 改写文档时可以边改边看。
- **目录栏**：根据标题生成目录，点一下就能跳转。
- **中文编码**：UTF-8 文件和 GBK 编码的旧文件都能正确显示。

## 批注和修订格式

批注和修订都采用 [CriticMarkup](https://github.com/CriticMarkup/CriticMarkup-toolkit) 写法，直接写进 md 原文。你写的批注：

```markdown
这一段{==需要修改的原文==}{>>修改意见写在这里<<}，后面照常。
这是一处{==只做高亮的文字==}。
```

AI 写的修订：

```markdown
这句话{++新增的文字++}，这里{--删除的文字--}，这个词被{~~原词~>新词~~}{>>修改理由<<}。
```

第一次添加批注时，程序会在文件开头（YAML 头之后）插入一行 HTML 注释，向 AI 说明这些符号的含义，并要求 AI 用修订标记写出改动、处理完一条批注后删掉它。这行注释在阅读器和其他 Markdown 渲染器里都不显示。文件里的批注和修订都处理完后，这行注释会自动移除，文件恢复成原样。

一轮典型的改稿是这样的：在 MD Reader 里选中文字写意见 → 把文件交给 Claude、ChatGPT 或 Claude Code，让它“按文件里的批注修改” → AI 写回文件，MD Reader 1 秒内自动刷新，显示每处修订 → 你逐条接受或拒绝。

## 安装

1. 到 [Releases](../../releases) 页面下载最新的 `MD.Reader_x.x.x_x64-setup.exe`。
2. 双击安装。程序装在当前用户下，不需要管理员权限。
3. 在任意 .md 文件上点右键 →「打开方式」→「选择其他应用」，选择 MD Reader 并勾选「始终使用此应用」。

安装包暂时没有代码签名，Windows 可能弹出“Windows 已保护你的电脑”，点「更多信息」→「仍要运行」即可。

系统要求：Windows 10 或 11（64 位）。如果电脑上没有 WebView2，安装程序会自动下载。

## 快捷键

| 按键 | 作用 |
|---|---|
| Ctrl+O | 打开文件 |
| Ctrl+= / Ctrl+- / Ctrl+0 | 放大字号、缩小字号、恢复默认字号 |
| Ctrl+\ | 显示或隐藏目录 |
| Ctrl+R | 重新读取文件 |
| Ctrl+F | 在页面中查找 |
| Ctrl+Enter | 在批注框里保存批注 |
| Esc | 关闭弹出框 |

也可以把 md 文件直接拖进窗口打开。

## 从源码编译

MD Reader 基于 [Tauri 2](https://tauri.app)。后端是 Rust，前端是不需要构建步骤的原生 HTML、CSS 和 JavaScript。

**用 GitHub Actions 编译**：每次 push 都会触发 `.github/workflows/main.yml`，在 Windows 服务器上编译出安装包，可以在 Actions 页面的 Artifacts 里下载。推送 `v` 开头的标签（如 `v1.0.1`）时，编译完成后会自动创建同名 Release 并附上安装包。

**在本地 Windows 上编译**：

```bash
# 需要先安装 Rust（https://rustup.rs）和 Node.js
npx @tauri-apps/cli@2 build
```

安装包输出到 `src-tauri/target/release/bundle/nsis/`。

**只改界面**：直接用浏览器打开 `dist/index.html` 就能预览排版，需要从项目根目录启动一个本地服务器，例如 `python -m http.server`，然后访问 `http://localhost:8000/dist/`。预览时读取的是根目录的 `sample.md`。

## 项目结构

```
dist/                 前端（index.html、app.css、app.js）
dist/vendor/          第三方库（直接放入，不经过 npm）
src-tauri/src/main.rs 后端：读写文件、识别文件编码、处理启动参数
src-tauri/tauri.conf.json  窗口、打包和文件关联设置
src-tauri/windows/hooks.nsh 安装时给 .md 文件设置文档图标
assets/icons/         程序图标、文档图标和字标的原稿（SVG、PNG、ICO、ICNS）
sample.md             预览用的示例文档
```

## 第三方库

| 库 | 许可证 |
|---|---|
| [markdown-it](https://github.com/markdown-it/markdown-it) | MIT |
| [markdown-it-footnote](https://github.com/markdown-it/markdown-it-footnote) | MIT |
| [markdown-it-task-lists](https://github.com/revin/markdown-it-task-lists) | ISC |
| [markdown-it-texmath](https://github.com/goessner/markdown-it-texmath) | MIT |
| [KaTeX](https://github.com/KaTeX/KaTeX) | MIT |
| [highlight.js](https://github.com/highlightjs/highlight.js) | BSD-3-Clause |
| [Tauri](https://github.com/tauri-apps/tauri) | MIT / Apache-2.0 |

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

[MIT](LICENSE)
