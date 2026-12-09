# MD Reader 图标包

两套图标。`app-icon/` 是软件本身的图标，`file-icon/` 是 .md 文档在资源管理器和访达里显示的图标。`logo/` 是网站、关于窗口、文档里用的横版和竖版字标。

## 该用哪个文件

| 用途 | 文件 |
|---|---|
| Windows 程序图标（exe、快捷方式、任务栏） | `app-icon/mdreader.ico` |
| macOS 程序图标（`CFBundleIconFile`） | `app-icon/mdreader.icns` |
| Linux 程序图标、窗口图标 | `app-icon/png/mdreader-256.png`（其他尺寸在同一文件夹） |
| 网页 favicon | `app-icon/png/mdreader-32.png`，或直接用 `app-icon/svg/mdreader-icon.svg` |
| Windows 上 .md 文件关联的图标 | `file-icon/md-file.ico` |
| macOS 上 .md 文档类型的图标（`CFBundleDocumentTypes` 里的 `CFBundleTypeIconFile`） | `file-icon/md-file.icns` |
| Linux 上 text/markdown 的 MIME 图标 | `file-icon/png/md-file-*.png` |

## 文件夹内容

- `app-icon/mdreader.ico` 含 16、24、32、48、64、128、256 px。`mdreader.icns` 含 16 到 1024 px，包括 Retina 版。
- `app-icon/png/` 有 16 到 1024 px 的 PNG。40 px 及以下的几张来自 `mdreader-icon-small.svg`，这个版本的书脊更宽，小尺寸下更清楚。
- `app-icon/svg/` 是矢量原稿。`mdreader-icon.svg` 是彩色主图标。`-ink` 是墨色底，`-glyph` 是不带底板的纯符号，`-glyph-ink` 和 `-glyph-white` 是单色纯符号，`-mono-ink` 是单色图标（印刷用）。
- `file-icon/` 的结构和 `app-icon/` 相同。`md-file-small.svg` 是 40 px 及以下用的版本，只保留页面和 MD 字样。
- `logo/` 的 SVG 里文字已经转成路径，不依赖字体。每个 SVG 旁边有一张 4 倍大小的 PNG。`-on-dark` 用在深色背景上，`-white` 是用在钴蓝或照片背景上的反白单色版。

## 颜色

钴蓝 `#3346F0`，琥珀 `#FFB020`，墨 `#14162B`，纸 `#F4F5F8`。字标字体是 Manrope，MD 用 800 字重，Reader 用 500 字重。
