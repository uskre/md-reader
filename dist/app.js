// MD Reader 前端：读文件 → markdown-it 渲染 → 补目录、图片路径、代码复制按钮。
const T = window.__TAURI__;            // 在浏览器里预览时没有这个对象
const $ = (id) => document.getElementById(id);
const docEl = $("doc");
const scroller = $("scroller");

const state = { path: null, modified: 0 };

// ---------- 渲染器 ----------
const md = window.markdownit({
  html: true,
  linkify: true,
  breaks: false,
  highlight(code, lang) {
    const known = lang && hljs.getLanguage(lang);
    const html = known ? hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
                       : md.utils.escapeHtml(code);
    const label = lang ? `<span class="lang">${md.utils.escapeHtml(lang)}</span>` : "";
    return `<pre>${label}<button class="copy">复制</button><code class="hljs">${html}</code></pre>`;
  },
})
  .use(window.markdownitFootnote)
  .use(window.markdownitTaskLists, { enabled: false })
  .use(window.texmath, { engine: window.katex, delimiters: ["dollars", "brackets"],
                         katexOptions: { throwOnError: false } });

// 表格外面包一层，宽表可以横向滚动
md.renderer.rules.table_open = () => '<div class="table-wrap"><table>';
md.renderer.rules.table_close = () => "</table></div>";

// ---------- 路径工具 ----------
const dirOf = (p) => p.replace(/[\\/][^\\/]*$/, "");
const baseName = (p) => p.split(/[\\/]/).pop();
const isAbsolute = (p) => /^([a-zA-Z]:[\\/]|[\\/])/.test(p);
const isExternal = (u) => /^[a-z][a-z0-9+.-]*:/i.test(u) && !/^[a-zA-Z]:[\\/]/.test(u);

function resolvePath(dir, rel) {
  rel = decodeURI(rel.split(/[?#]/)[0]);
  if (isAbsolute(rel)) return rel;
  const sep = dir.includes("\\") ? "\\" : "/";
  const out = [];
  for (const part of (dir + "/" + rel).split(/[\\/]+/)) {
    if (part === "..") out.pop();
    else if (part !== "." && part !== "") out.push(part);
  }
  const head = /^[a-zA-Z]:$/.test(out[0]) ? "" : sep;   // Windows 盘符开头时前面不加分隔符
  return head + out.join(sep);
}

const slug = (text) =>
  text.trim().toLowerCase().replace(/[\s]+/g, "-").replace(/[^\p{L}\p{N}_-]/gu, "");

// ---------- 渲染一篇文档 ----------
function splitFrontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n(---|\.\.\.)\r?\n/);
  return m ? [m[1], src.slice(m[0].length)] : [null, src];
}

function render(src) {
  const [front, body] = splitFrontmatter(src);
  let html = md.render(body);
  if (front !== null) {
    html = `<details class="frontmatter"><summary>文档信息</summary><pre><code>${md.utils.escapeHtml(front)}</code></pre></details>` + html;
  }
  docEl.innerHTML = html;

  const dir = state.path ? dirOf(state.path) : "";
  for (const img of docEl.querySelectorAll("img")) {
    const src = img.getAttribute("src") || "";
    if (T && src && !isExternal(src) && !src.startsWith("data:")) {
      img.src = T.core.convertFileSrc(resolvePath(dir, src));
    }
  }
  buildOutline();
}

function buildOutline() {
  const nav = $("outline");
  nav.innerHTML = "";
  const used = new Map();
  for (const h of docEl.querySelectorAll("h1, h2, h3, h4")) {
    let id = slug(h.textContent) || "section";
    const n = used.get(id) || 0;
    used.set(id, n + 1);
    if (n) id += "-" + n;
    h.id = id;
    if (h.tagName === "H4") continue;
    const a = document.createElement("a");
    a.href = "#" + id;
    a.textContent = h.textContent;
    a.className = "l" + h.tagName[1];
    nav.appendChild(a);
  }
}

// ---------- 打开文件 ----------
async function openPath(path, keepScroll = false) {
  try {
    const doc = await T.core.invoke("open_doc", { path });
    const top = scroller.scrollTop;
    state.path = doc.path;
    state.modified = doc.modified;
    render(doc.content);
    scroller.scrollTop = keepScroll ? top : 0;
    const name = baseName(doc.path);
    $("filename").textContent = name;
    document.title = name;
    T.window.getCurrentWindow().setTitle(`${name} — MD Reader`);
  } catch (e) {
    docEl.innerHTML = `<p class="error">${md.utils.escapeHtml(String(e))}</p>`;
  }
}

async function chooseFile() {
  const path = await T.core.invoke("plugin:dialog|open", {
    options: { multiple: false, directory: false,
               filters: [{ name: "Markdown", extensions: ["md", "markdown", "mdown", "mkd", "txt"] }] },
  });
  if (path) openPath(path);
}

// 文件在别处被修改（例如 Claude 刚写完）时自动刷新，保留滚动位置
async function watch() {
  if (state.path) {
    const m = await T.core.invoke("doc_modified", { path: state.path });
    if (m && m !== state.modified) openPath(state.path, true);
  }
}

// ---------- 交互 ----------
docEl.addEventListener("click", (e) => {
  const copy = e.target.closest(".copy");
  if (copy) {
    navigator.clipboard.writeText(copy.parentElement.querySelector("code").innerText);
    copy.textContent = "已复制";
    setTimeout(() => (copy.textContent = "复制"), 1200);
    return;
  }
  const a = e.target.closest("a");
  if (!a) return;
  const href = a.getAttribute("href") || "";
  if (href.startsWith("#")) {
    e.preventDefault();
    const target = document.getElementById(decodeURIComponent(href.slice(1)));
    if (target) target.scrollIntoView();
    return;
  }
  if (!T) return;
  e.preventDefault();
  if (isExternal(href)) {
    T.core.invoke("plugin:opener|open_url", { url: href });
  } else if (state.path) {
    const target = resolvePath(dirOf(state.path), href);
    if (/\.(md|markdown|mdown|mkd|txt)$/i.test(target)) openPath(target);
    else T.core.invoke("plugin:opener|open_path", { path: target });
  }
});

$("outline").addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a) return;
  e.preventDefault();
  document.getElementById(a.getAttribute("href").slice(1))?.scrollIntoView();
});

