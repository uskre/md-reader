// Release 版不弹出控制台窗口
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Serialize)]
struct Doc {
    path: String,
    content: String,
    modified: u64,
}

fn modified_ms(path: &Path) -> u64 {
    std::fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_millis() as u64)
}

/// 先按 UTF-8 读（去掉 BOM），不是合法 UTF-8 时按 GBK 解码，兼容 Windows 上的旧中文文件。
fn decode(bytes: &[u8]) -> String {
    let bytes = bytes.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(bytes);
    match std::str::from_utf8(bytes) {
        Ok(s) => s.to_owned(),
        Err(_) => encoding_rs::GBK.decode(bytes).0.into_owned(),
    }
}

/// 双击 .md 时，Windows 把文件路径作为第一个参数传进来。
#[tauri::command]
fn launch_path() -> Option<String> {
    let arg = std::env::args().skip(1).find(|a| !a.starts_with('-'))?;
    let path = PathBuf::from(arg);
    let path = std::fs::canonicalize(&path).unwrap_or(path);
    Some(path.to_string_lossy().trim_start_matches(r"\\?\").to_owned())
}

#[tauri::command]
fn open_doc(path: String) -> Result<Doc, String> {
    let p = Path::new(&path);
    let bytes = std::fs::read(p).map_err(|e| format!("无法打开 {path}：{e}"))?;
    Ok(Doc { content: decode(&bytes), modified: modified_ms(p), path })
}

/// 写回批注。返回新的修改时间，前端据此不把自己的保存当成外部修改。
#[tauri::command]
fn save_doc(path: String, content: String) -> Result<u64, String> {
    std::fs::write(&path, content).map_err(|e| format!("无法保存 {path}：{e}"))?;
    Ok(modified_ms(Path::new(&path)))
}

/// 前端每秒问一次修改时间，文件被改过就重新渲染。
#[tauri::command]
fn doc_modified(path: String) -> u64 {
    modified_ms(Path::new(&path))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![launch_path, open_doc, save_doc, doc_modified])
        .run(tauri::generate_context!())
        .expect("failed to start MD Reader");
}
