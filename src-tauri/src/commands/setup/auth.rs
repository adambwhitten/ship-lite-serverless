//! # Authentication & Version Management
//!
//! Commands for GitHub/agent authentication flows, auth process cleanup,
//! version rewinding (download + install), and system architecture detection.

use super::{is_mock_installed, is_mock_mode, AUTH_PIDS};
use crate::agent::{get_active_agent, get_agent_by_id};
use crate::commands::accounts::{
    agent_auth_dir, claude_cli_auth_status, get_active_account_id, resolve_claude_identity,
    ClaudeConnState, DEFAULT_ACCOUNT_ID,
};
use crate::commands::claude::find_binary_by_name;
use crate::utils::create_command;

/// Check if an agent is authenticated.
/// If `agent_id` is provided, check that specific agent. Otherwise, use the active agent.
#[tauri::command]
#[tracing::instrument]
pub async fn check_claude_auth_status(agent_id: Option<String>) -> bool {
    let agent = match agent_id.as_deref() {
        Some(id) => get_agent_by_id(id),
        None => get_active_agent(),
    };

    if is_mock_mode() {
        return is_mock_installed(agent.setup_item_ids.1);
    }

    if find_binary_by_name(agent.binary_name).is_none() {
        return false;
    }

    // Keychain-based agents (Cursor): ask the CLI rather than checking files.
    if let Some(authed) = crate::commands::setup::agents::agent_command_auth_status(agent) {
        return authed;
    }

    let active_account_id = get_active_account_id().unwrap_or_else(|_| "default".to_string());

    if agent.id == "claude-code" {
        return claude_auth_truth(&active_account_id).await;
    }

    let agent_dir = agent_auth_dir(&active_account_id, agent);
    agent.auth_indicators.iter().any(|indicator| {
        let path = agent_dir.join(indicator);
        path.exists()
    })
}

/// THE single source of truth for "is Claude signed in" for an account.
///
/// Every surface that answers this question (the onboarding checklist item in
/// `get_full_setup_status`, the wizard pre-checks, the dashboard) must go
/// through here — two probes with different answers deadlock the UI: the
/// "Connect" button trusts one and skips the login terminal, the checklist
/// trusts the other and never turns green (issue #159, and its fresh-machine
/// mirror where a mid-OAuth CLI says logged-in before any indicator files
/// exist).
///
/// Order of truth: isolated workspaces are vault-driven; the Default
/// workspace asks the CLI's native keychain login; file indicators are only
/// the fallback for when the CLI can't answer (e.g. an older binary without
/// `auth status`). The verdict and which source produced it are logged so a
/// field report with a log file answers "which probe lied" immediately.
pub async fn claude_auth_truth(account_id: &str) -> bool {
    if account_id != DEFAULT_ACCOUNT_ID {
        // NeedsReconnect (expired token) counts as not authenticated so the
        // wizard prompts a reconnect instead of green-lighting a dead token.
        let identity = resolve_claude_identity(account_id).await;
        let authed = identity.state == ClaudeConnState::Connected;
        tracing::info!(account_id, authed, source = "vault", "claude auth verdict");
        return authed;
    }
    if let Some((logged_in, _email)) = claude_cli_auth_status().await {
        tracing::info!(authed = logged_in, source = "cli", "claude auth verdict");
        return logged_in;
    }
    let agent_dir = agent_auth_dir(account_id, crate::agent::get_agent_by_id("claude-code"));
    let authed = crate::agent::get_agent_by_id("claude-code")
        .auth_indicators
        .iter()
        .any(|indicator| agent_dir.join(indicator).exists());
    tracing::info!(authed, source = "file_fallback", "claude auth verdict");
    authed
}

/// Kill all tracked auth processes (synchronous helper).
///
/// This is useful for cleanup when closing the app to prevent orphaned processes.
/// Returns the number of processes that were killed.
pub fn cleanup_auth_processes_sync() -> u32 {
    let pids: Vec<(String, u32)> = {
        match AUTH_PIDS.lock() {
            Ok(pids) => pids.iter().map(|(k, &v)| (k.clone(), v)).collect(),
            Err(_) => return 0,
        }
    };

    let count = pids.len() as u32;

    for (_auth_type, pid) in pids {
        #[cfg(unix)]
        {
            // Send SIGTERM for graceful shutdown
            let _ = create_command("kill")
                .args(["-TERM", &pid.to_string()])
                .output();
        }

        #[cfg(windows)]
        {
            let _ = create_command("taskkill")
                .args(["/F", "/PID", &pid.to_string()])
                .output();
        }
    }

    // Clear the registry
    if let Ok(mut pids) = AUTH_PIDS.lock() {
        pids.clear();
    }

    count
}
