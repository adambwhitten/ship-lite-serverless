//! The Figma tools agents see on Ship Lite's MCP server. Handled here in Rust
//! (no project needed) and run by the Ship Lite Bridge plugin in Figma.

use std::time::Duration;

use serde_json::{json, Value};

const TOOLS: [&str; 6] = [
    "figma_status",
    "figma_read",
    "figma_screenshot",
    "figma_svg",
    "figma_design_system",
    "figma_run",
];

pub fn handles(name: &str) -> bool {
    TOOLS.contains(&name)
}

const FILE_ARG: &str = "Which connected file, by name (part of the name is fine). Leave out to use the file the person is working in.";

pub fn tool_definitions() -> Vec<Value> {
    let file = json!({ "type": "string", "description": FILE_ARG });
    let node = json!({ "type": "string", "description": "A node id like \"12:34\" (from figma_read, or the node-id in a Figma link with - changed to :). Leave out to use the current selection, or the whole page if nothing is selected." });
    vec![
        json!({
            "name": "figma_status",
            "description": "List the Figma files connected to Ship Lite right now (open in the Figma desktop app with the Ship Lite Bridge plugin running), with page and signed-in user. Call this first when the person mentions Figma.",
            "inputSchema": { "type": "object", "properties": {} }
        }),
        json!({
            "name": "figma_read",
            "description": "Read the structure of a Figma node, the selection, or the current page: names, types, sizes, positions, auto layout, fills, strokes, corner radius, text and type styles, component and instance info, and bound variables. Use before editing, and to turn designs into code.",
            "inputSchema": { "type": "object", "properties": {
                "file": file.clone(),
                "nodeId": node.clone(),
                "depth": { "type": "integer", "description": "How many levels of children to include (default 3, max 8)." }
            } }
        }),
        json!({
            "name": "figma_screenshot",
            "description": "See a Figma node, the selection, or the current page as a PNG. Use it to check your own work after every meaningful edit, and to look at designs before building them.",
            "inputSchema": { "type": "object", "properties": {
                "file": file.clone(),
                "nodeId": node.clone(),
                "scale": { "type": "number", "description": "Export scale, 0.25 to 2 (default 1)." }
            } }
        }),
        json!({
            "name": "figma_svg",
            "description": "Export a Figma node (an icon, logo or illustration) as SVG markup, ready to save into the project.",
            "inputSchema": { "type": "object", "properties": {
                "file": file.clone(),
                "nodeId": node.clone()
            } }
        }),
        json!({
            "name": "figma_design_system",
            "description": "List the file's design system: local variables (with values per mode), paint, text and effect styles, local components and component sets, and variable collections from enabled team libraries. Use before designing, so new work reuses what exists.",
            "inputSchema": { "type": "object", "properties": { "file": file.clone() } }
        }),
        json!({
            "name": "figma_run",
            "description": "Run JavaScript against the Figma Plugin API in a connected file, to create or change anything on the canvas. The code is the body of an async function with `figma` in scope; `return` a JSON-serializable value. Rules: `await figma.loadFontAsync(font)` before setting text; use `await figma.getNodeByIdAsync(id)`; prefer auto layout frames, existing components (`createInstance()`), styles and variables over raw values; put new top-level work next to existing content, not on top of it; return the ids of what you created. Check the result with figma_screenshot. Edits can be undone in Figma with Cmd+Z.",
            "inputSchema": { "type": "object", "properties": {
                "file": file,
                "code": { "type": "string", "description": "Body of an async function. Example: const f = figma.createFrame(); f.name = 'Card'; f.layoutMode = 'VERTICAL'; return { id: f.id };" },
                "timeoutSecs": { "type": "integer", "description": "How long to wait, 5 to 300 (default 60)." }
            }, "required": ["code"] }
        }),
    ]
}

fn text(value: String) -> Value {
    json!({ "content": [{ "type": "text", "text": value }], "isError": false })
}

fn error(message: &str) -> Value {
    json!({ "content": [{ "type": "text", "text": message }], "isError": true })
}

pub async fn dispatch(name: &str, args: Value) -> Value {
    let file = args.get("file").and_then(Value::as_str).map(str::to_string);
    let node = args.get("nodeId").cloned().unwrap_or(Value::Null);
    let file = file.as_deref();
    let quick = Duration::from_secs(30);

    match name {
        "figma_status" => {
            let files = super::connected_files();
            if files.is_empty() {
                return text(super::NOT_CONNECTED.to_string());
            }
            text(serde_json::to_string_pretty(&files).unwrap_or_default())
        }
        "figma_read" => {
            let depth = args
                .get("depth")
                .and_then(Value::as_u64)
                .unwrap_or(3)
                .min(8);
            match super::call(
                file,
                "read",
                json!({ "nodeId": node, "depth": depth }),
                quick,
            )
            .await
            {
                Ok(value) => text(serde_json::to_string(&value).unwrap_or_default()),
                Err(e) => error(&e),
            }
        }
        "figma_screenshot" => {
            let scale = args
                .get("scale")
                .and_then(Value::as_f64)
                .unwrap_or(1.0)
                .clamp(0.25, 2.0);
            match super::call(
                file,
                "png",
                json!({ "nodeId": node, "scale": scale }),
                quick,
            )
            .await
            {
                Ok(value) => match value.get("base64").and_then(Value::as_str) {
                    Some(data) => json!({
                        "content": [
                            { "type": "image", "data": data, "mimeType": "image/png" },
                            { "type": "text", "text": value.get("label").and_then(Value::as_str).unwrap_or("Screenshot") }
                        ],
                        "isError": false
                    }),
                    None => error("Figma didn't return an image."),
                },
                Err(e) => error(&e),
            }
        }
        "figma_svg" => match super::call(file, "svg", json!({ "nodeId": node }), quick).await {
            Ok(Value::String(svg)) => text(svg),
            Ok(other) => text(other.to_string()),
            Err(e) => error(&e),
        },
        "figma_design_system" => {
            match super::call(file, "design_system", json!({}), Duration::from_secs(60)).await {
                Ok(value) => text(serde_json::to_string(&value).unwrap_or_default()),
                Err(e) => error(&e),
            }
        }
        "figma_run" => {
            let Some(code) = args.get("code").and_then(Value::as_str) else {
                return error("Pass the JavaScript to run as `code`.");
            };
            let secs = args
                .get("timeoutSecs")
                .and_then(Value::as_u64)
                .unwrap_or(60)
                .clamp(5, 300);
            match super::call(
                file,
                "run",
                json!({ "code": code }),
                Duration::from_secs(secs),
            )
            .await
            {
                Ok(value) => text(serde_json::to_string(&value).unwrap_or_else(|_| "null".into())),
                Err(e) => error(&e),
            }
        }
        _ => error("Unknown Figma tool."),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_tool_is_defined_once() {
        let defs = tool_definitions();
        assert_eq!(defs.len(), TOOLS.len());
        for name in TOOLS {
            assert!(handles(name));
            assert!(
                defs.iter().any(|d| d["name"] == name),
                "{name} has no definition"
            );
        }
    }

    #[tokio::test]
    async fn tools_say_how_to_connect_when_no_file_is_open() {
        let result = dispatch("figma_read", json!({ "file": "definitely-not-open" })).await;
        assert_eq!(result["isError"], true);
    }
}
