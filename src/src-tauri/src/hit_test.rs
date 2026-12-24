//! Cursor polling + click-through toggling for the fullscreen transparent pet overlay.
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

use crate::win_sense::{cursor_pos, set_click_through};

#[derive(Clone, Copy, Serialize, Deserialize, Debug)]
pub struct HitRect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

pub struct HitState {
    pub rects: Mutex<Vec<HitRect>>,
    pub enabled: AtomicBool,
}

impl HitState {
    pub fn new() -> Self {
        Self {
            rects: Mutex::new(Vec::new()),
            enabled: AtomicBool::new(true),
        }
    }
}

/// Poll the global cursor at ~30Hz: toggle WS_EX_TRANSPARENT so clicks reach pets only when hovered,
/// and forward the cursor position (physical px) to the pet window.
pub fn start(app: AppHandle, hwnd: isize, state: Arc<HitState>) {
    thread::spawn(move || {
        let mut last_over = false;
        let mut last_cursor = (i32::MIN, i32::MIN);
        loop {
            let p = cursor_pos();
            let over = if state.enabled.load(Ordering::Relaxed) {
                let rects = state.rects.lock().unwrap_or_else(|e| e.into_inner());
                rects.iter().any(|r| {
                    (p.x as f64) >= r.x
                        && (p.x as f64) <= r.x + r.w
                        && (p.y as f64) >= r.y
                        && (p.y as f64) <= r.y + r.h
                })
            } else {
                false
            };
            if over != last_over {
                set_click_through(hwnd, !over);
                last_over = over;
            }
            if (p.x, p.y) != last_cursor {
                last_cursor = (p.x, p.y);
                let _ = app.emit("cursor-pos", (p.x, p.y));
            }
            thread::sleep(Duration::from_millis(30));
        }
    });
}
