<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.png">
    <img src="docs/logo.png" alt="MD Reader" width="360">
  </picture>
</p>

<p align="center"><a href="README.md">中文</a> · English</p>

<p align="center">Annotate a Markdown file, hand it to an AI, then accept or reject each of its edits like tracked changes in Word.</p>

<p align="center">
  <a href="../../releases/latest">Download</a> · 1.8 MB installer · Windows 10 / 11 · MIT
</p>

MD Reader is a small Windows reader for Markdown files, built for revising long documents with AI. Select a passage and write a comment. The comment is saved inside the .md file as [CriticMarkup](https://github.com/CriticMarkup/CriticMarkup-toolkit), together with a one-line header that explains the syntax to any AI. Give the file to Claude, ChatGPT or Claude Code and ask it to address the comments. The AI writes its changes back as insertions, deletions and substitutions. MD Reader reloads the file within a second and shows them as green underlines and red strikethroughs, and you accept or reject each one with a click.

![MD Reader](docs/screenshot.jpg)

The interface is currently in Chinese. The file format and the AI workflow work in any language.

## The review loop

1. Open a .md file in MD Reader (double-click it, drag it in, or press Ctrl+O).
2. Select text and click 批注 (Comment) to write what should change, or 高亮 (Highlight) to mark it.
3. Give the file to an AI and ask it to "revise according to the comments in the file". With Claude Code or another agent that edits files directly, point it at the path.
4. The AI edits the file. MD Reader reloads automatically and shows every change as a tracked revision, with the AI's reason next to it when it gives one.
5. Click a revision to accept (接受) or reject (拒绝) it, or use 全部接受 / 全部拒绝 (Accept all / Reject all) in the side panel. Each decision is saved to the file at once.

## Features

- **Tracked revisions**: insertions, deletions and substitutions written by the AI are shown inline and listed in the side panel, where you can accept or reject them one by one or all at once.
- **Comments and highlights**: select text to highlight it or attach a comment. Click a highlight to edit or delete it. The side panel lists all comments and can copy them as one list to paste into a chat.
- **Self-describing files**: the first comment adds an HTML comment at the top of the file that explains the markup to the AI. It is invisible in MD Reader and other Markdown renderers, and it is removed automatically once all comments and revisions are resolved.
- **Live reload**: when another program changes the file, MD Reader reloads it within a second and keeps your scroll position.
- **Reading layout**: choice of sans, serif or Kai typefaces, font size, line height, page margins, alignment, first-line indent, and six background colors. Settings are remembered.
- **Full Markdown**: tables, LaTeX math (KaTeX), code highlighting, task lists, footnotes, YAML front matter, and images with relative paths.
- **Outline**: a table of contents built from the headings.
- **Small and native**: about 1.8 MB to download and 4 MB installed. It uses the WebView2 runtime that ships with Windows and registers itself as a handler for .md and .markdown files.
- **Encodings**: reads UTF-8 and legacy GBK files.

## File format

Comments you write:

```markdown
This sentence has {==a passage to change==}{>>your comment goes here<<}.
This is {==highlighted text==} without a comment.
```

Revisions the AI writes:

```markdown
Here is {++inserted text++}, here is {--deleted text--}, and this word was {~~old~>new~~}{>>reason for the change<<}.
```

Accepting a revision keeps the new text and removes the markup. Rejecting it restores the original text. A revision must stay within one paragraph, and the header asks the AI to mark changes that span paragraphs separately in each one. Because everything is plain text in the .md file, the format survives copying, version control and other editors.

## Install

1. Download the latest `MD.Reader_x.x.x_x64-setup.exe` from [Releases](../../releases).
2. Run the installer. It installs for the current user and does not need administrator rights.
3. Right-click any .md file → Open with → Choose another app, select MD Reader and tick "Always use this app".

The installer is not code-signed yet, so Windows SmartScreen may show "Windows protected your PC". Click "More info", then "Run anyway". If WebView2 is missing, the installer downloads it.

## Keyboard shortcuts

| Key | Action |
|---|---|
| Ctrl+O | Open a file |
| Ctrl+= / Ctrl+- / Ctrl+0 | Larger, smaller, default font size |
| Ctrl+\ | Show or hide the outline |
| Ctrl+R | Reload the file |
| Ctrl+F | Find in page |
| Ctrl+Enter | Save the comment being edited |
| Esc | Close the popup |

## Build from source

MD Reader is built with [Tauri 2](https://tauri.app). The backend is Rust and the frontend is plain HTML, CSS and JavaScript with no build step.

**With GitHub Actions**: every push runs `.github/workflows/main.yml`, which builds the installer on a Windows runner and uploads it as an artifact. Pushing a tag that starts with `v` (for example `v1.1.0`) also creates a release with the installer attached.

**Locally on Windows**:

```bash
# Requires Rust (https://rustup.rs) and Node.js
npx @tauri-apps/cli@2 build
```

The installer is written to `src-tauri/target/release/bundle/nsis/`.

**Frontend only**: start a local server in the project root, for example `python -m http.server`, and open `http://localhost:8000/dist/`. The preview loads `sample.md` from the root and keeps edits in memory.

## Project layout

```
dist/                 Frontend (index.html, app.css, app.js)
dist/vendor/          Third-party libraries, vendored without npm
src-tauri/src/main.rs Backend: file reading and writing, encoding detection, launch arguments
src-tauri/tauri.conf.json  Window, bundle and file association settings
src-tauri/windows/hooks.nsh Sets the document icon for .md files during install
assets/icons/         Source artwork for the app icon, document icon and wordmark
sample.md             Sample document for the preview
```

## Third-party libraries

| Library | License |
|---|---|
| [markdown-it](https://github.com/markdown-it/markdown-it) | MIT |
| [markdown-it-footnote](https://github.com/markdown-it/markdown-it-footnote) | MIT |
| [markdown-it-task-lists](https://github.com/revin/markdown-it-task-lists) | ISC |
| [markdown-it-texmath](https://github.com/goessner/markdown-it-texmath) | MIT |
| [KaTeX](https://github.com/KaTeX/KaTeX) | MIT |
| [highlight.js](https://github.com/highlightjs/highlight.js) | BSD-3-Clause |
| [Tauri](https://github.com/tauri-apps/tauri) | MIT / Apache-2.0 |

## Changelog

See [CHANGELOG.md](CHANGELOG.md) (in Chinese).

## License

[MIT](LICENSE)
