mod commands;
mod offline_models;
mod shared;
mod youtube;

use std::sync::Arc;

use shared::downloader::DownloadManager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let download_manager = Arc::new(DownloadManager::default());

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(download_manager)
        .invoke_handler(tauri::generate_handler![
            commands::get_toolchain_status,
            commands::inspect_url,
            commands::start_download,
            commands::cancel_download,
            commands::download_image_asset,
            commands::get_offline_model_slots,
            commands::prepare_local_playback
        ])
        .run(tauri::generate_context!())
        .expect("error while running OmniSave application");
}
