use std::path::PathBuf;

use image::ImageFormat;

use crate::shared::models::{ImageDownloadRequest, ImageDownloadResult};

pub fn sanitize_filename(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "omnisave_asset".to_string()
    } else {
        trimmed.chars().take(120).collect()
    }
}

pub fn parse_image_format(ext: &str) -> Result<(ImageFormat, &'static str), String> {
    match ext.trim().to_ascii_lowercase().as_str() {
        "jpg" | "jpeg" => Ok((ImageFormat::Jpeg, "jpg")),
        "png" => Ok((ImageFormat::Png, "png")),
        "webp" => Ok((ImageFormat::WebP, "webp")),
        "avif" => Ok((ImageFormat::Avif, "avif")),
        other => Err(format!("Unsupported image format: {other}")),
    }
}

pub async fn download_and_convert_image(
    req: ImageDownloadRequest,
) -> Result<ImageDownloadResult, String> {
    let (img_format, ext) = parse_image_format(&req.target_format)?;

    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;

    let response = client
        .get(&req.url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch image URL: {e}"))?;

    if !response.status().is_success() {
        return Err(format!(
            "Image server returned HTTP status {}",
            response.status()
        ));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed to read image payload: {e}"))?;

    let output_dir = PathBuf::from(&req.output_dir);
    std::fs::create_dir_all(&output_dir)
        .map_err(|e| format!("Failed to create output folder: {e}"))?;

    let safe_stem = sanitize_filename(&req.file_stem);
    let target_path = output_dir.join(format!("{safe_stem}.{ext}"));
    let target_path_clone = target_path.clone();

    let (width, height, written_bytes) = tokio::task::spawn_blocking(move || -> Result<(u32, u32, u64), String> {
        let decoded = image::load_from_memory(&bytes)
            .map_err(|e| format!("Failed to decode image bytes: {e}"))?;
        let width = decoded.width();
        let height = decoded.height();

        if img_format == ImageFormat::Jpeg {
            let rgb = decoded.to_rgb8();
            rgb.save_with_format(&target_path_clone, ImageFormat::Jpeg)
                .map_err(|e| format!("Failed to encode JPG image: {e}"))?;
        } else {
            decoded
                .save_with_format(&target_path_clone, img_format)
                .map_err(|e| format!("Failed to encode {ext} image: {e}"))?;
        }

        let meta = std::fs::metadata(&target_path_clone)
            .map_err(|e| format!("Failed to verify saved image: {e}"))?;
        Ok((width, height, meta.len()))
    })
    .await
    .map_err(|e| format!("Image conversion task failed: {e}"))??;

    Ok(ImageDownloadResult {
        file_path: target_path.to_string_lossy().to_string(),
        format: ext.to_uppercase(),
        width,
        height,
        bytes: written_bytes,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitizes_invalid_windows_chars() {
        let name = sanitize_filename("My: Video / Test? *4K*");
        assert_eq!(name, "My_ Video _ Test_ _4K_");
    }

    #[test]
    fn parses_supported_image_formats() {
        assert_eq!(parse_image_format("JPG").unwrap().1, "jpg");
        assert_eq!(parse_image_format("png").unwrap().1, "png");
        assert_eq!(parse_image_format("webp").unwrap().1, "webp");
        assert_eq!(parse_image_format("avif").unwrap().1, "avif");
        assert!(parse_image_format("bmp").is_err());
    }
}
