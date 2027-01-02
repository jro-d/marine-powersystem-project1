// The simulator in a window of its own. The ship itself is the same web page as online; this program carries its files and shows them
// without a browser and without the internet.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};

/// Size of the window when the program was closed last, in points, and whether it filled the screen.
#[derive(Serialize, Deserialize, Clone, Copy)]
struct Place { width: f64, height: f64, maximized: bool }
impl Default for Place { fn default() -> Self { Place { width: 1440.0, height: 900.0, maximized: true } } }

fn file(app: &AppHandle) -> Option<PathBuf> { app.path().app_config_dir().ok().map(|dir| dir.join("window.json")) }
fn remembered(app: &AppHandle) -> Place {
    let place: Place = file(app).and_then(|f| fs::read(f).ok()).and_then(|t| serde_json::from_slice(&t).ok()).unwrap_or_default();
    if place.width >= 900.0 && place.height >= 600.0 { place } else { Place::default() }
}
/// A maximized window keeps the size it had before. A window that fills the screen or is minimized tells nothing.
fn remember(window: &WebviewWindow) {
    let app = window.app_handle();
    if window.is_fullscreen().unwrap_or(false) || window.is_minimized().unwrap_or(false) { return; }
    let mut place = remembered(app); place.maximized = window.is_maximized().unwrap_or(false);
    if !place.maximized { if let (Ok(size), Ok(scale)) = (window.inner_size(), window.scale_factor()) { let s = size.to_logical::<f64>(scale); place.width = s.width; place.height = s.height; } }
    if let (Some(f), Ok(text)) = (file(app), serde_json::to_vec(&place)) { let _ = f.parent().map(fs::create_dir_all); let _ = fs::write(f, text); }
}

#[tauri::command]
fn full_screen(window: WebviewWindow) -> Result<(), String> {
    let on = window.is_fullscreen().map_err(|e| e.to_string())?;
    window.set_fullscreen(!on).map_err(|e| e.to_string())
}

/// F11 fills the screen. An app has no tabs, so the links that open one are left out.
const IN_APP: &str = r#"
addEventListener('keydown', (e) => { if (e.key === 'F11') { e.preventDefault(); if (!e.repeat) window.__TAURI_INTERNALS__.invoke('full_screen'); } }, true);
addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'a[target="_blank"] { display: none !important; }'; document.head.append(s); });
"#;

fn main() {
    tauri::Builder::default()
        // Started a second time, it shows the window that is open already
        .plugin(tauri_plugin_single_instance::init(|app, _, _| if let Some(w) = app.get_webview_window("main") { let _ = w.unminimize(); let _ = w.set_focus(); }))
        .invoke_handler(tauri::generate_handler![full_screen])
        .setup(|app| {
            let place = remembered(app.handle());
            // The name comes from the settings; the Preview adds which branch it was built from and when
            let name = &app.package_info().name;
            let title = match option_env!("KEEL_BUILD") { Some(build) => format!("{name} ({build})"), None => name.clone() };
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title(title).inner_size(place.width, place.height).min_inner_size(900.0, 600.0).center().maximized(place.maximized)
                .background_color(tauri::window::Color(11, 38, 52, 255))
                // The first switches are Tauri's own; the last asks for the strong graphics card on laptops that have two
                .additional_browser_args("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --force_high_performance_gpu")
                .initialization_script(IN_APP).build()?;
            let w = window.clone();
            window.on_window_event(move |event| if let WindowEvent::CloseRequested { .. } = event { remember(&w) });
            Ok(())
        })
        .run(tauri::generate_context!()).expect("the window could not be opened");
}