function toggleOutline() {
  const nav = $("outline");
  nav.hidden = !nav.hidden;
  document.body.classList.toggle("with-outline", !nav.hidden);
  localStorage.setItem("outline", nav.hidden ? "0" : "1");
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("theme", theme);
}
function setFont(font) {
  document.documentElement.dataset.font = font;
  localStorage.setItem("font", font);
}

$("btn-outline").onclick = toggleOutline;
$("btn-open").onclick = chooseFile;
$("btn-theme").onclick = () =>
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
$("btn-font").onclick = () =>
  setFont(document.documentElement.dataset.font === "serif" ? "sans" : "serif");

document.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  if (e.key === "o") { e.preventDefault(); chooseFile(); }
  else if (e.key === "\\") { e.preventDefault(); toggleOutline(); }
  else if (e.key === "r" && state.path) { e.preventDefault(); openPath(state.path, true); }
});

// ---------- 启动 ----------
setTheme(localStorage.getItem("theme")
  || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
setFont(localStorage.getItem("font") || "sans");
if (localStorage.getItem("outline") === "1") toggleOutline();

if (T) {
  T.webview.getCurrentWebview().onDragDropEvent((ev) => {
    if (ev.payload.type === "drop" && ev.payload.paths.length) openPath(ev.payload.paths[0]);
  });
  setInterval(watch, 1000);
  T.core.invoke("launch_path").then((p) => {
    if (p) openPath(p);
    else docEl.innerHTML = '<p class="empty">把 .md 文件拖进窗口，或按 Ctrl+O 打开</p>';
  });
} else {
  // 浏览器预览：读项目根目录的 sample.md
  fetch("../sample.md").then((r) => r.text()).then((t) => {
    $("filename").textContent = "sample.md";
    render(t);
  });
}
