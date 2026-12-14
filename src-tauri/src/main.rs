// 叙事工坊 · YeMu AI Novel 桌面壳
//
// 职责：
//   1. 开发模式（tauri dev）：beforeDevCommand 已通过 `desktop:api` 启动本地 Bun 服务
//      （固定 127.0.0.1:8787），这里等待其就绪后打开主窗口。
//   2. 生产模式：拉起随包分发的 Bun sidecar，先清理旧 port.txt，随机端口 + 端口文件回传，
//      后台持续消费 stdout/stderr 并写入 server.log（防止管道写满阻塞），主窗口指向 127.0.0.1:<port>。
//   3. 原生桌面能力：原生菜单栏与快捷键、文件夹拖入窗口即打开、窗口尺寸/位置/最大化状态记忆、
//      标题同步、在文件管理器中定位工作区、原生保存文稿。
//   4. 启动失败时弹出原生错误提示框；应用退出时回收 Bun 子进程。
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs::{self, OpenOptions};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
#[cfg(target_os = "macos")]
use tauri::menu::{Menu, MenuBuilder, MenuItemBuilder, SubmenuBuilder};
use tauri::{
    DragDropEvent, Emitter, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

const DEV_URL: &str = "127.0.0.1:8787";
const WINDOW_LABEL: &str = "main";
const DEFAULT_WIDTH: f64 = 1280.0;
const DEFAULT_HEIGHT: f64 = 820.0;
const MIN_WIDTH: f64 = 960.0;
const MIN_HEIGHT: f64 = 620.0;

struct ServerProcess {
    child: CommandChild,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct WindowState {
    width: f64,
    height: f64,
    x: Option<f64>,
    y: Option<f64>,
    maximized: bool,
}

static SERVER: Mutex<Option<ServerProcess>> = Mutex::new(None);
static WINDOW_STATE_CACHE: Mutex<Option<WindowState>> = Mutex::new(None);

#[tauri::command]
fn reveal_workspace_in_explorer(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("路径不能为空".to_string());
    }
    let target = PathBuf::from(trimmed);
    if !target.exists() {
        return Err(format!("路径不存在：{trimmed}"));
    }
    app.opener()
        .reveal_item_in_dir(&target)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn set_desktop_title(app: tauri::AppHandle, title: String) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(WINDOW_LABEL) {
        let label = if title.trim().is_empty() {
            "叙事工坊".to_string()
        } else {
            title
        };
        window.set_title(&label).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn save_text_file(path: String, content: String) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("保存路径不能为空".to_string());
    }
    let target = PathBuf::from(trimmed);
    if let Some(parent) = target.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|error| error.to_string())?;
        }
    }
    fs::write(&target, content).map_err(|error| error.to_string())
}

