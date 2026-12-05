use serde::Serialize;
use tauri::{Emitter, Manager, WindowEvent};

#[derive(Serialize)]
struct AppInfo {
    name: &'static str,
    version: &'static str,
    platform: &'static str,
    content_protected: bool,
}

#[tauri::command]
fn get_app_info() -> AppInfo {
    AppInfo {
        name: "Sadra-CPMAI-Secure",
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        content_protected: true,
    }
}

#[tauri::command]
fn enforce_content_protection(window: tauri::WebviewWindow) -> Result<bool, String> {
    window
        .set_content_protected(true)
        .map_err(|e| format!("Failed to enforce content protection: {}", e))?;
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            enforce_content_protection
        ])
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_content_protected(true);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::Focused(focused) = event {
                let _ = window.set_content_protected(true);
                let _ = window.emit("secure-focus-changed", *focused);
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Sadra CPMAI Secure desktop viewer");
}
