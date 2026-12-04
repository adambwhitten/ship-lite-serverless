//! # Template Gallery Commands
//!
//! Ship Lite Server-less doesn't fetch community templates from the internet.
//! The built-in starters ship inside the app; these commands keep the names the
//! frontend calls and return nothing to download.

use crate::errors::CommandError;

#[tauri::command]
#[tracing::instrument]
pub async fn fetch_community_templates(
    search: Option<String>,
    category: Option<String>,
    sort: Option<String>,
    pricing: Option<String>,
    limit: Option<u32>,
    offset: Option<u32>,
) -> Result<String, CommandError> {
    let _ = (search, category, sort, pricing, limit, offset);
    Ok(r#"{"templates":[]}"#.to_string())
}

#[tauri::command]
#[tracing::instrument]
pub async fn download_template_zip(url: String) -> Result<String, CommandError> {
    let _ = url;
    Err(CommandError::expected(
        "Community templates aren't available in Ship Lite Server-less. Use one of the built-in starters.",
    ))
}
