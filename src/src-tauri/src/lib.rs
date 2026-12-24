mod agent_hook;
mod hit_test;
mod win_sense;

use hit_test::{HitRect, HitState};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};
use win_sense::GeometrySnapshot;

struct Flags {
    hidden: Arc<AtomicBool>,
    hit: Arc<HitState>,
}

fn apply_hidden(app: &AppHandle, hidden: bool) {
    let flags = app.state::<Flags>();
    flags.hidden.store(hidden, Ordering::Relaxed);
    flags.hit.enabled.store(!hidden, Ordering::Relaxed);
    if let Some(pet) = app.get_webview_window("pet") {
        if hidden {
            let _ = pet.hide();
        } else {
            let _ = pet.show();
        }
    }
    let _ = app.emit("boss-hidden", hidden);
}

fn toggle_hidden(app: &AppHandle) {
    let flags = app.state::<Flags>();
    let next = !flags.hidden.load(Ordering::Relaxed);
    apply_hidden(app, next);
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

#[tauri::command]
fn get_geometry() -> GeometrySnapshot {
    win_sense::snapshot(std::process::id())
}

/// Receive pet hit rectangles in CSS px (relative to the pet window) and store them in physical screen px.
#[tauri::command]
fn update_hit_rects(rects: Vec<HitRect>, flags: State<Flags>, window: tauri::WebviewWindow) -> Result<(), String> {
    let scale = window.scale_factor().unwrap_or(1.0);
    let origin = window.outer_position().map_err(|e| e.to_string())?;
    let out: Vec<HitRect> = rects
        .into_iter()
        .map(|r| HitRect {
            x: origin.x as f64 + r.x * scale,
            y: origin.y as f64 + r.y * scale,
            w: r.w * scale,
            h: r.h * scale,
        })
        .collect();
    *flags.hit.rects.lock().unwrap_or_else(|e| e.into_inner()) = out;
    Ok(())
}

#[tauri::command]
fn set_boss_hidden(hidden: bool, app: AppHandle) -> Result<(), String> {
    apply_hidden(&app, hidden);
    Ok(())
}

#[tauri::command]
fn get_hook_port() -> u16 {
    agent_hook::HOOK_PORT
}

#[tauri::command]
fn set_titlebar_theme(theme: String, window: tauri::WebviewWindow) {
    let dark = match theme.as_str() {
        "dark" => true,
        "light" => false,
        _ => matches!(window.theme(), Ok(tauri::Theme::Dark)),
    };
    let _ = window.set_theme(if dark { Some(tauri::Theme::Dark) } else { Some(tauri::Theme::Light) });
    #[cfg(windows)]
    if let Ok(h) = window.hwnd() {
        win_sense::paint_titlebar(h.0 as isize, dark);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let (sw, sh) = win_sense::primary_monitor_size();

            // ---- fullscreen transparent pet overlay ----
            let pet = WebviewWindowBuilder::new(app, "pet", WebviewUrl::App("index.html?win=pet".into()))
                .title("MemePet Pets")
                .decorations(false)
                .transparent(true)
                .always_on_top(true)
                .skip_taskbar(true)
                .shadow(false)
                .resizable(false)
                .focused(false)
                .visible(true)
                .build()?;
            let _ = pet.set_position(tauri::PhysicalPosition::new(0, 0));
            let _ = pet.set_size(tauri::PhysicalSize::new(sw.max(1) as u32, sh.max(1) as u32));
            let _ = pet.set_ignore_cursor_events(true);
            let hwnd = pet.hwnd().map(|h| h.0 as isize).unwrap_or(0);
            win_sense::make_overlay_window(hwnd);

            let hidden = Arc::new(AtomicBool::new(false));
            let hit = Arc::new(HitState::new());
            app.manage(Flags {
                hidden: hidden.clone(),
                hit: hit.clone(),
            });

            hit_test::start(handle.clone(), hwnd, hit.clone());

            // ---- geometry polling ----
            let h_geo = handle.clone();
            std::thread::spawn(move || {
                let pid = std::process::id();
                loop {
                    let snap = win_sense::snapshot(pid);
                    let _ = h_geo.emit("world-geometry", &snap);
                    std::thread::sleep(Duration::from_millis(450));
                }
            });

            // ---- boss key (Alt+Shift+M) ----
            let h_hot = handle.clone();
            std::thread::spawn(move || {
                win_sense::hotkey_loop(move || {
                    toggle_hidden(&h_hot);
                });
            });

            // ---- AI agent hook server ----
            let h_hook = handle.clone();
            let _ = agent_hook::start(move |ev| {
                let _ = h_hook.emit("agent-event", &ev);
            });

            // ---- tray ----
            let open_item = MenuItem::with_id(app, "open", "Open MemePet", true, None::<&str>)?;
            let toggle_item = MenuItem::with_id(app, "toggle", "Hide / Show Pets (Alt+Shift+M)", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit MemePet", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &toggle_item, &quit_item])?;
            let _tray = TrayIconBuilder::with_id("memepet-tray")
                .icon(app.default_window_icon().cloned().ok_or("missing app icon")?)
                .tooltip("MemePet")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main(app),
                    "toggle" => toggle_hidden(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;

            // ---- main window titlebar ----
            if let Some(main) = app.get_webview_window("main") {
                let dark = matches!(main.theme(), Ok(tauri::Theme::Dark));
                #[cfg(windows)]
                if let Ok(h) = main.hwnd() {
                    win_sense::paint_titlebar(h.0 as isize, dark);
                }
                let _ = dark;
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_geometry,
            update_hit_rects,
            set_boss_hidden,
            get_hook_port,
            set_titlebar_theme
        ])
        .run(tauri::generate_context!())
        .expect("error while running MemePet");
}