#[cfg(target_os = "macos")]
fn build_menu(app: &tauri::AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let open_workspace = MenuItemBuilder::with_id("open-workspace", "打开工作区…")
        .accelerator("CmdOrCtrl+O")
        .build(app)?;
    let new_workspace = MenuItemBuilder::with_id("new-workspace", "新建作品工作区…")
        .accelerator("CmdOrCtrl+Shift+N")
        .build(app)?;
    let switch_workspace =
        MenuItemBuilder::with_id("switch-workspace", "切换工作区").build(app)?;
    let close_workspace =
        MenuItemBuilder::with_id("close-workspace", "关闭当前工作区").build(app)?;
    let save_draft = MenuItemBuilder::with_id("save-draft", "保存当前章节")
        .accelerator("CmdOrCtrl+S")
        .build(app)?;
    let reveal_workspace =
        MenuItemBuilder::with_id("reveal-workspace", "在文件管理器中打开").build(app)?;

    let file_builder = SubmenuBuilder::new(app, "文件")
        .item(&open_workspace)
        .item(&new_workspace)
        .item(&switch_workspace)
        .item(&close_workspace)
        .separator()
        .item(&save_draft)
        .item(&reveal_workspace);
    #[cfg(not(target_os = "macos"))]
    let file_builder = file_builder.separator().quit();
    let file_menu = file_builder.build()?;

    let edit_menu = SubmenuBuilder::new(app, "编辑")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;

    let toggle_sidebar = MenuItemBuilder::with_id("toggle-sidebar", "切换侧边栏")
        .accelerator("CmdOrCtrl+B")
        .build(app)?;
    let open_search = MenuItemBuilder::with_id("search", "搜索作品与章节")
        .accelerator("CmdOrCtrl+K")
        .build(app)?;
    let reload_view = MenuItemBuilder::with_id("reload", "重新加载")
        .accelerator("CmdOrCtrl+R")
        .build(app)?;

    let view_menu = SubmenuBuilder::new(app, "视图")
        .item(&toggle_sidebar)
        .item(&open_search)
        .separator()
        .item(&reload_view)
        .build()?;

    let window_menu = SubmenuBuilder::new(app, "窗口")
        .minimize()
        .maximize()
        .separator()
        .close_window()
        .build()?;

    #[cfg(target_os = "macos")]
    let menu_builder = {
        let app_menu = SubmenuBuilder::new(app, "叙事工坊")
            .about(None)
            .separator()
            .services()
            .separator()
            .hide()
            .hide_others()
            .show_all()
            .separator()
            .quit()
            .build()?;
        MenuBuilder::new(app).item(&app_menu)
    };
    #[cfg(not(target_os = "macos"))]
    let menu_builder = MenuBuilder::new(app);

    menu_builder
        .item(&file_menu)
        .item(&edit_menu)
        .item(&view_menu)
        .item(&window_menu)
        .build()
}

#[cfg(target_os = "macos")]
fn handle_menu_event(app: &tauri::AppHandle, id: &str) {
    if id == "reload" {
        if let Some(window) = app.get_webview_window(WINDOW_LABEL) {
            let _ = window.reload();
        }
        return;
    }
    match id {
        "open-workspace"
        | "new-workspace"
        | "switch-workspace"
        | "close-workspace"
        | "save-draft"
        | "reveal-workspace"
        | "toggle-sidebar"
        | "search" => {
            let _ = app.emit("desktop://menu-action", id);
        }
        _ => {}
    }
}

