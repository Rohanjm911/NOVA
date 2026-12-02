use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command};
use std::sync::Mutex;
use std::time::Duration;
use tauri::Manager;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

struct BackendProcess(Mutex<Option<Child>>);

fn is_backend_listening() -> bool {
    let addr: SocketAddr = "127.0.0.1:8765".parse().expect("valid loopback addr");
    TcpStream::connect_timeout(&addr, Duration::from_millis(250)).is_ok()
}

fn find_backend_dir_from(start: &Path) -> Option<PathBuf> {
    let mut current = Some(start);
    for _ in 0..6 {
        if let Some(dir) = current {
            let candidate = dir.join("backend");
            if candidate.join(".venv").join("Scripts").join("python.exe").is_file() {
                return Some(candidate);
            }
            current = dir.parent();
        } else {
            break;
        }
    }
    None
}

fn locate_backend_dir() -> Option<PathBuf> {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            if let Some(found) = find_backend_dir_from(parent) {
                return Some(found);
            }
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        if let Some(found) = find_backend_dir_from(&cwd) {
            return Some(found);
        }
    }
    None
}

fn spawn_backend() -> Option<Child> {
    if is_backend_listening() {
        return None;
    }

    let backend_dir = locate_backend_dir()?;
    let python_exe = backend_dir.join(".venv").join("Scripts").join("python.exe");

    let mut cmd = Command::new(python_exe);
    cmd.args([
        "-m",
        "uvicorn",
        "app.main:app",
        "--host",
        "127.0.0.1",
        "--port",
        "8765",
    ])
    .current_dir(&backend_dir);

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    cmd.spawn().ok()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(BackendProcess(Mutex::new(None)))
        .setup(|app| {
            let child = spawn_backend();
            if let Some(state) = app.try_state::<BackendProcess>() {
                if let Ok(mut guard) = state.0.lock() {
                    *guard = child;
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building NOVA desktop application");

    app.run(|app_handle, event| {
        if let tauri::RunEvent::Exit = event {
            if let Some(state) = app_handle.try_state::<BackendProcess>() {
                if let Ok(mut guard) = state.0.lock() {
                    if let Some(mut child) = guard.take() {
                        let _ = child.kill();
                        let _ = child.wait();
                    }
                }
            }
        }
    });
}
