//! Win32 screen sensing: visible window top edges, taskbar top, fullscreen detection.
#![allow(dead_code)]

use serde::Serialize;
use std::ffi::c_void;

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Rect {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

impl Rect {
    pub fn w(&self) -> i32 {
        self.right - self.left
    }
    pub fn h(&self) -> i32 {
        self.bottom - self.top
    }
}

#[repr(C)]
struct MonitorInfo {
    cb_size: u32,
    rc_monitor: Rect,
    rc_work: Rect,
    dw_flags: u32,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Point {
    pub x: i32,
    pub y: i32,
}

#[derive(Clone, Serialize)]
pub struct WindowTop {
    pub x: i32,
    pub y: i32,
    pub w: i32,
}

#[derive(Clone, Serialize)]
pub struct GeometrySnapshot {
    pub windows: Vec<WindowTop>,
    pub taskbar_top: i32,
    pub screen_w: i32,
    pub screen_h: i32,
    pub fullscreen: bool,
}

#[repr(C)]
struct Msg {
    hwnd: isize,
    message: u32,
    w_param: usize,
    l_param: isize,
    time: u32,
    pt: Point,
    private: u32,
}

#[link(name = "user32")]
extern "system" {
    fn EnumWindows(cb: Option<unsafe extern "system" fn(isize, isize) -> i32>, lparam: isize) -> i32;
    fn IsWindowVisible(hwnd: isize) -> i32;
    fn IsIconic(hwnd: isize) -> i32;
    fn GetWindowRect(hwnd: isize, rect: *mut Rect) -> i32;
    fn GetWindowLongPtrW(hwnd: isize, index: i32) -> isize;
    fn GetWindowThreadProcessId(hwnd: isize, pid: *mut u32) -> u32;
    fn GetWindow(hwnd: isize, cmd: u32) -> isize;
    fn GetForegroundWindow() -> isize;
    fn SystemParametersInfoW(action: u32, param: u32, pv: *mut c_void, winini: u32) -> i32;
    fn MonitorFromWindow(hwnd: isize, flags: u32) -> isize;
    fn GetMonitorInfoW(mon: isize, info: *mut MonitorInfo) -> i32;
    fn GetWindowTextW(hwnd: isize, buf: *mut u16, max: i32) -> i32;
    fn GetClassNameW(hwnd: isize, buf: *mut u16, max: i32) -> i32;
    fn GetCursorPos(pt: *mut Point) -> i32;
    fn SetWindowLongPtrW(hwnd: isize, index: i32, value: isize) -> isize;
    fn SetWindowPos(hwnd: isize, after: isize, x: i32, y: i32, cx: i32, cy: i32, flags: u32) -> i32;
    fn RegisterHotKey(hwnd: isize, id: i32, modifiers: u32, vk: u32) -> i32;
    fn GetMessageW(msg: *mut Msg, hwnd: isize, min: u32, max: u32) -> i32;
    fn SetForegroundWindow(hwnd: isize) -> i32;
    fn ShowWindow(hwnd: isize, cmd: i32) -> i32;
}

#[link(name = "dwmapi")]
extern "system" {
    fn DwmGetWindowAttribute(hwnd: isize, attr: u32, pv: *mut c_void, cb: u32) -> i32;
    fn DwmSetWindowAttribute(hwnd: isize, attr: u32, pv: *const c_void, cb: u32) -> i32;
}

#[link(name = "shell32")]
extern "system" {
    fn SHQueryUserNotificationState(state: *mut i32) -> i32;
}

pub const GWL_EXSTYLE: i32 = -20;
pub const GWL_STYLE: i32 = -16;
pub const WS_EX_TOOLWINDOW: isize = 0x0000_0080;
pub const WS_EX_TRANSPARENT: isize = 0x0000_0020;
pub const WS_EX_LAYERED: isize = 0x0008_0000;
pub const WS_EX_NOACTIVATE: isize = 0x0800_0000;
pub const WS_EX_APPWINDOW: isize = 0x0004_0000;

const DWMWA_EXTENDED_FRAME_BOUNDS: u32 = 9;
const DWMWA_CLOAKED: u32 = 14;
const SPI_GETWORKAREA: u32 = 0x0030;
const MONITOR_DEFAULTTONEAREST: u32 = 2;
const SWP_NOSIZE: u32 = 0x0001;
const SWP_NOMOVE: u32 = 0x0002;
const SWP_NOZORDER: u32 = 0x0004;
const SWP_NOACTIVATE: u32 = 0x0010;
const SWP_FRAMECHANGED: u32 = 0x0020;
const SWP_NOOWNERZORDER: u32 = 0x0200;
const GW_OWNER: u32 = 4;

fn wide_to_string(buf: &[u16]) -> String {
    let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..len])
}

