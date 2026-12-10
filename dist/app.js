// MD Reader 前端：读文件 → markdown-it 渲染 → 目录、版式、高亮批注（写回 md 文件）。
const T = window.__TAURI__;            // 在浏览器里预览时没有这个对象
const $ = (id) => document.getElementById(id);
const docEl = $("doc");
const scroller = $("scroller");
const pop = $("pop");

// src 是文件原文；bodyLine 是 YAML 头占的行数，用来把渲染行号换算回原文行号
const state = { path: null, modified: 0, src: "", bodyLine: 0 };

// ---------- 批注和修订格式（CriticMarkup） ----------
// 读者写批注：{==原文==} 是标记，紧跟的 {>>意见<<} 是修改意见。
// AI 写修订：{++新增++}、{--删除--}、{~~原文~>改为~~}，可紧跟 {>>理由<<}。读者在阅读器里逐条接受或拒绝。
// 文件开头的注释告诉 AI 这套写法的含义。
const HEADER =
  "<!-- MD Reader 批注说明：本文件含读者批注，采用 CriticMarkup 写法。" +
  "{==原文==} 是读者标记的原文，紧跟其后的 {>>意见<<} 是读者针对这段原文的修改意见，" +
  "只有 {==原文==} 而没有意见的是重点标记。处理本文件时，请把每条意见当作对前面标记原文的修改要求。" +
  "修改时请用修订标记写出改动，不要直接改写原文：新增写成 {++新增文字++}，删除写成 {--删除文字--}，" +
  "替换写成 {~~原文字~>新文字~~}，需要说明理由时在修订后紧跟 {>>理由<<}。" +
  "修订标记不要跨段落，跨段的改动每段分别标记。处理完一条批注后，删掉它的 {==、==} 和 {>>意见<<}，保留原文和修订。" +
  "读者会在阅读器里逐条接受或拒绝修订。 -->";
const HEADER_RE = /<!-- MD Reader 批注说明[\s\S]*?-->(\r?\n){0,2}/;
const ANNO_RE = /\{==([\s\S]*?)==\}(?:\{>>([\s\S]*?)<<\})?/g;
const REV_RE = /(?:\{\+\+([\s\S]*?)\+\+\}|\{--([\s\S]*?)--\}|\{~~([\s\S]*?)~>([\s\S]*?)~~\})(?:\{>>([\s\S]*?)<<\})?/g;

// 说明注释里有示例写法，查找前先把它换成等长空白，保证位置不变
const masked = (src) => src.replace(HEADER_RE, (h) => " ".repeat(h.length));
const listAnnos = (src) =>
  [...masked(src).matchAll(ANNO_RE)]
    .map((m) => ({ index: m.index, length: m[0].length, text: m[1], note: m[2] ?? "" }));
// 每条修订记下接受后和拒绝后的文字
const listRevs = (src) =>
  [...masked(src).matchAll(REV_RE)].map((m) => {
    const [kind, oldText, newText] =
      m[1] !== undefined ? ["ins", "", m[1]] :
      m[2] !== undefined ? ["del", m[2], ""] : ["sub", m[3], m[4]];
    return { index: m.index, length: m[0].length, kind, oldText, newText, note: m[5] ?? "" };
  });
