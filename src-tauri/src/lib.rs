mod commands;
mod instagram;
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
            commands::inspect_instagram,
            commands::inspect_instagram_stories,
            commands::inspect_instagram_highlight,
            commands::get_instagram_session_status,
            commands::open_instagram_login,
            commands::sync_instagram_session,
            commands::logout_instagram_session,
            commands::save_text_file,
            commands::prepare_local_playback,
            commands::prepare_remote_video_preview
        ])
        .run(tauri::generate_context!())
        .expect("error while running OmniSave application");
}
