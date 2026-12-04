//! Writes the Ship Lite Bridge plugin to disk for the Figma desktop app.
//!
//! Figma loads a development plugin from a manifest on disk, so the plugin
//! lives at a fixed path in Ship Lite's app data and is rewritten whenever the
//! agent bridge starts: the bridge's port and token are baked into it, and a
//! rewrite keeps them current. The person imports the manifest once.

use std::path::PathBuf;

use tauri::Manager;

const CODE: &str = include_str!("../../../figma-plugin/code.js");
const UI: &str = include_str!("../../../figma-plugin/ui.html");

fn plugin_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|d| d.join("figma-plugin"))
}

/// The manifest to import into Figma, once the plugin has been written.
pub fn manifest_path(app: &tauri::AppHandle) -> Option<PathBuf> {
    plugin_dir(app)
        .map(|d| d.join("manifest.json"))
        .filter(|p| p.exists())
}

/// The plugin's manifest. Network access is limited to Ship Lite's loopback
/// port; `devAllowedDomains` is what Figma allows a development plugin, and it
/// only accepts `localhost` (an IP address is rejected as "not a valid URL").
pub fn manifest(port: u16) -> String {
    let manifest = serde_json::json!({
        "name": "Ship Lite Bridge",
        "id": "shiplite-bridge",
        "api": "1.0.0",
        "main": "code.js",
        "ui": "ui.html",
        "editorType": ["figma", "figjam"],
        "documentAccess": "dynamic-page",
        "permissions": ["currentuser", "teamlibrary"],
        "networkAccess": {
            "allowedDomains": ["none"],
            "devAllowedDomains": [format!("http://localhost:{port}")],
            "reasoning": "Talks only to Ship Lite on this Mac."
        }
    });
    serde_json::to_string_pretty(&manifest).unwrap_or_default()
}

/// Write (or refresh) the plugin for the bridge at `port` with `token`.
pub fn write(app: &tauri::AppHandle, port: u16, token: &str) {
    let Some(dir) = plugin_dir(app) else {
        return;
    };
    let base = format!("http://localhost:{port}/figma/{token}");
    let result = std::fs::create_dir_all(&dir)
        .and_then(|()| std::fs::write(dir.join("manifest.json"), manifest(port)))
        .and_then(|()| std::fs::write(dir.join("code.js"), CODE))
        .and_then(|()| std::fs::write(dir.join("ui.html"), UI.replace("{{BASE}}", &base)));
    if let Err(error) = result {
        tracing::warn!(%error, "couldn't write the Figma plugin");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_manifest_only_allows_this_port() {
        let value: serde_json::Value = serde_json::from_str(&manifest(4923)).unwrap();
        assert_eq!(
            value["networkAccess"]["devAllowedDomains"][0],
            "http://localhost:4923"
        );
        assert_eq!(value["networkAccess"]["allowedDomains"][0], "none");
    }

    #[test]
    fn the_ui_has_a_place_for_the_address() {
        assert!(UI.contains("'{{BASE}}'"));
    }
}