const cleanNote = (s) => s.replace(/<<\}/g, "<<").replace(/\s*\n\s*/g, " ").trim();
const plain = (s) => s.replace(/\]\([^)]*\)|[*_`~[\]]/g, "");

function criticPlugin(md) {
  md.inline.ruler.before("emphasis", "critic", (state, silent) => {
    const src = state.src, start = state.pos;
    if (!src.startsWith("{==", start)) return false;
    const end = src.indexOf("==}", start + 3);
    if (end < 0) return false;
    let next = end + 3, note = "";
    if (src.startsWith("{>>", next)) {
      const ne = src.indexOf("<<}", next + 3);
      if (ne >= 0) { note = src.slice(next + 3, ne); next = ne + 3; }
    }
    if (!silent) {
      const idx = (state.env.anno = (state.env.anno ?? -1) + 1);
      const open = state.push("critic_open", "mark", 1);
      open.attrs = [["class", note ? "anno has-note" : "anno"], ["data-anno", String(idx)]];
      const max = state.posMax;
      state.pos = start + 3;
      state.posMax = end;
      state.md.inline.tokenize(state);
      state.posMax = max;
      const close = state.push("critic_close", "mark", -1);
      close.meta = { idx, note };
    }
    state.pos = next;
    return true;
  });
  // 修订：{++新增++}、{--删除--}、{~~原文~>改为~~}，可紧跟 {>>理由<<}
  const REV_OPEN = { "{++": "++}", "{--": "--}", "{~~": "~~}" };
  md.inline.ruler.before("emphasis", "critic_rev", (state, silent) => {
    const src = state.src, start = state.pos;
    const opener = src.slice(start, start + 3);
    const closer = REV_OPEN[opener];
    if (!closer) return false;
    const end = src.indexOf(closer, start + 3);
    if (end < 0) return false;
    const mid = opener === "{~~" ? src.indexOf("~>", start + 3) : -1;
    if (opener === "{~~" && (mid < 0 || mid > end)) return false;
    let next = end + 3, note = "";
    if (src.startsWith("{>>", next)) {
      const ne = src.indexOf("<<}", next + 3);
      if (ne >= 0) { note = src.slice(next + 3, ne); next = ne + 3; }
    }
    if (!silent) {
      const idx = (state.env.rev = (state.env.rev ?? -1) + 1);
      const kind = opener === "{++" ? "ins" : opener === "{--" ? "del" : "sub";
      const part = (tag, from, to) => {
        state.push("rev_part_open", tag, 1);
        const max = state.posMax;
        state.pos = from;
        state.posMax = to;
        state.md.inline.tokenize(state);
        state.posMax = max;
        state.push("rev_part_close", tag, -1);
      };
      const open = state.push("rev_open", "span", 1);
      open.attrs = [["class", `rev rev-${kind}`], ["data-rev", String(idx)]];
      if (note) open.attrs.push(["title", note]);
      if (kind === "ins") part("ins", start + 3, end);
      else if (kind === "del") part("del", start + 3, end);
      else { part("del", start + 3, mid); part("ins", mid + 2, end); }
      const close = state.push("rev_close", "span", -1);
      close.meta = { idx, note };
    }
    state.pos = next;
    return true;
  });
  md.renderer.rules.rev_close = (tokens, i) => {
    const { idx, note } = tokens[i].meta;
    return "</span>" + (note ? `<sup class="rev-icon" data-rev="${idx}">ⓘ</sup>` : "");
  };
  md.renderer.rules.critic_close = (tokens, i) => {
    const { idx, note } = tokens[i].meta;
    return "</mark>" + (note ? `<sup class="anno-icon" data-anno="${idx}">✎</sup>` : "");
  };
}

// 每个块级元素带上它在原文里的行号范围，选中文字时据此回到原文
function sourceLinePlugin(md) {
  md.core.ruler.push("source_lines", (state) => {
    for (const t of state.tokens) if (t.map && t.nesting === 1) t.attrSet("data-line", t.map.join(","));
  });
}

// ---------- 渲染器 ----------
const md = window.markdownit({
  html: true,
  linkify: true,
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
                         katexOptions: { throwOnError: false } })
  .use(criticPlugin)
  .use(sourceLinePlugin);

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
  text.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^\p{L}\p{N}_-]/gu, "");

// ---------- 渲染一篇文档 ----------
function parseFront(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n(---|\.\.\.)\r?\n/);
  if (!m) return { front: null, body: src, lines: 0, length: 0 };
  return { front: m[1], body: src.slice(m[0].length), lines: m[0].split("\n").length - 1, length: m[0].length };
}

function render() {
  const { front, body, lines } = parseFront(state.src);
  state.bodyLine = lines;
  let html = md.render(body, {});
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
  buildNotes();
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
    a.textContent = h.textContent.replace(/✎/g, "");
    a.className = "l" + h.tagName[1];
    nav.appendChild(a);
  }
}

// ---------- 打开和保存 ----------
async function openPath(path, keepScroll = false) {
  try {
    const doc = await T.core.invoke("open_doc", { path });
    const top = scroller.scrollTop;
    Object.assign(state, { path: doc.path, modified: doc.modified, src: doc.content });
    render();
    scroller.scrollTop = keepScroll ? top : 0;
    const name = baseName(doc.path);
    $("filename").textContent = name;
    document.title = name;
    T.window.getCurrentWindow().setTitle(`${name} — MD Reader`);
  } catch (e) {
    docEl.innerHTML = `<p class="error">${md.utils.escapeHtml(String(e))}</p>`;
  }
}

async function saveSource(src) {
  if (T) state.modified = await T.core.invoke("save_doc", { path: state.path, content: src });
  const top = scroller.scrollTop;
  state.src = src;
  render();
  scroller.scrollTop = top;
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
  if (!state.path || !pop.hidden) return;        // 正在写批注时不刷新
  const m = await T.core.invoke("doc_modified", { path: state.path });
  if (m && m !== state.modified) openPath(state.path, true);
}

// ---------- 选中文字 → 原文位置 ----------
const GAP = String.raw`(?:[*_~\x60\\]|\]\([^)]*\)|\]\[[^\]]*\]|[\[\]]|<[^>]*>)*`;
const escRe = (c) => c.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
// 渲染后的文字在原文里可能被 ** _ ` [ ](链接) 隔开，字与字之间允许出现这些记号
const textPattern = (t) => [...t].map((c) => (c === " " ? "\\s+" : escRe(c))).join(GAP);

