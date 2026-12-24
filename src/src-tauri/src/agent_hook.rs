//! Localhost AI-agent hook server: POST /event {state, message} on 127.0.0.1:47891.
use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::thread;
use std::time::Duration;

pub const HOOK_PORT: u16 = 47891;
const MAX_BODY: usize = 16 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct AgentEvent {
    pub state: String,
    #[serde(default)]
    pub message: Option<String>,
}

/// Parse + validate an /event JSON body. Unknown states and malformed JSON are rejected.
pub fn parse_event(body: &str) -> Result<AgentEvent, String> {
    let ev: AgentEvent = serde_json::from_str(body).map_err(|e| format!("invalid json: {e}"))?;
    match ev.state.as_str() {
        "thinking" | "done" | "error" | "idle" => Ok(ev),
        other => Err(format!("unknown state: {other}")),
    }
}

fn respond(stream: &mut TcpStream, status: &str, body: &str) {
    let resp = format!(
        "HTTP/1.1 {status}\r\nContent-Type: application/json; charset=utf-8\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: content-type\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.write_all(resp.as_bytes());
    let _ = stream.flush();
}

fn read_request(stream: &mut TcpStream) -> Option<(String, String, String)> {
    let _ = stream.set_read_timeout(Some(Duration::from_millis(1500)));
    let mut buf: Vec<u8> = Vec::new();
    let mut tmp = [0u8; 2048];
    let mut header_end: Option<usize> = None;
    let mut content_length: usize = 0;
    loop {
        if let Some(he) = header_end {
            if buf.len() >= he + 4 + content_length {
                break;
            }
        }
        if buf.len() > MAX_BODY + 4096 {
            return None;
        }
        match stream.read(&mut tmp) {
            Ok(0) => break,
            Ok(n) => buf.extend_from_slice(&tmp[..n]),
            Err(_) => break,
        }
        if header_end.is_none() {
            if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                header_end = Some(pos);
                let head = String::from_utf8_lossy(&buf[..pos]).to_string();
                for line in head.lines() {
                    let lower = line.to_ascii_lowercase();
                    if let Some(v) = lower.strip_prefix("content-length:") {
                        content_length = v.trim().parse::<usize>().unwrap_or(0).min(MAX_BODY);
                    }
                }
            }
        }
    }
    let he = header_end?;
    let head = String::from_utf8_lossy(&buf[..he]).to_string();
    let mut parts = head.lines().next()?.split_whitespace();
    let method = parts.next()?.to_string();
    let path = parts.next()?.split('?').next().unwrap_or("/").to_string();
    let body_start = he + 4;
    let body_end = (body_start + content_length).min(buf.len());
    let body = String::from_utf8_lossy(&buf[body_start..body_end]).to_string();
    Some((method, path, body))
}

fn handle<F: Fn(AgentEvent)>(stream: &mut TcpStream, on_event: &F) {
    let Some((method, path, body)) = read_request(stream) else {
        respond(stream, "400 Bad Request", r#"{"ok":false,"error":"bad request"}"#);
        return;
    };
    match (method.as_str(), path.as_str()) {
        ("OPTIONS", _) => {
            let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: content-type\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
            let _ = stream.write_all(resp.as_bytes());
            let _ = stream.flush();
        }
        ("GET", "/health") => {
            let body = format!(r#"{{"ok":true,"app":"MemePet","port":{HOOK_PORT}}}"#);
            respond(stream, "200 OK", &body);
        }
        ("POST", "/event") | ("POST", "/") => match parse_event(&body) {
            Ok(ev) => {
                on_event(ev);
                respond(stream, "200 OK", r#"{"ok":true}"#);
            }
            Err(e) => {
                let body = serde_json::json!({ "ok": false, "error": e }).to_string();
                respond(stream, "400 Bad Request", &body);
            }
        },
        _ => respond(stream, "404 Not Found", r#"{"ok":false,"error":"not found"}"#),
    }
}

/// Bind 127.0.0.1:47891 and serve forever on a background thread.
pub fn start<F: Fn(AgentEvent) + Send + Sync + 'static>(on_event: F) -> Result<u16, String> {
    let listener = TcpListener::bind(("127.0.0.1", HOOK_PORT)).map_err(|e| format!("bind {HOOK_PORT}: {e}"))?;
    let shared = std::sync::Arc::new(on_event);
    thread::spawn(move || {
        for conn in listener.incoming() {
            let Ok(mut stream) = conn else { continue };
            let cb = shared.clone();
            thread::spawn(move || handle(&mut stream, &*cb));
        }
    });
    Ok(HOOK_PORT)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_valid_thinking_event() {
        let ev = parse_event(r#"{"state":"thinking","message":"Reading files"}"#).unwrap();
        assert_eq!(ev.state, "thinking");
        assert_eq!(ev.message.as_deref(), Some("Reading files"));
    }

    #[test]
    fn message_is_optional() {
        let ev = parse_event(r#"{"state":"done"}"#).unwrap();
        assert_eq!(ev.state, "done");
        assert!(ev.message.is_none());
    }

    #[test]
    fn rejects_unknown_state() {
        assert!(parse_event(r#"{"state":"dancing"}"#).is_err());
    }

    #[test]
    fn rejects_malformed_json() {
        assert!(parse_event("{not json").is_err());
        assert!(parse_event("").is_err());
    }

    #[test]
    fn accepts_all_four_states() {
        for s in ["thinking", "done", "error", "idle"] {
            assert!(parse_event(&format!(r#"{{"state":"{s}"}}"#)).is_ok());
        }
    }
}