fn main() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // 单实例：重复启动时把已有窗口提到前台。
            if let Some(window) = app.get_webview_window(WINDOW_LABEL) {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());

    // macOS 菜单位于系统顶部全局栏，不占用窗口内部空间；
    // Windows / Linux 采用现代无边框一体标题栏（类 Obsidian / Cursor / VS Code），不挂传统菜单栏。
    #[cfg(target_os = "macos")]
    let builder = builder
        .menu(build_menu)
        .on_menu_event(|app, event| {
            handle_menu_event(app, event.id().as_ref());
        });

    builder
        .on_window_event(|window, event| {
            if window.label() != WINDOW_LABEL {
                return;
            }
            match event {
                WindowEvent::Resized(_) => {
                    capture_window_state(window, false);
                    if let Ok(maximized) = window.is_maximized() {
                        let _ = window
                            .app_handle()
                            .emit("desktop://maximized-changed", maximized);
                    }
                }
                WindowEvent::Moved(_) => {
                    capture_window_state(window, false);
                }
                WindowEvent::CloseRequested { .. } => {
                    capture_window_state(window, true);
                }
                WindowEvent::Destroyed => {
                    kill_local_server();
                }
                WindowEvent::DragDrop(drop_event) => match drop_event {
                    DragDropEvent::Enter { .. } => {
                        let _ = window.app_handle().emit("desktop://drag-state", true);
                    }
                    DragDropEvent::Leave => {
                        let _ = window.app_handle().emit("desktop://drag-state", false);
                    }
                    DragDropEvent::Drop { paths, .. } => {
                        let _ = window.app_handle().emit("desktop://drag-state", false);
                        let list: Vec<String> = paths
                            .iter()
                            .map(|item| item.to_string_lossy().into_owned())
                            .collect();
                        if !list.is_empty() {
                            let _ = window.app_handle().emit("desktop://drop-paths", list);
                        }
                    }
                    _ => {}
                },
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            reveal_workspace_in_explorer,
            set_desktop_title,
            save_text_file,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                if let Err(error) = boot(&handle).await {
                    let message = format!("本地创作服务启动失败：{error}");
                    eprintln!("[desktop] {message}");
                    handle
                        .dialog()
                        .message(message)
                        .title("叙事工坊启动失败")
                        .kind(MessageDialogKind::Error)
                        .blocking_show();
                    handle.exit(1);
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("failed to build tauri application")
        .run(|app, event| {
            if matches!(event, RunEvent::Exit) {
                flush_cached_window_state(app);
                kill_local_server();
            }
        });
}

fn kill_local_server() {
    if let Ok(mut guard) = SERVER.lock() {
        if let Some(proc) = guard.take() {
            let _ = proc.child.kill();
        }
    }
}

/// 异步启动本地 Bun 服务并创建主窗口。
async fn boot(app: &tauri::AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let url = if tauri::is_dev() {
        // 开发模式：`bun run desktop:api` 已经在 127.0.0.1:8787 监听
        wait_reachable(DEV_URL, 60).await?;
        format!("http://{DEV_URL}")
    } else {
        spawn_local_server(app).await?
    };

    create_main_window(app, &url)?;
    Ok(())
}

#[cfg(windows)]
fn normalize_windows_path(path: PathBuf) -> PathBuf {
    let raw = path.to_string_lossy();
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        PathBuf::from(stripped)
    } else {
        path
    }
}

#[cfg(not(windows))]
fn normalize_windows_path(path: PathBuf) -> PathBuf {
    path
}

/// 生产模式：以本地模式拉起随包 Bun sidecar。
async fn spawn_local_server(app: &tauri::AppHandle) -> Result<String, Box<dyn std::error::Error>> {
    let data_dir = normalize_windows_path(app.path().app_data_dir()?);
    fs::create_dir_all(&data_dir)?;
    let resource_dir = normalize_windows_path(app.path().resource_dir()?);

    // 打包时 `bundle.resources` 指向 `../.server-runtime/*`：
    // Tauri v2 会把父级路径 `../` 映射为 `_up_/`，即 resource_dir/_up_/.server-runtime。
    // 同时兼容直接位于 `.server-runtime/` 或平铺在 `resource_dir/` 的布局。
    let candidates = [
        resource_dir.join("_up_").join(".server-runtime"),
        resource_dir.join(".server-runtime"),
        resource_dir.clone(),
    ];
    let runtime_dir = candidates
        .into_iter()
        .find(|dir| dir.join("server").join("index.mjs").exists())
        .ok_or_else(|| {
            format!(
                "server bundle missing under resource_dir: {}",
                resource_dir.display()
            )
        })?;
    let server_entry = runtime_dir.join("server").join("index.mjs");

    let auth_secret = ensure_local_auth_secret(&data_dir)?;
    let port_file = data_dir.join("port.txt");
    let story_data_file = data_dir.join("db.json");
    let log_file = data_dir.join("server.log");

    // 清除上次异常退出遗留的旧端口文件，避免误连已失效端口。
    let _ = fs::remove_file(&port_file);
    let _ = fs::write(&log_file, "");

    let (mut rx, child) = app
        .shell()
        .sidecar("bun")?
        .args([std::ffi::OsString::from(server_entry.into_os_string())])
        .env("AUTH_SECRET", auth_secret)
        .env("HOST", "127.0.0.1")
        .env("PORT", "0")
        .env("STORY_PORT_FILE", port_file.to_string_lossy().into_owned())
        .env(
            "STORY_DATA_FILE",
            story_data_file.to_string_lossy().into_owned(),
        )
        .env("DESKTOP_DATA_DIR", data_dir.to_string_lossy().into_owned())
        .env("STORY_PARENT_PID", std::process::id().to_string())
        .env("NODE_ENV", "production")
        .env("ALLOW_SHARED_MODEL_KEY", "false")
        .current_dir(runtime_dir)
        .spawn()?;

    if let Ok(mut guard) = SERVER.lock() {
        *guard = Some(ServerProcess { child });
    }

    // 持续消费子进程输出，防止 stdout/stderr 管道缓冲写满导致服务死锁，并落盘便于排障。
    tauri::async_runtime::spawn(async move {
        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(line) => {
                    let text = String::from_utf8_lossy(&line);
                    append_server_log(&log_file, "[stdout]", text.trim_end());
                }
                CommandEvent::Stderr(line) => {
                    let text = String::from_utf8_lossy(&line);
                    append_server_log(&log_file, "[stderr]", text.trim_end());
                }
                CommandEvent::Error(err) => {
                    append_server_log(&log_file, "[error]", &err);
                }
                CommandEvent::Terminated(payload) => {
                    append_server_log(
                        &log_file,
                        "[exit]",
                        &format!("code={:?} signal={:?}", payload.code, payload.signal),
                    );
                    break;
                }
                _ => {}
            }
        }
    });

    let port = wait_for_port_file(&port_file, 60).await?;
    let url = format!("http://127.0.0.1:{port}");
    wait_reachable(&format!("127.0.0.1:{port}"), 10).await?;
    Ok(url)
}