function lineStarts(src) {
  const starts = [0];
  for (const m of src.matchAll(/\r?\n/g)) starts.push(m.index + m[0].length);
  starts.push(src.length);
  return starts;
}

function locateSelection() {
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!docEl.contains(range.commonAncestorContainer)) return null;
  const raw = sel.toString();
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return null;

  const elOf = (n) => (n.nodeType === 1 ? n : n.parentElement);
  const block = elOf(range.startContainer).closest("[data-line]");
  if (!block || block !== elOf(range.endContainer).closest("[data-line]")) {
    return { error: "一次只能标记同一段里的文字" };
  }
  if (elOf(range.commonAncestorContainer).closest("pre, .katex, mark.anno, .rev")
      || range.cloneContents().querySelector(".katex, mark.anno, pre, .rev")) {
    return { error: "代码、公式、修订和已经标记过的文字不能再标记" };
  }

  // 同一段里出现多次时，算出选中的是第几次
  const before = document.createRange();
  before.selectNodeContents(block);
  before.setEnd(range.startContainer, range.startOffset);
  const offset = before.toString().replace(/\s+/g, " ").length;
  const full = block.textContent.replace(/\s+/g, " ");
  let nth = 0;
  for (let i = full.indexOf(text); i >= 0 && i < offset; i = full.indexOf(text, i + 1)) nth++;

  const [l0, l1] = block.dataset.line.split(",").map(Number);
  const starts = lineStarts(state.src);
  const at = (l) => starts[Math.min(l + state.bodyLine, starts.length - 1)];
  const segStart = at(l0);
  const seg = state.src.slice(segStart, at(l1));
  const found = [...seg.matchAll(new RegExp(textPattern(text), "g"))];
  if (!found.length) return { error: "没能在原文里找到这段文字，试着少选几个字" };
  const m = found[Math.min(nth, found.length - 1)];
  const [s, e] = balance(seg, m.index, m.index + m[0].length);
  return { start: segStart + s, end: segStart + e, quote: text, rect: range.getBoundingClientRect() };
}

// 选区只盖住加粗、斜体或行内代码的一半时，把范围扩到整段格式，免得插入标记后格式断开
function balance(seg, s, e) {
  for (const mk of ["**", "__", "~~", "`", "*", "_"]) {
    const count = (str) => str.split(mk).length - 1;
    if (count(seg.slice(s, e)) % 2 === 0) continue;
    const after = seg.indexOf(mk, e);
    const before = seg.lastIndexOf(mk, s - 1);
    if (after >= 0 && count(seg.slice(0, s)) % 2 === 0) e = after + mk.length;
    else if (before >= 0) s = before;
  }
  return [s, e];
}

// ---------- 写批注 ----------
function withHeader(src) {
  const old = src.match(HEADER_RE);
  if (old) return old[0].startsWith(HEADER) ? src : src.replace(/<!-- MD Reader 批注说明[\s\S]*?-->/, HEADER);
  const eol = src.includes("\r\n") ? "\r\n" : "\n";
  const at = parseFront(src).length;
  return src.slice(0, at) + HEADER + eol + eol + src.slice(at);
}
const withoutUnusedHeader = (src) =>
  (listAnnos(src).length || listRevs(src).length ? src : src.replace(HEADER_RE, ""));

function addAnno(t, note) {
  const src = state.src;
  const tail = note ? `{>>${cleanNote(note)}<<}` : "";
  saveSource(withHeader(src.slice(0, t.start) + "{==" + src.slice(t.start, t.end) + "==}" + tail + src.slice(t.end)));
}