fn class_name(hwnd: isize) -> String {
    let mut buf = [0u16; 128];
    let n = unsafe { GetClassNameW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if n <= 0 {
        return String::new();
    }
    wide_to_string(&buf[..n as usize])
}

fn title(hwnd: isize) -> String {
    let mut buf = [0u16; 160];
    let n = unsafe { GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if n <= 0 {
        return String::new();
    }
    wide_to_string(&buf[..n as usize])
}

fn window_rect(hwnd: isize) -> Option<Rect> {
    let mut r = Rect::default();
    let ok = unsafe { GetWindowRect(hwnd, &mut r) };
    if ok == 0 {
        None
    } else {
        Some(r)
    }
}

/// Extended frame bounds (excludes the invisible Win10+ resize border).
pub fn frame_bounds(hwnd: isize) -> Option<Rect> {
    let mut r = Rect::default();
    let hr = unsafe {
        DwmGetWindowAttribute(
            hwnd,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            &mut r as *mut Rect as *mut c_void,
            std::mem::size_of::<Rect>() as u32,
        )
    };
    if hr != 0 || r.right <= r.left || r.bottom <= r.top {
        window_rect(hwnd)
    } else {
        Some(r)
    }
}

fn is_cloaked(hwnd: isize) -> bool {
    let mut cloaked: u32 = 0;
    let hr = unsafe {
        DwmGetWindowAttribute(
            hwnd,
            DWMWA_CLOAKED,
            &mut cloaked as *mut u32 as *mut c_void,
            4,
        )
    };
    hr == 0 && cloaked != 0
}

pub fn primary_monitor_size() -> (i32, i32) {
    unsafe {
        let mon = MonitorFromWindow(0, MONITOR_DEFAULTTONEAREST);
        let mut info = MonitorInfo {
            cb_size: std::mem::size_of::<MonitorInfo>() as u32,
            rc_monitor: Rect::default(),
            rc_work: Rect::default(),
            dw_flags: 0,
        };
        if GetMonitorInfoW(mon, &mut info) != 0 {
            return (info.rc_monitor.w(), info.rc_monitor.h());
        }
    }
    (1920, 1080)
}

/// Top edge of the taskbar / bottom of the work area (physical px).
pub fn work_area_bottom() -> i32 {
    unsafe {
        let mut r = Rect::default();
        if SystemParametersInfoW(SPI_GETWORKAREA, 0, &mut r as *mut Rect as *mut c_void, 0) != 0 {
            return r.bottom;
        }
    }
    primary_monitor_size().1
}

pub fn cursor_pos() -> Point {
    let mut p = Point::default();
    unsafe {
        GetCursorPos(&mut p);
    }
    p
}

struct CollectCtx {
    out: Vec<WindowTop>,
    pid: u32,
    screen_w: i32,
    screen_h: i32,
}

unsafe extern "system" fn enum_proc(hwnd: isize, lparam: isize) -> i32 {
    let ctx = &mut *(lparam as *mut CollectCtx);
    if IsWindowVisible(hwnd) == 0 || IsIconic(hwnd) != 0 {
        return 1;
    }
    if is_cloaked(hwnd) {
        return 1;
    }
    let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    if ex & WS_EX_TOOLWINDOW != 0 {
        return 1;
    }
    if GetWindow(hwnd, GW_OWNER) != 0 {
        return 1;
    }
    let mut pid: u32 = 0;
    GetWindowThreadProcessId(hwnd, &mut pid);
    if pid == ctx.pid {
        return 1;
    }
    let cls = class_name(hwnd);
    if matches!(
        cls.as_str(),
        "Shell_TrayWnd" | "Shell_SecondaryTrayWnd" | "Progman" | "WorkerW" | "SysShadow" | "ForegroundStaging" | "MultitaskingViewFrame" | "XamlExplorerHostIslandWindow" | "Windows.UI.Core.CoreWindow" | "ApplicationManager_DesktopShellWindow" | "EdgeUiInputTopWndClass"
    ) {
        return 1;
    }
    if title(hwnd).trim().is_empty() {
        return 1;
    }
    let Some(r) = frame_bounds(hwnd) else {
        return 1;
    };
    if r.w() < 160 || r.h() < 90 {
        return 1;
    }
    // skip windows entirely off-screen or covering nothing usable
    if r.bottom <= 0 || r.right <= 0 || r.top >= ctx.screen_h || r.left >= ctx.screen_w {
        return 1;
    }
    // skip fullscreen windows: they have no usable top edge
    if r.top <= 0 && r.h() >= ctx.screen_h - 4 {
        return 1;
    }
    let x1 = r.left.max(0);
    let x2 = r.right.min(ctx.screen_w);
    if x2 - x1 < 120 {
        return 1;
    }
    ctx.out.push(WindowTop {
        x: x1,
        y: r.top,
        w: x2 - x1,
    });
    1
}

pub fn list_window_tops(own_pid: u32) -> Vec<WindowTop> {
    let (sw, sh) = primary_monitor_size();
    let mut ctx = CollectCtx {
        out: Vec::new(),
        pid: own_pid,
        screen_w: sw,
        screen_h: sh,
    };
    unsafe {
        EnumWindows(Some(enum_proc), &mut ctx as *mut CollectCtx as isize);
    }
    ctx.out.sort_by(|a, b| a.y.cmp(&b.y));
    ctx.out.dedup_by(|a, b| a.y == b.y && (a.x - b.x).abs() < 8 && (a.w - b.w).abs() < 8);
    ctx.out
}

/// True when a fullscreen app/game/presentation is in the foreground.
pub fn is_fullscreen_foreground(own_pid: u32) -> bool {
    unsafe {
        let mut state: i32 = 0;
        if SHQueryUserNotificationState(&mut state) == 0 && matches!(state, 2 | 3 | 4) {
            return true;
        }
        let fg = GetForegroundWindow();
        if fg == 0 {
            return false;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(fg, &mut pid);
        if pid == own_pid {
            return false;
        }
        let Some(r) = frame_bounds(fg) else {
            return false;
        };
        let mon = MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
        let mut info = MonitorInfo {
            cb_size: std::mem::size_of::<MonitorInfo>() as u32,
            rc_monitor: Rect::default(),
            rc_work: Rect::default(),
            dw_flags: 0,
        };
        if GetMonitorInfoW(mon, &mut info) == 0 {
            return false;
        }
        let m = info.rc_monitor;
        let covers = (r.left - m.left).abs() <= 2
            && (r.top - m.top).abs() <= 2
            && (r.right - m.right).abs() <= 2
            && (r.bottom - m.bottom).abs() <= 2;
        if !covers {
            return false;
        }
        let style = GetWindowLongPtrW(fg, GWL_STYLE);
        let ws_caption: isize = 0x00C0_0000;
        style & ws_caption != ws_caption
    }
}

pub fn snapshot(own_pid: u32) -> GeometrySnapshot {
    let (screen_w, screen_h) = primary_monitor_size();
    let fullscreen = is_fullscreen_foreground(own_pid);
    let windows = if fullscreen {
        Vec::new()
    } else {
        list_window_tops(own_pid)
    };
    GeometrySnapshot {
        windows,
        taskbar_top: work_area_bottom(),
        screen_w,
        screen_h,
        fullscreen,
    }
}

/// Force click-through / interactive style on the overlay window.
pub fn set_click_through(hwnd: isize, through: bool) {
    unsafe {
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let want = if through {
            ex | WS_EX_TRANSPARENT
        } else {
            ex & !WS_EX_TRANSPARENT
        };
        if want != ex {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, want);
            SetWindowPos(
                hwnd,
                0,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOOWNERZORDER | SWP_FRAMECHANGED,
            );
        }
    }
}

/// Make the overlay a non-activating tool window (never steals focus, never shows in alt-tab).
pub fn make_overlay_window(hwnd: isize) {
    unsafe {
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let want = (ex | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_LAYERED | WS_EX_TRANSPARENT)
            & !WS_EX_APPWINDOW;
        if want != ex {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, want);
            SetWindowPos(
                hwnd,
                0,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOOWNERZORDER | SWP_FRAMECHANGED,
            );
        }
    }
}

/// Paint the native Windows 11 titlebar (main window) to match the Tactile Toy palette.
pub fn paint_titlebar(hwnd: isize, dark: bool) {
    let (caption, text): (u32, u32) = if dark {
        (0x0022_1B1C, 0x00F5_F3EB) // #1C1B22 / #EBF3F5
    } else {
        (0x00F5_FDFF, 0x0024_1E1E) // #FFFDF5 / #1E1E24
    };
    let flag: i32 = if dark { 1 } else { 0 };
    unsafe {
        let _ = DwmSetWindowAttribute(hwnd, 20, &flag as *const i32 as *const c_void, 4);
        let _ = DwmSetWindowAttribute(hwnd, 35, &caption as *const u32 as *const c_void, 4);
        let _ = DwmSetWindowAttribute(hwnd, 34, &caption as *const u32 as *const c_void, 4);
        let _ = DwmSetWindowAttribute(hwnd, 36, &text as *const u32 as *const c_void, 4);
    }
}

/// Register Alt+Shift+M and run a message loop on the current thread; invokes callback on hotkey.
pub fn hotkey_loop<F: Fn() + Send + 'static>(on_hotkey: F) {
    const MOD_ALT: u32 = 0x0001;
    const MOD_SHIFT: u32 = 0x0004;
    const VK_M: u32 = 0x4D;
    const WM_HOTKEY: u32 = 0x0312;
    unsafe {
        let ok = RegisterHotKey(0, 1, MOD_ALT | MOD_SHIFT, VK_M);
        if ok == 0 {
            return;
        }
        let mut msg = Msg {
            hwnd: 0,
            message: 0,
            w_param: 0,
            l_param: 0,
            time: 0,
            pt: Point::default(),
            private: 0,
        };
        while GetMessageW(&mut msg, 0, 0, 0) > 0 {
            if msg.message == WM_HOTKEY && msg.w_param == 1 {
                on_hotkey();
            }
        }
    }
}

pub fn show_and_focus(hwnd: isize) {
    unsafe {
        ShowWindow(hwnd, 9); // SW_RESTORE
        SetForegroundWindow(hwnd);
    }
}
