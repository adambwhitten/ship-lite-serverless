//! Plugin trust: which plugins the user has allowed to run, per project.
//!
//! A plugin's bundle runs inside the main window with full access to the
//! backend, and the registry and bundles live *inside the project*
//! (`.shiplite/plugins/`). So a cloned or imported repo could arrive with a
//! plugin that runs the moment the project opens. Trust closes that: the
//! backend only hands a bundle to the frontend when the user has allowed that
//! exact plugin in that exact project, and for an installed plugin, that exact
//! code (a SHA-256 of `dist/index.js`). Changed code needs allowing again.
//!
//! - Installing a plugin through the app allows it.
//! - Updating keeps it allowed only if it already was, so the automatic
//!   "missing bundle" self-heal can never allow a plugin by itself.
//! - Linking a dev plugin allows that local folder (not a hash: dev bundles
//!   change on every rebuild), so a planted registry entry pointing somewhere
//!   else stays blocked.
//!
//! The list lives outside every project, in `~/.ship-studio/plugin-trust.json`
//! (owner-only), shared by the dev build and the installed app.

use crate::errors::CommandError;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// The error message the frontend matches on to offer "Allow".
pub const NOT_TRUSTED_MESSAGE: &str = "Plugin not allowed yet";

static TRUST_LOCK: Mutex<()> = Mutex::new(());

#[derive(Serialize, Deserialize, Clone, PartialEq, Debug)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum TrustGrant {
    /// An installed plugin, pinned to the SHA-256 of its bundle.
    Bundle { sha256: String },
    /// A linked dev plugin, pinned to its canonical local folder.
    DevPath { path: String },
}

#[derive(Serialize, Deserialize, Default)]
struct TrustFile {
    /// Canonical project path → plugin id → grant.
    #[serde(default)]
    projects: HashMap<String, HashMap<String, TrustGrant>>,
}

fn trust_path() -> PathBuf {
    crate::utils::ship_lite_home().join("plugin-trust.json")
}

fn project_key(project_path: &str) -> String {
    fs::canonicalize(project_path)
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|_| project_path.to_string())
}

fn read_file(path: &Path) -> TrustFile {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write_file(path: &Path, file: &TrustFile) -> Result<(), CommandError> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)
            .map_err(|e| crate::utils::classify_fs_error("create ~/.ship-lite", dir, &e))?;
    }
    let json = serde_json::to_string_pretty(file).map_err(|e| CommandError::Other {
        message: format!("Failed to encode plugin trust: {e}"),
    })?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json)
        .map_err(|e| crate::utils::classify_fs_error("save plugin trust", &tmp, &e))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&tmp, fs::Permissions::from_mode(0o600));
    }
    fs::rename(&tmp, path)
        .map_err(|e| crate::utils::classify_fs_error("save plugin trust", path, &e))?;
    Ok(())
}

/// SHA-256 (hex) of a bundle's source.
pub fn bundle_hash(source: &str) -> String {
    let digest = Sha256::digest(source.as_bytes());
    digest.iter().map(|b| format!("{b:02x}")).collect()
}

/// Canonical form of a dev plugin folder, for comparing grants.
pub fn dev_path_key(local_path: &str) -> String {
    fs::canonicalize(local_path)
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|_| local_path.to_string())
}

fn grant_at(file_path: &Path, project_path: &str, plugin_id: &str) -> Option<TrustGrant> {
    read_file(file_path)
        .projects
        .get(&project_key(project_path))
        .and_then(|plugins| plugins.get(plugin_id))
        .cloned()
}

fn set_at(
    file_path: &Path,
    project_path: &str,
    plugin_id: &str,
    grant: Option<TrustGrant>,
) -> Result<(), CommandError> {
    let _guard = TRUST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut file = read_file(file_path);
    let key = project_key(project_path);
    match grant {
        Some(grant) => {
            file.projects
                .entry(key)
                .or_default()
                .insert(plugin_id.to_string(), grant);
        }
        None => {
            if let Some(plugins) = file.projects.get_mut(&key) {
                plugins.remove(plugin_id);
                if plugins.is_empty() {
                    file.projects.remove(&key);
                }
            }
        }
    }
    write_file(file_path, &file)
}

/// The user's grant for this plugin in this project, if any.
pub fn grant_for(project_path: &str, plugin_id: &str) -> Option<TrustGrant> {
    grant_at(&trust_path(), project_path, plugin_id)
}

/// Record (or replace) the grant for this plugin in this project.
pub fn allow(project_path: &str, plugin_id: &str, grant: TrustGrant) -> Result<(), CommandError> {
    set_at(&trust_path(), project_path, plugin_id, Some(grant))
}

/// Forget the grant (on uninstall / unlink).
pub fn forget(project_path: &str, plugin_id: &str) -> Result<(), CommandError> {
    set_at(&trust_path(), project_path, plugin_id, None)
}

/// Whether this exact bundle (or dev folder) is allowed to run.
pub fn is_allowed(project_path: &str, plugin_id: &str, candidate: &TrustGrant) -> bool {
    grant_for(project_path, plugin_id).as_ref() == Some(candidate)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_file(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("ship-lite-trust-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir.join("plugin-trust.json")
    }

    #[test]
    fn a_grant_matches_only_the_exact_bundle_it_was_given_for() {
        let file = temp_file("bundle");
        let grant = TrustGrant::Bundle {
            sha256: bundle_hash("export default 1"),
        };
        set_at(&file, "/tmp/proj", "figma", Some(grant.clone())).unwrap();

        assert_eq!(grant_at(&file, "/tmp/proj", "figma"), Some(grant));
        let changed = TrustGrant::Bundle {
            sha256: bundle_hash("export default 2"),
        };
        assert_ne!(grant_at(&file, "/tmp/proj", "figma"), Some(changed));
        assert_eq!(grant_at(&file, "/tmp/other", "figma"), None);
        assert_eq!(grant_at(&file, "/tmp/proj", "other"), None);
    }

    #[test]
    fn forgetting_removes_the_grant() {
        let file = temp_file("forget");
        let grant = TrustGrant::DevPath {
            path: "/tmp/dev-plugin".into(),
        };
        set_at(&file, "/tmp/proj", "dev", Some(grant)).unwrap();
        set_at(&file, "/tmp/proj", "dev", None).unwrap();
        assert_eq!(grant_at(&file, "/tmp/proj", "dev"), None);
    }

    #[test]
    fn a_missing_or_corrupt_file_trusts_nothing() {
        let file = temp_file("corrupt");
        assert_eq!(grant_at(&file, "/tmp/proj", "x"), None);
        fs::write(&file, "{not json").unwrap();
        assert_eq!(grant_at(&file, "/tmp/proj", "x"), None);
    }
}