function updateAnno(k, note) {
  const a = listAnnos(state.src)[k];
  const tail = note.trim() ? `{>>${cleanNote(note)}<<}` : "";
  const src = state.src;
  saveSource(src.slice(0, a.index) + `{==${a.text}==}` + tail + src.slice(a.index + a.length));
}

function removeAnno(k) {
  const a = listAnnos(state.src)[k];
  const src = state.src;
  saveSource(withoutUnusedHeader(src.slice(0, a.index) + a.text + src.slice(a.index + a.length)));
}

// ---------- 接受或拒绝修订 ----------
// 从后往前替换，前面修订的位置不受影响
function resolveRevs(ks, accept) {
  const revs = listRevs(state.src);
  let src = state.src;
  for (const k of [...ks].sort((a, b) => b - a)) {
    const r = revs[k];
    src = src.slice(0, r.index) + (accept ? r.newText : r.oldText) + src.slice(r.index + r.length);
  }
  saveSource(withoutUnusedHeader(src));
}

function resolveAll(accept) {
  const n = listRevs(state.src).length;
  if (!n) return;
  resolveRevs([...Array(n).keys()], accept);
  toast(accept ? `已接受 ${n} 处修订` : `已拒绝 ${n} 处修订`);
}

// ---------- 浮动条和批注框 ----------
let popActions = {};

function placePop(rect) {
  pop.hidden = false;
  const w = pop.offsetWidth, h = pop.offsetHeight;
  let top = rect.top - h - 8;
  if (top < 46) top = rect.bottom + 8;
  const left = Math.min(Math.max(8, rect.left + rect.width / 2 - w / 2), innerWidth - w - 8);
  pop.style.top = Math.min(top, innerHeight - h - 8) + "px";
  pop.style.left = left + "px";
}

function hidePop() { pop.hidden = true; popActions = {}; }

function showSelectPop(t) {
  pop.className = "";
  pop.innerHTML = '<button data-act="hl">高亮</button><button data-act="note">批注</button>';
  popActions = {
    hl: () => { hidePop(); getSelection().removeAllRanges(); addAnno(t, ""); },
    note: () => showNotePop(t.rect, { quote: t.quote, onSave: (v) => addAnno(t, v) }),
  };
  placePop(t.rect);
}

function showNotePop(rect, { quote, note = "", onSave, onDelete }) {
  pop.className = "edit";
  pop.innerHTML =
    '<div class="quote"></div><textarea placeholder="写下修改意见（Ctrl+Enter 保存，Esc 取消）"></textarea>' +
    `<div class="actions">${onDelete ? '<button data-act="del" class="danger">删除标记</button>' : ""}` +
    '<span class="spacer"></span><button data-act="cancel">取消</button><button data-act="save" class="primary">保存</button></div>';
  pop.querySelector(".quote").textContent = quote;
  const box = pop.querySelector("textarea");
  box.value = note;
  popActions = {
    save: () => { const v = box.value; hidePop(); getSelection().removeAllRanges(); onSave(v); },
    cancel: hidePop,
    del: () => { hidePop(); onDelete(); },
  };
  box.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); popActions.save(); }
  });
  placePop(rect);
  box.focus();
}

function showRevPop(k, rect) {
  const r = listRevs(state.src)[k];
  pop.className = "edit rev-pop";
  const label = { ins: "新增", del: "删除", sub: "替换" }[r.kind];
  pop.innerHTML =
    `<div class="rev-kind">${label}</div><div class="rev-body"></div>` +
    (r.note ? '<div class="rev-note"></div>' : "") +
    '<div class="actions"><span class="spacer"></span>' +
    '<button data-act="reject">拒绝</button><button data-act="accept" class="primary">接受</button></div>';
  const body = pop.querySelector(".rev-body");
  if (r.oldText) body.insertAdjacentHTML("beforeend", "<del></del>");
  if (r.newText) body.insertAdjacentHTML("beforeend", "<ins></ins>");
  if (r.oldText) body.querySelector("del").textContent = plain(r.oldText);
  if (r.newText) body.querySelector("ins").textContent = plain(r.newText);
  if (r.note) pop.querySelector(".rev-note").textContent = r.note;
  popActions = {
    accept: () => { hidePop(); resolveRevs([k], true); },
    reject: () => { hidePop(); resolveRevs([k], false); },
  };
  placePop(rect);
}

function editAnno(k, rect) {
  const a = listAnnos(state.src)[k];
  showNotePop(rect, { quote: plain(a.text), note: a.note,
                      onSave: (v) => updateAnno(k, v), onDelete: () => removeAnno(k) });
}