fn append_server_log(log_file: &Path, tag: &str, message: &str) {
    use std::io::Write;
    if message.is_empty() {
        return;
    }
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(log_file) {
        let _ = writeln!(file, "{tag} {message}");
    }
}

/// 在数据目录读写持久化 AUTH_SECRET，保证本地加密的模型 Key 重启后仍可解密。
fn ensure_local_auth_secret(data_dir: &Path) -> Result<String, Box<dyn std::error::Error>> {
    use std::fmt::Write;
    let secret_file = data_dir.join("auth-secret");
    if let Ok(raw) = fs::read_to_string(&secret_file) {
        let trimmed = raw.trim().to_string();
        if trimmed.len() >= 32 {
            return Ok(trimmed);
        }
    }
    let mut bytes = [0u8; 48];
    getrandom::getrandom(&mut bytes).map_err(|error| format!("生成本地密钥失败: {error}"))?;
    let mut generated = String::with_capacity(96);
    for byte in bytes {
        write!(&mut generated, "{byte:02x}")?;
    }
    fs::write(&secret_file, &generated)?;
    Ok(generated)
}

fn window_state_path(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join("window-state.json"))
}

fn load_window_state(app: &tauri::AppHandle) -> Option<WindowState> {
    let path = window_state_path(app)?;
    let raw = fs::read_to_string(path).ok()?;
    let state: WindowState = serde_json::from_str(&raw).ok()?;
    if !state.width.is_finite()
        || !state.height.is_finite()
        || state.width < MIN_WIDTH
        || state.height < MIN_HEIGHT
        || state.width > 6000.0
        || state.height > 4000.0
    {
        return None;
    }
    Some(state)
}

fn persist_window_state(app: &tauri::AppHandle, state: &WindowState) {
    let Some(path) = window_state_path(app) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(serialized) = serde_json::to_string_pretty(state) {
        let temp = path.with_extension("json.tmp");
        if fs::write(&temp, serialized).is_ok() {
            let _ = fs::rename(&temp, &path);
        }
    }
}

