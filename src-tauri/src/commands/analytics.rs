//! # Analytics (none)
//!
//! Ship Lite Server-less sends no analytics, usage data or identifiers
//! anywhere. These commands keep the names the frontend calls, and do nothing.

use crate::errors::CommandError;

/// Kept so startup code needs no special case. Does nothing.
pub fn init_analytics() {}

/// Kept for backend callers (workflow runs). Does nothing.
pub(crate) fn track_backend_event(_event_name: &str, _properties: serde_json::Value) {}

#[tauri::command]
#[tracing::instrument]
pub async fn track_event(
    event_name: String,
    properties: Option<serde_json::Value>,
    distinct_id: Option<String>,
) -> Result<(), CommandError> {
    let _ = (event_name, properties, distinct_id);
    Ok(())
}

#[tauri::command]
#[tracing::instrument]
pub async fn identify_user(
    user_id: String,
    properties: Option<serde_json::Value>,
    set_once: Option<serde_json::Value>,
) -> Result<(), CommandError> {
    let _ = (user_id, properties, set_once);
    Ok(())
}

/// Always off.
#[tauri::command]
#[tracing::instrument]
pub fn get_analytics_enabled() -> Result<bool, CommandError> {
    Ok(false)
}

/// Ignored: analytics can't be turned on.
#[tauri::command]
#[tracing::instrument]
pub fn set_analytics_enabled(enabled: bool) -> Result<(), CommandError> {
    let _ = enabled;
    Ok(())
}