pop.addEventListener("mousedown", (e) => {
  if (e.target.tagName !== "TEXTAREA") e.preventDefault();   // 点按钮时不让选区消失
});
pop.addEventListener("click", (e) => {
  const act = e.target.closest("button")?.dataset.act;
  if (act) popActions[act]?.();
});

docEl.addEventListener("mouseup", () => {
  setTimeout(() => {
    if (!pop.hidden && pop.classList.contains("edit")) return;
    const t = locateSelection();
    if (!t) return;
    if (t.error) { hidePop(); toast(t.error); return; }
    showSelectPop(t);
  }, 0);
});

function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.hidden = true), 2200);
}

// ---------- 批注列表 ----------
function flash(el) {
  if (!el) return;
  el.scrollIntoView({ block: "center" });
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 1200);
}

function buildRevs() {
  const revs = listRevs(state.src);
  $("revs").hidden = !revs.length;
  $("revs-count").textContent = `修订 ${revs.length} 处`;
  const list = $("revs-list");
  list.innerHTML = "";
  revs.forEach((r, k) => {
    const item = document.createElement("div");
    item.className = "note-item rev-item";
    item.innerHTML = '<div class="d"></div><div class="row"><span class="spacer"></span>' +
      '<button data-act="reject">拒绝</button><button data-act="accept">接受</button></div>';
    const d = item.querySelector(".d");
    if (r.oldText) d.insertAdjacentHTML("beforeend", "<del></del>");
    if (r.newText) d.insertAdjacentHTML("beforeend", "<ins></ins>");
    if (r.oldText) d.querySelector("del").textContent = plain(r.oldText);
    if (r.newText) d.querySelector("ins").textContent = plain(r.newText);
    if (r.note) {
      const n = document.createElement("div");
      n.className = "c";
      n.textContent = r.note;
      d.after(n);
    }
    item.onclick = (e) => {
      const act = e.target.closest("button")?.dataset.act;
      if (act) { resolveRevs([k], act === "accept"); return; }
      flash(docEl.querySelector(`.rev[data-rev="${k}"]`));
    };
    list.appendChild(item);
  });
}

function buildNotes() {
  const annos = listAnnos(state.src);
  const nRev = listRevs(state.src).length;
  $("btn-notes").textContent = (annos.length ? `批注 ${annos.length}` : "批注") + (nRev ? ` · 修订 ${nRev}` : "");
  $("notes-count").textContent = `批注 ${annos.length} 处`;
  buildRevs();
  const list = $("notes-list");
  list.innerHTML = annos.length ? "" :
    '<p class="hint">选中文字后点「高亮」或「批注」。批注会写进这个 md 文件，把文件发给 AI 时，它能看到标记的位置和你的意见。</p>';
  annos.forEach((a, k) => {
    const item = document.createElement("div");
    item.className = "note-item";
    item.innerHTML = '<div class="q"></div><div class="c"></div>';
    item.querySelector(".q").textContent = plain(a.text);
    const c = item.querySelector(".c");
    c.textContent = a.note || "仅高亮";
    if (!a.note) c.classList.add("none");
    item.onclick = () => flash(docEl.querySelector(`mark[data-anno="${k}"]`));
    list.appendChild(item);
  });
}

function copyNotes() {
  const annos = listAnnos(state.src);
  if (!annos.length) { toast("还没有批注"); return; }
  const name = state.path ? baseName(state.path) : "sample.md";
  const lines = annos.map((a, k) =>
    `${k + 1}. 原文：「${plain(a.text)}」\n   ${a.note ? "意见：" + a.note : "（仅高亮，无意见）"}`);
  navigator.clipboard.writeText(
    `以下是我阅读《${name}》时的标记和修改意见。文件里对应位置用 {==原文==}{>>意见<<} 标注。\n\n` + lines.join("\n") +
    "\n\n请按这些意见修改文件。修改时用修订标记写出改动，不要直接改写原文：新增写成 {++新增文字++}，" +
    "删除写成 {--删除文字--}，替换写成 {~~原文字~>新文字~~}，需要说明理由时在修订后紧跟 {>>理由<<}。" +
    "修订标记不要跨段落。处理完一条批注后，删掉它的 {==、==} 和 {>>意见<<}，保留原文和修订。");
  toast("已复制，可以直接粘贴给 AI");
}

