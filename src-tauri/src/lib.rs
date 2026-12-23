mod commands;
mod file_tools;
mod instagram;
mod offline_models;
mod pinterest;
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
        .setup(|app| {
            file_tools::clear_finished(app.handle());
            Ok(())
        })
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
            commands::get_youtube_session_status,
            commands::open_youtube_login,
            commands::logout_youtube_session,
            commands::inspect_pinterest,
            commands::get_pinterest_session_status,
            commands::open_pinterest_login,
            commands::logout_pinterest_session,
            file_tools::get_feature_status,
            file_tools::save_tool_file,
            file_tools::convert_office_file,
            file_tools::web_page_to_pdf,
            file_tools::decode_image_file,
            file_tools::compress_video,
            file_tools::keep_video,
            file_tools::list_ai_models,
            file_tools::ask_ai_model,
            commands::save_text_file,
            commands::prepare_local_playback,
            commands::prepare_remote_video_preview,
            commands::prepare_remote_image_preview
        ])
        .run(tauri::generate_context!())
        .expect("error while running OmniSave application");
}