fn capture_window_state(window: &tauri::Window, flush_immediately: bool) {
    if window.is_minimized().unwrap_or(false) {
        return;
    }
    let maximized = window.is_maximized().unwrap_or(false);
    let scale = window.scale_factor().unwrap_or(1.0).max(0.5);
    let next_state = if maximized {
        let existing = WINDOW_STATE_CACHE
            .lock()
            .ok()
            .and_then(|guard| guard.clone());
        WindowState {
            width: existing.as_ref().map(|s| s.width).unwrap_or(DEFAULT_WIDTH),
            height: existing
                .as_ref()
                .map(|s| s.height)
                .unwrap_or(DEFAULT_HEIGHT),
            x: existing.as_ref().and_then(|s| s.x),
            y: existing.as_ref().and_then(|s| s.y),
            maximized: true,
        }
    } else {
        let Ok(size) = window.inner_size() else {
            return;
        };
        let width = (size.width as f64) / scale;
        let height = (size.height as f64) / scale;
        if width < MIN_WIDTH || height < MIN_HEIGHT {
            return;
        }
        let pos = window.outer_position().ok();
        let x = pos.map(|p| (p.x as f64) / scale);
        let y = pos.map(|p| (p.y as f64) / scale);
        WindowState {
            width: width.round(),
            height: height.round(),
            x: x.map(|v| v.round()),
            y: y.map(|v| v.round()),
            maximized: false,
        }
    };
    if let Ok(mut guard) = WINDOW_STATE_CACHE.lock() {
        *guard = Some(next_state.clone());
    }
    if flush_immediately {
        persist_window_state(window.app_handle(), &next_state);
    }
}

fn flush_cached_window_state(app: &tauri::AppHandle) {
    let cached = WINDOW_STATE_CACHE
        .lock()
        .ok()
        .and_then(|guard| guard.clone());
    if let Some(state) = cached {
        persist_window_state(app, &state);
    }
}

fn create_main_window(
    app: &tauri::AppHandle,
    url: &str,
) -> Result<(), Box<dyn std::error::Error>> {
    let parsed: tauri::Url = url.parse()?;
    let saved = load_window_state(app);
    if let Some(ref state) = saved {
        if let Ok(mut guard) = WINDOW_STATE_CACHE.lock() {
            *guard = Some(state.clone());
        }
    }

    let mut builder = WebviewWindowBuilder::new(app, WINDOW_LABEL, WebviewUrl::External(parsed))
        .title("叙事工坊")
        .min_inner_size(MIN_WIDTH, MIN_HEIGHT);

    #[cfg(target_os = "windows")]
    {
        // Windows 采用无边框原生阴影窗口，配合前端一体化自定义标题栏呈现现代桌面 App 观感。
        builder = builder.decorations(false).shadow(true);
    }
    #[cfg(target_os = "macos")]
    {
        builder = builder
            .title_bar_style(tauri::TitleBarStyle::Overlay)
            .hidden_title(true);
    }

    if let Some(state) = saved {
        builder = builder.inner_size(state.width, state.height);
        if let (Some(x), Some(y)) = (state.x, state.y) {
            if x.is_finite() && y.is_finite() && (-160.0..=10000.0).contains(&x) && (-80.0..=6000.0).contains(&y) {
                builder = builder.position(x, y);
            } else {
                builder = builder.center();
            }
        } else {
            builder = builder.center();
        }
        if state.maximized {
            builder = builder.maximized(true);
        }
    } else {
        builder = builder.inner_size(DEFAULT_WIDTH, DEFAULT_HEIGHT).center();
    }

    builder.build()?;
    Ok(())
}

async fn wait_reachable(addr: &str, seconds: u64) -> Result<(), Box<dyn std::error::Error>> {
    let socket_addr: SocketAddr = addr.parse()?;
    let deadline = std::time::Instant::now() + Duration::from_secs(seconds);
    while std::time::Instant::now() < deadline {
        if TcpStream::connect_timeout(&socket_addr, Duration::from_millis(800)).is_ok() {
            return Ok(());
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    Err(format!("服务未在 {seconds}s 内就绪: {addr}").into())
}

async fn wait_for_port_file(
    port_file: &Path,
    seconds: u64,
) -> Result<u16, Box<dyn std::error::Error>> {
    let deadline = std::time::Instant::now() + Duration::from_secs(seconds);
    while std::time::Instant::now() < deadline {
        if let Ok(raw) = fs::read_to_string(port_file) {
            if let Ok(port) = raw.trim().parse::<u16>() {
                if port > 0 {
                    return Ok(port);
                }
            }
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    Err(format!("等待端口文件超时: {}", port_file.display()).into())
}