// ---------- 版式 ----------
const MEASURE = { narrow: "860px", mid: "720px", wide: "580px" };   // 页边距越宽，正文栏越窄
const prefs = {
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "warm",
  font: "sans", size: 16, lh: 1.75, margin: "mid", align: "left", indent: false,
  ...JSON.parse(localStorage.getItem("prefs") || "{}"),
};

function applyPrefs() {
  const r = document.documentElement;
  r.dataset.theme = prefs.theme;
  r.dataset.tone = prefs.theme === "dark" || prefs.theme === "black" ? "dark" : "light";
  r.dataset.font = prefs.font;
  r.style.setProperty("--fs", prefs.size + "px");
  r.style.setProperty("--lh", prefs.lh);
  r.style.setProperty("--measure", MEASURE[prefs.margin]);
  r.style.setProperty("--align", prefs.align);
  r.style.setProperty("--indent", prefs.indent ? "2em" : "0");
  localStorage.setItem("prefs", JSON.stringify(prefs));
  $("size-val").textContent = prefs.size;
  for (const group of document.querySelectorAll("#layout [data-pref]")) {
    for (const b of group.querySelectorAll("button")) {
      b.classList.toggle("on", b.dataset.value === String(prefs[group.dataset.pref]));
    }
  }
}

function setSize(delta) {
  prefs.size = delta === 0 ? 16 : Math.min(28, Math.max(12, prefs.size + delta));
  applyPrefs();
}

$("layout").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.size) { setSize(Number(b.dataset.size)); return; }
  const key = b.parentElement.dataset.pref;
  const v = b.dataset.value;
  prefs[key] = v === "true" ? true : v === "false" ? false : isNaN(v) ? v : Number(v);
  applyPrefs();
});

// ---------- 其他交互 ----------
docEl.addEventListener("click", (e) => {
  const rev = e.target.closest(".rev, .rev-icon");
  if (rev && getSelection().isCollapsed) {
    const el = docEl.querySelector(`.rev[data-rev="${rev.dataset.rev}"]`);
    showRevPop(Number(rev.dataset.rev), el.getBoundingClientRect());
    e.preventDefault();
    return;
  }
  const anno = e.target.closest("mark.anno, .anno-icon");
  if (anno && getSelection().isCollapsed) {
    const mark = docEl.querySelector(`mark[data-anno="${anno.dataset.anno}"]`);
    editAnno(Number(anno.dataset.anno), mark.getBoundingClientRect());
    e.preventDefault();
    return;
  }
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
    document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();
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

function toggleSide(id, cls, key) {
  const el = $(id);
  el.hidden = !el.hidden;
  document.body.classList.toggle(cls, !el.hidden);
  localStorage.setItem(key, el.hidden ? "0" : "1");
}
const toggleOutline = () => toggleSide("outline", "with-outline", "outline");
const toggleNotes = () => toggleSide("notes", "with-notes", "notes");

$("btn-outline").onclick = toggleOutline;
$("btn-notes").onclick = toggleNotes;
$("btn-open").onclick = () => T && chooseFile();
$("btn-copy-notes").onclick = copyNotes;
$("btn-accept-all").onclick = () => resolveAll(true);
$("btn-reject-all").onclick = () => resolveAll(false);
$("btn-layout").onclick = (e) => { e.stopPropagation(); $("layout").hidden = !$("layout").hidden; };

document.addEventListener("mousedown", (e) => {
  if (!$("layout").hidden && !e.target.closest("#layout, #btn-layout")) $("layout").hidden = true;
  if (!pop.hidden && !e.target.closest("#pop")) hidePop();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { hidePop(); $("layout").hidden = true; return; }
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key;
  if (k === "o") { e.preventDefault(); if (T) chooseFile(); }
  else if (k === "\\") { e.preventDefault(); toggleOutline(); }
  else if (k === "=" || k === "+") { e.preventDefault(); setSize(1); }
  else if (k === "-") { e.preventDefault(); setSize(-1); }
  else if (k === "0") { e.preventDefault(); setSize(0); }
  else if (k === "r" && T && state.path) { e.preventDefault(); openPath(state.path, true); }
});

// ---------- 启动 ----------
applyPrefs();
if (localStorage.getItem("outline") === "1") toggleOutline();
if (localStorage.getItem("notes") === "1") toggleNotes();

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
  // 浏览器预览：读项目根目录的 sample.md，批注只改内存里的副本
  fetch("../sample.md").then((r) => r.text()).then((t) => {
    $("filename").textContent = "sample.md";
    state.src = t;
    render();
  });
}
