use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};

const APP_VERSION: &str = "1.3.1";
const RELEASES_URL: &str = "https://api.github.com/repos/krwg/schedule/releases/latest";
const RELEASES_PAGE: &str = "https://github.com/krwg/schedule/releases";

#[derive(Serialize, Deserialize, Clone)]
struct ScheduleMeta {
    id: String,
    name: String,
    folder: String,
}

#[derive(Serialize, Deserialize, Clone)]
struct LauncherSettings {
    theme: String,
    language: String,
    auto_update: bool,
}

impl Default for LauncherSettings {
    fn default() -> Self {
        Self {
            theme: "auto".into(),
            language: "ru".into(),
            auto_update: true,
        }
    }
}

#[derive(Serialize)]
struct UpdateInfo {
    current: String,
    latest: String,
    newer: bool,
    notes: String,
    url: String,
}

fn exe_dir() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| PathBuf::from("."))
}

fn data_root() -> PathBuf {
    let portable = exe_dir().join("data");
    if portable.exists() || fs::create_dir_all(&portable).is_ok() {
        return portable;
    }
    dirs_fallback()
}

fn dirs_fallback() -> PathBuf {
    #[cfg(windows)]
    {
        if let Ok(appdata) = std::env::var("APPDATA") {
            return PathBuf::from(appdata).join("personal-schedule");
        }
    }
    #[cfg(target_os = "macos")]
    {
        if let Ok(home) = std::env::var("HOME") {
            return PathBuf::from(home).join("Library/Application Support/personal-schedule");
        }
    }
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home).join(".local/share/personal-schedule");
    }
    PathBuf::from("personal-schedule-data")
}

fn schedules_dir() -> PathBuf {
    data_root().join("schedules")
}

fn settings_path() -> PathBuf {
    data_root().join("launcher.json")
}

fn schedule_dir(id: &str) -> PathBuf {
    schedules_dir().join(id)
}

fn sanitize_id(id: &str) -> Result<String, String> {
    let clean: String = id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if clean.is_empty() {
        Err("invalid schedule id".into())
    } else {
        Ok(clean)
    }
}

#[tauri::command]
fn data_dir() -> String {
    data_root().display().to_string()
}

#[tauri::command]
fn ensure_data_dir() -> Result<String, String> {
    fs::create_dir_all(schedules_dir()).map_err(|e| e.to_string())?;
    if !settings_path().exists() {
        let json = serde_json::to_string_pretty(&LauncherSettings::default()).map_err(|e| e.to_string())?;
        fs::write(settings_path(), json).map_err(|e| e.to_string())?;
    }
    Ok(data_root().display().to_string())
}

#[tauri::command]
fn pick_folder() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("Папка для файлов расписания")
        .pick_folder()
        .map(|p| p.display().to_string())
}

#[tauri::command]
fn pick_image() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("Фото профиля")
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "gif"])
        .pick_file()
        .map(|p| p.display().to_string())
}

#[tauri::command]
fn list_schedules() -> Result<Vec<ScheduleMeta>, String> {
    fs::create_dir_all(schedules_dir()).map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for entry in fs::read_dir(schedules_dir()).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let meta_path = entry.path().join("meta.json");
        if !meta_path.exists() {
            continue;
        }
        let raw = fs::read_to_string(meta_path).map_err(|e| e.to_string())?;
        if let Ok(meta) = serde_json::from_str::<ScheduleMeta>(&raw) {
            out.push(meta);
        }
    }
    out.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(out)
}

#[tauri::command]
fn read_schedule(id: String) -> Result<String, String> {
    let id = sanitize_id(&id)?;
    fs::read_to_string(schedule_dir(&id).join("calendar.config.json")).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_schedule(id: String, name: String, folder: String, config: String) -> Result<(), String> {
    let id = sanitize_id(&id)?;
    serde_json::from_str::<serde_json::Value>(&config).map_err(|e| e.to_string())?;
    let dir = schedule_dir(&id);
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let meta = ScheduleMeta { id: id.clone(), name, folder };
    fs::write(dir.join("meta.json"), serde_json::to_string_pretty(&meta).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    fs::write(dir.join("calendar.config.json"), config).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_schedule(id: String) -> Result<(), String> {
    let id = sanitize_id(&id)?;
    let dir = schedule_dir(&id);
    if dir.exists() {
        fs::remove_dir_all(dir).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn write_publish(folder: String, config: String, readme: String) -> Result<(), String> {
    let root = PathBuf::from(&folder);
    assert_publish_folder(&root, None)?;
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    fs::write(root.join("calendar.config.json"), config).map_err(|e| e.to_string())?;
    fs::write(root.join("PUBLISH.md"), readme).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn copy_into(src: String, dest_folder: String, dest_name: String) -> Result<String, String> {
    let dest_dir = PathBuf::from(dest_folder);
    fs::create_dir_all(&dest_dir).map_err(|e| e.to_string())?;
    let dest = dest_dir.join(&dest_name);
    fs::copy(Path::new(&src), &dest).map_err(|e| e.to_string())?;
    Ok(dest.display().to_string())
}

#[tauri::command]
fn read_settings() -> Result<LauncherSettings, String> {
    if !settings_path().exists() {
        return Ok(LauncherSettings::default());
    }
    let raw = fs::read_to_string(settings_path()).map_err(|e| e.to_string())?;
    serde_json::from_str(&raw).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_settings(settings: LauncherSettings) -> Result<(), String> {
    fs::create_dir_all(data_root()).map_err(|e| e.to_string())?;
    fs::write(
        settings_path(),
        serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())
}

fn check_updates_blocking() -> Result<UpdateInfo, String> {
    let client = reqwest::blocking::Client::builder()
        .user_agent("schedule-launcher/1.3.1")
        .build()
        .map_err(|e| e.to_string())?;
    let response = client.get(RELEASES_URL).send().map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Ok(UpdateInfo {
            current: APP_VERSION.into(),
            latest: APP_VERSION.into(),
            newer: false,
            notes: "Релиз 1.3.1 ещё не опубликован на GitHub. Показаны локальные заметки.".into(),
            url: RELEASES_PAGE.into(),
        });
    }
    let body: serde_json::Value = response.json().map_err(|e| e.to_string())?;
    let latest = body
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or(APP_VERSION)
        .trim_start_matches('v')
        .trim_start_matches('[')
        .trim_end_matches(']')
        .to_string();
    let notes = body
        .get("body")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let url = body
        .get("html_url")
        .and_then(|v| v.as_str())
        .unwrap_or(RELEASES_PAGE)
        .to_string();
    Ok(UpdateInfo {
        current: APP_VERSION.into(),
        newer: version_newer(&latest, APP_VERSION),
        latest,
        notes,
        url,
    })
}

#[tauri::command]
async fn check_updates() -> Result<UpdateInfo, String> {
    tauri::async_runtime::spawn_blocking(check_updates_blocking)
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &url])
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&url)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&url)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
    #[allow(unreachable_code)]
    Err("unsupported platform".into())
}

#[tauri::command]
fn app_version() -> String {
    APP_VERSION.into()
}

fn version_newer(latest: &str, current: &str) -> bool {
    let parts = |value: &str| {
        value
            .split('.')
            .map(|part| part.parse::<u32>().unwrap_or(0))
            .collect::<Vec<_>>()
    };
    parts(latest) > parts(current)
}

fn update_asset_name() -> &'static str {
    #[cfg(all(windows, target_arch = "x86_64"))]
    {
        "schedule-windows-x64.exe"
    }
    #[cfg(all(windows, target_arch = "x86"))]
    {
        "schedule-windows-x86.exe"
    }
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    {
        "schedule-macos-arm64"
    }
    #[cfg(all(target_os = "macos", not(target_arch = "aarch64")))]
    {
        "schedule-macos"
    }
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    {
        "schedule-linux-x64"
    }
    #[cfg(all(target_os = "linux", not(target_arch = "x86_64")))]
    {
        "schedule-linux"
    }
}

fn install_update_blocking() -> Result<String, String> {
    let client = reqwest::blocking::Client::builder()
        .user_agent("schedule-launcher/1.3.1")
        .build()
        .map_err(|e| e.to_string())?;
    let response = client.get(RELEASES_URL).send().map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Ok("Релиз ещё не опубликован, обновлять нечего.".into());
    }
    let body: serde_json::Value = response.json().map_err(|e| e.to_string())?;
    let latest = body
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or(APP_VERSION)
        .trim_start_matches('v')
        .trim_start_matches('[')
        .trim_end_matches(']');
    if !version_newer(latest, APP_VERSION) {
        return Ok(format!("Установлена актуальная версия [{}].", APP_VERSION));
    }
    let wanted = update_asset_name();
    let asset = body
        .get("assets")
        .and_then(|v| v.as_array())
        .and_then(|assets| {
            assets.iter().find(|asset| {
                asset.get("name").and_then(|n| n.as_str()) == Some(wanted)
            })
        })
        .ok_or_else(|| format!("В релизе нет файла {wanted}"))?;
    let url = asset
        .get("browser_download_url")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Нет ссылки на файл обновления".to_string())?;
    let bytes = client
        .get(url)
        .send()
        .and_then(|r| r.error_for_status())
        .and_then(|r| r.bytes())
        .map_err(|e| e.to_string())?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let staged = exe.with_extension("new");
    fs::write(&staged, &bytes).map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        let script_path = exe.with_extension("update.cmd");
        let script = format!(
            "@echo off\r\nping 127.0.0.1 -n 3 > nul\r\nmove /Y \"{}\" \"{}\"\r\nstart \"\" \"{}\"\r\n",
            staged.display(),
            exe.display(),
            exe.display()
        );
        fs::write(&script_path, script).map_err(|e| e.to_string())?;
        Command::new("cmd")
            .args(["/C", &script_path.display().to_string()])
            .spawn()
            .map_err(|e| e.to_string())?;
        std::process::exit(0);
    }
    #[cfg(not(windows))]
    {
        fs::rename(&staged, &exe).map_err(|e| e.to_string())?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mut perms = fs::metadata(&exe).map_err(|e| e.to_string())?.permissions();
            perms.set_mode(0o755);
            fs::set_permissions(&exe, perms).map_err(|e| e.to_string())?;
        }
        return Ok(format!("Обновлено до [{}]. Перезапустите лаунчер.", latest));
    }
}

#[tauri::command]
async fn install_update() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(install_update_blocking)
        .await
        .map_err(|e| e.to_string())?
}

#[derive(Serialize)]
struct GithubReady {
    git: bool,
    token: bool,
}

#[derive(Serialize)]
struct PublishResult {
    repo_url: String,
    site_url: String,
    pages: bool,
    note: String,
}

fn token_path() -> PathBuf {
    data_root().join("github.token")
}

fn command_ok(program: &str, args: &[&str]) -> bool {
    Command::new(program)
        .args(args)
        .output()
        .map(|out| out.status.success())
        .unwrap_or(false)
}

fn credential_fill(username: Option<&str>) -> Option<String> {
    let mut child = Command::new("git")
        .args(["credential", "fill"])
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GCM_INTERACTIVE", "never")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    if let Some(mut stdin) = child.stdin.take() {
        let mut request = String::from("protocol=https\nhost=github.com\n");
        if let Some(user) = username.map(str::trim).filter(|value| !value.is_empty()) {
            request.push_str("username=");
            request.push_str(user);
            request.push('\n');
        }
        request.push('\n');
        let _ = stdin.write_all(request.as_bytes());
    }
    let started = Instant::now();
    loop {
        if child.try_wait().ok()?.is_some() {
            let mut stdout = String::new();
            if let Some(mut out) = child.stdout.take() {
                let _ = std::io::Read::read_to_string(&mut out, &mut stdout);
            }
            return stdout.lines().find_map(|line| {
                line.strip_prefix("password=")
                    .map(str::trim)
                    .filter(|value| !value.is_empty())
                    .map(str::to_string)
            });
        }
        if started.elapsed() > Duration::from_secs(8) {
            let _ = child.kill();
            return None;
        }
        std::thread::sleep(Duration::from_millis(50));
    }
}

fn gcm_accounts() -> Vec<String> {
    let Ok(out) = Command::new("git")
        .args(["credential-manager", "github", "list"])
        .output()
    else {
        return Vec::new();
    };
    if !out.status.success() {
        return Vec::new();
    }
    String::from_utf8_lossy(&out.stdout)
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty() && !line.contains(' '))
        .map(str::to_string)
        .collect()
}

fn token_mark(token: &str) -> u64 {
    let mut hash = 0xcbf29ce484222325u64;
    for byte in token.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}

#[cfg(windows)]
fn newest_github_credential_user() -> Option<String> {
    use std::os::windows::ffi::OsStringExt;
    #[repr(C)]
    struct FileTime {
        low: u32,
        high: u32,
    }
    #[repr(C)]
    struct CredentialW {
        flags: u32,
        cred_type: u32,
        target_name: *mut u16,
        comment: *mut u16,
        last_written: FileTime,
        blob_size: u32,
        blob: *mut u8,
        persist: u32,
        attribute_count: u32,
        attributes: *mut u8,
        target_alias: *mut u16,
        user_name: *mut u16,
    }
    #[link(name = "advapi32")]
    extern "system" {
        fn CredEnumerateW(
            filter: *const u16,
            flags: u32,
            count: *mut u32,
            credentials: *mut *mut *mut CredentialW,
        ) -> i32;
        fn CredFree(buffer: *mut core::ffi::c_void);
    }
    fn wide(ptr: *mut u16) -> String {
        if ptr.is_null() {
            return String::new();
        }
        let mut len = 0;
        unsafe {
            while *ptr.add(len) != 0 {
                len += 1;
            }
            std::ffi::OsString::from_wide(std::slice::from_raw_parts(ptr, len))
                .to_string_lossy()
                .into_owned()
        }
    }
    let filter: Vec<u16> = "git:*\0".encode_utf16().collect();
    let mut count = 0u32;
    let mut creds: *mut *mut CredentialW = std::ptr::null_mut();
    let ok = unsafe { CredEnumerateW(filter.as_ptr(), 0, &mut count, &mut creds) };
    if ok == 0 || creds.is_null() {
        return None;
    }
    let mut best: Option<(u64, String)> = None;
    for index in 0..count as usize {
        let cred = unsafe { *creds.add(index) };
        if cred.is_null() {
            continue;
        }
        let target = wide(unsafe { (*cred).target_name }).to_lowercase();
        if !target.contains("github.com") {
            continue;
        }
        let mut user = wide(unsafe { (*cred).user_name });
        if user.is_empty() {
            if let Some(rest) = target.strip_prefix("git:https://") {
                if let Some((name, _)) = rest.split_once('@') {
                    user = name.to_string();
                }
            }
        }
        if user.is_empty() {
            continue;
        }
        let written = unsafe {
            (u64::from((*cred).last_written.high) << 32) | u64::from((*cred).last_written.low)
        };
        if best.as_ref().map(|(stamp, _)| written > *stamp).unwrap_or(true) {
            best = Some((written, user));
        }
    }
    unsafe { CredFree(creds as *mut core::ffi::c_void) };
    best.map(|(_, user)| user)
}

#[cfg(not(windows))]
fn newest_github_credential_user() -> Option<String> {
    None
}

fn credential_token() -> Option<String> {
    if let Some(token) = credential_fill(None) {
        return Some(token);
    }
    let accounts = gcm_accounts();
    if accounts.len() == 1 {
        return credential_fill(Some(&accounts[0]));
    }
    None
}

#[derive(Clone)]
struct LoginSnapshot {
    marks: Vec<(String, u64)>,
    newest_user: Option<String>,
}

fn login_snapshot() -> LoginSnapshot {
    let marks = gcm_accounts()
        .into_iter()
        .filter_map(|account| {
            credential_fill(Some(&account)).map(|token| (account, token_mark(&token)))
        })
        .collect();
    LoginSnapshot {
        marks,
        newest_user: newest_github_credential_user(),
    }
}

fn token_after_login(before: &LoginSnapshot) -> Option<String> {
    let accounts = gcm_accounts();
    let mut changed = Vec::new();
    for account in &accounts {
        let Some(token) = credential_fill(Some(account)) else {
            continue;
        };
        let mark = token_mark(&token);
        let previous = before
            .marks
            .iter()
            .find(|(name, _)| name == account)
            .map(|(_, value)| *value);
        if previous != Some(mark) {
            changed.push(token);
        }
    }
    if changed.len() == 1 {
        return changed.pop();
    }
    let newest = newest_github_credential_user();
    if let Some(user) = newest.as_deref() {
        if before.newest_user.as_deref() != Some(user) || changed.is_empty() {
            if let Some(token) = credential_fill(Some(user)) {
                return Some(token);
            }
        }
    }
    if changed.len() > 1 {
        if let Some(user) = newest {
            return credential_fill(Some(&user));
        }
    }
    if accounts.len() == 1 {
        return credential_fill(Some(&accounts[0]));
    }
    credential_fill(None)
}

fn signed_out_path() -> PathBuf {
    data_root().join("github.signed-out")
}

fn clear_signed_out() {
    if signed_out_path().exists() {
        let _ = fs::remove_file(signed_out_path());
    }
}

fn resolve_token(explicit: Option<String>) -> Result<String, String> {
    if let Some(token) = explicit {
        let clean = token.trim().to_string();
        if !clean.is_empty() {
            return Ok(clean);
        }
    }
    if signed_out_path().exists() {
        return Err("Нужен вход в GitHub. Нажмите «Войти через GitHub».".into());
    }
    if token_path().exists() {
        let stored = fs::read_to_string(token_path()).unwrap_or_default().trim().to_string();
        if !stored.is_empty() {
            return Ok(stored);
        }
    }
    if let Ok(out) = Command::new("gh").args(["auth", "token"]).output() {
        if out.status.success() {
            let token = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if !token.is_empty() {
                return Ok(token);
            }
        }
    }
    if let Some(token) = credential_token() {
        return Ok(token);
    }
    Err("Нужен вход в GitHub. Нажмите «Войти через GitHub».".into())
}

fn b64_encode(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    let mut i = 0;
    while i < input.len() {
        let b0 = input[i];
        let b1 = if i + 1 < input.len() { input[i + 1] } else { 0 };
        let b2 = if i + 2 < input.len() { input[i + 2] } else { 0 };
        out.push(TABLE[(b0 >> 2) as usize] as char);
        out.push(TABLE[(((b0 & 0x03) << 4) | (b1 >> 4)) as usize] as char);
        if i + 1 < input.len() {
            out.push(TABLE[(((b1 & 0x0f) << 2) | (b2 >> 6)) as usize] as char);
        } else {
            out.push('=');
        }
        if i + 2 < input.len() {
            out.push(TABLE[(b2 & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
        i += 3;
    }
    out
}

fn git_basic_header(token: &str) -> String {
    let encoded = b64_encode(format!("x-access-token:{token}").as_bytes());
    format!("http.extraHeader=AUTHORIZATION: basic {encoded}")
}

fn apply_git_auth(cmd: &mut Command, token: &str) {
    cmd.arg("-c").arg("credential.helper=");
    cmd.arg("-c").arg(git_basic_header(token));
}

fn redact(text: &str, token: &str) -> String {
    if token.is_empty() {
        return text.to_string();
    }
    let encoded = b64_encode(format!("x-access-token:{token}").as_bytes());
    text.replace(token, "***").replace(&encoded, "***")
}

fn write_denied(err: &str) -> bool {
    let lower = err.to_lowercase();
    lower.contains("403")
        || lower.contains("401")
        || lower.contains("permission")
        || lower.contains("denied")
        || lower.contains("not accessible")
        || lower.contains("could not read username")
        || lower.contains("authentication failed")
}

fn push_denied_message() -> String {
    "GitHub не разрешил запись в репозиторий. Выйдите и войдите снова или вставьте токен с правом записи файлов.".into()
}

fn git_tokens(primary: &str) -> Vec<String> {
    let mut tokens = Vec::new();
    let mut push = |token: String| {
        let clean = token.trim().to_string();
        if !clean.is_empty() && !tokens.iter().any(|item| item == &clean) {
            tokens.push(clean);
        }
    };
    push(primary.to_string());
    if let Ok(out) = Command::new("gh").args(["auth", "token"]).output() {
        if out.status.success() {
            push(String::from_utf8_lossy(&out.stdout).to_string());
        }
    }
    if let Some(token) = credential_token() {
        push(token);
    }
    tokens
}

fn run_git(folder: &Path, args: &[&str], token: Option<&str>) -> Result<String, String> {
    let mut cmd = Command::new("git");
    cmd.current_dir(folder);
    cmd.env("GIT_TERMINAL_PROMPT", "0");
    cmd.env("GCM_INTERACTIVE", "never");
    cmd.env("GIT_ASKPASS", "");
    if let Some(token) = token {
        apply_git_auth(&mut cmd, token);
    }
    cmd.args(args);
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());
    let mut child = cmd.spawn().map_err(|e| format!("git не найден: {e}"))?;
    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let out_thread = std::thread::spawn(move || {
        let mut text = String::new();
        if let Some(mut pipe) = stdout {
            let _ = std::io::Read::read_to_string(&mut pipe, &mut text);
        }
        text
    });
    let err_thread = std::thread::spawn(move || {
        let mut text = String::new();
        if let Some(mut pipe) = stderr {
            let _ = std::io::Read::read_to_string(&mut pipe, &mut text);
        }
        text
    });
    let started = Instant::now();
    loop {
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            let stdout = out_thread.join().unwrap_or_default();
            let stderr = err_thread.join().unwrap_or_default();
            if status.success() {
                return Ok(stdout);
            }
            return Err(redact(&format!("{stdout}{stderr}"), token.unwrap_or("")));
        }
        if started.elapsed() > Duration::from_secs(90) {
            let _ = child.kill();
            let _ = out_thread.join();
            let _ = err_thread.join();
            return Err("Git не ответил за 90 секунд и был остановлен.".into());
        }
        std::thread::sleep(Duration::from_millis(50));
    }
}

fn run_git_auth(folder: &Path, args: &[&str], token: &mut String) -> Result<String, String> {
    let mut last = String::new();
    for candidate in git_tokens(token) {
        match run_git(folder, args, Some(&candidate)) {
            Ok(out) => {
                if candidate != *token {
                    let _ = fs::write(token_path(), &candidate);
                    *token = candidate;
                }
                return Ok(out);
            }
            Err(err) => {
                last = err;
                if !write_denied(&last) {
                    return Err(last);
                }
            }
        }
    }
    if last.trim().is_empty() {
        Err(push_denied_message())
    } else {
        Err(format!("{}\n{}", push_denied_message(), last.trim()))
    }
}

fn home_dir() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
}

fn same_path(left: &Path, right: &Path) -> bool {
    let a = fs::canonicalize(left).unwrap_or_else(|_| left.to_path_buf());
    let b = fs::canonicalize(right).unwrap_or_else(|_| right.to_path_buf());
    a == b
}

fn assert_publish_folder(folder: &Path, target: Option<(&str, &str)>) -> Result<(), String> {
    if folder.as_os_str().is_empty() {
        return Err("Сначала выберите пустую папку для файлов сайта.".into());
    }
    if folder.parent().is_none() {
        return Err("Нельзя публиковать из корня диска. Выберите пустую папку.".into());
    }
    if let Some(home) = home_dir() {
        let blocked = [
            home.clone(),
            home.join("Documents"),
            home.join("Desktop"),
            home.join("Downloads"),
            home.join("Документы"),
            home.join("Рабочий стол"),
            home.join("Загрузки"),
        ];
        if blocked.iter().any(|path| same_path(folder, path)) {
            return Err("Эта папка общая. Выберите пустую папку только для файлов сайта.".into());
        }
    }
    if folder.exists() {
        let allowed = [
            ".git",
            ".nojekyll",
            "assets",
            "desktop.ini",
            "Thumbs.db",
            "index.html",
            "calendar.config.json",
            "README.md",
            "PUBLISH.md",
            "avatar.jpg",
            "favicon.svg",
            "favicon-light.svg",
            "favicon-dark.svg",
            "apple-touch-icon.jpg",
            "icon-192.png",
            "icon-512.png",
            "og.jpg",
            "og-card.jpg",
            "og-snippet.html",
            "manifest.webmanifest",
            "status.json",
            "status.schema.json",
            "shifts.ics",
            "shifts.ics.meta.json",
            "sw.js",
            "setup.html",
        ];
        for entry in fs::read_dir(folder).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            let name = entry.file_name().to_string_lossy().to_string();
            if !allowed.iter().any(|item| *item == name) {
                return Err(format!(
                    "В папке есть посторонний файл «{name}». Выберите пустую папку только для сайта."
                ));
            }
        }
    }
    if folder.join(".git").exists() {
        if let Ok(remote) = run_git(folder, &["remote", "get-url", "origin"], None) {
            let remote = remote.trim().trim_end_matches(".git").to_lowercase();
            if let Some((owner, repo)) = target {
                let expected = format!("github.com/{owner}/{repo}").to_lowercase();
                if !remote.contains(&expected) {
                    return Err("В этой папке уже другой git-репозиторий. Выберите пустую папку.".into());
                }
            } else if !remote.contains("github.com/") {
                return Err("В этой папке уже другой git-репозиторий. Выберите пустую папку.".into());
            }
        }
    }
    Ok(())
}

fn publish_log(app: &tauri::AppHandle, line: &str) {
    let _ = app.emit("publish-log", line);
}

fn copy_dir(from: &Path, to: &Path) -> Result<(), String> {
    fs::create_dir_all(to).map_err(|e| e.to_string())?;
    for entry in fs::read_dir(from).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let dest = to.join(entry.file_name());
        if entry.path().is_dir() {
            copy_dir(&entry.path(), &dest)?;
        } else {
            fs::copy(entry.path(), dest).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

fn embedded_site_dir() -> PathBuf {
    data_root().join("site-bundle")
}

fn extract_embedded_site() -> Result<PathBuf, String> {
    let dest = embedded_site_dir();
    let pack = include_bytes!("../site-pack.bin");
    if pack.len() < 9 || &pack[..5] != b"SCHD1" {
        return Err("Встроенная сборка сайта повреждена.".into());
    }
    let count = u32::from_le_bytes(pack[5..9].try_into().unwrap()) as usize;
    let mut offset = 9;
    if dest.exists() {
        fs::remove_dir_all(&dest).map_err(|e| e.to_string())?;
    }
    fs::create_dir_all(&dest).map_err(|e| e.to_string())?;
    for _ in 0..count {
        if offset + 2 > pack.len() {
            return Err("Встроенная сборка сайта обрезана.".into());
        }
        let name_len = u16::from_le_bytes(pack[offset..offset + 2].try_into().unwrap()) as usize;
        offset += 2;
        if offset + name_len + 4 > pack.len() {
            return Err("Встроенная сборка сайта обрезана.".into());
        }
        let name = std::str::from_utf8(&pack[offset..offset + name_len]).map_err(|e| e.to_string())?;
        offset += name_len;
        let size = u32::from_le_bytes(pack[offset..offset + 4].try_into().unwrap()) as usize;
        offset += 4;
        if offset + size > pack.len() {
            return Err("Встроенная сборка сайта обрезана.".into());
        }
        if name.is_empty() || name.contains("..") || name.starts_with('/') || name.contains('\\') {
            return Err("Встроенная сборка сайта содержит недопустимый путь.".into());
        }
        let path = dest.join(name);
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::write(&path, &pack[offset..offset + size]).map_err(|e| e.to_string())?;
        offset += size;
    }
    if dest.join("index.html").exists() {
        Ok(dest)
    } else {
        Err("Встроенная сборка сайта неполная.".into())
    }
}

fn site_bundle_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    if let Ok(dir) = extract_embedded_site() {
        return Ok(dir);
    }
    let mut candidates = Vec::new();
    candidates.push(embedded_site_dir());
    if let Ok(dir) = app.path().resource_dir() {
        candidates.push(dir.join("site-bundle"));
        candidates.push(dir);
    }
    candidates.push(exe_dir().join("site-bundle"));
    candidates.push(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("site-bundle"));
    candidates
        .into_iter()
        .find(|dir| dir.join("index.html").exists())
        .ok_or_else(|| "Сборка сайта для лаунчера не найдена. Соберите сайт командой npm run build:launcher-site.".into())
}

fn github_json(
    token: &str,
    method: &str,
    url: &str,
    body: Option<serde_json::Value>,
) -> Result<(u16, serde_json::Value), String> {
    let client = reqwest::blocking::Client::builder()
        .user_agent("schedule-launcher/1.3.1")
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;
    let mut request = match method {
        "POST" => client.post(url),
        "PUT" => client.put(url),
        _ => client.get(url),
    }
    .bearer_auth(token)
    .header("Accept", "application/vnd.github+json");
    if let Some(body) = body {
        request = request.json(&body);
    }
    let response = request.send().map_err(|e| e.to_string())?;
    let status = response.status().as_u16();
    let text = response.text().map_err(|e| e.to_string())?;
    let value = if text.trim().is_empty() {
        serde_json::Value::Null
    } else {
        serde_json::from_str(&text).unwrap_or(serde_json::Value::String(text))
    };
    Ok((status, value))
}

#[tauri::command]
async fn github_ready() -> GithubReady {
    tauri::async_runtime::spawn_blocking(|| GithubReady {
        git: command_ok("git", &["--version"]),
        token: resolve_token(None).is_ok(),
    })
    .await
    .unwrap_or(GithubReady {
        git: false,
        token: false,
    })
}

#[tauri::command]
fn save_github_token(token: String) -> Result<(), String> {
    fs::create_dir_all(data_root()).map_err(|e| e.to_string())?;
    let clean = token.trim();
    if clean.is_empty() {
        if token_path().exists() {
            fs::remove_file(token_path()).map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    fs::write(token_path(), clean).map_err(|e| e.to_string())?;
    clear_signed_out();
    Ok(())
}

fn prepare_site_blocking(
    app: &tauri::AppHandle,
    folder: String,
    files: HashMap<String, String>,
) -> Result<(), String> {
    let root = PathBuf::from(&folder);
    assert_publish_folder(&root, None)?;
    publish_log(app, "Готовлю файлы сайта.");
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    copy_dir(&site_bundle_dir(app)?, &root)?;
    for (name, body) in files {
        if name.contains("..") || name.contains('/') || name.contains('\\') {
            return Err(format!("недопустимое имя файла: {name}"));
        }
        fs::write(root.join(name), body).map_err(|e| e.to_string())?;
    }
    publish_log(app, "Файлы сайта записаны.");
    Ok(())
}

#[tauri::command]
async fn prepare_site(
    app: tauri::AppHandle,
    folder: String,
    files: HashMap<String, String>,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || prepare_site_blocking(&app, folder, files))
        .await
        .map_err(|e| e.to_string())?
}

fn clone_repo(folder: &Path, owner: &str, repo: &str, token: &str) -> Result<(), String> {
    if let Some(parent) = folder.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let mut cmd = Command::new("git");
    cmd.env("GIT_TERMINAL_PROMPT", "0");
    cmd.env("GCM_INTERACTIVE", "never");
    cmd.env("GIT_ASKPASS", "");
    apply_git_auth(&mut cmd, token);
    cmd.args([
        "clone",
        "--branch",
        "main",
        &format!("https://github.com/{owner}/{repo}.git"),
        &folder.display().to_string(),
    ]);
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());
    let mut child = cmd.spawn().map_err(|e| format!("git не найден: {e}"))?;
    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let out_thread = std::thread::spawn(move || {
        let mut text = String::new();
        if let Some(mut pipe) = stdout {
            let _ = std::io::Read::read_to_string(&mut pipe, &mut text);
        }
        text
    });
    let err_thread = std::thread::spawn(move || {
        let mut text = String::new();
        if let Some(mut pipe) = stderr {
            let _ = std::io::Read::read_to_string(&mut pipe, &mut text);
        }
        text
    });
    let started = Instant::now();
    loop {
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            let stdout = out_thread.join().unwrap_or_default();
            let stderr = err_thread.join().unwrap_or_default();
            if status.success() {
                return Ok(());
            }
            return Err(redact(&format!("{stdout}{stderr}"), token));
        }
        if started.elapsed() > Duration::from_secs(120) {
            let _ = child.kill();
            let _ = out_thread.join();
            let _ = err_thread.join();
            return Err("Git не ответил за 120 секунд и был остановлен.".into());
        }
        std::thread::sleep(Duration::from_millis(50));
    }
}

fn remote_matches(folder: &Path, owner: &str, repo: &str) -> bool {
    run_git(folder, &["remote", "get-url", "origin"], None)
        .map(|remote| {
            remote
                .trim()
                .trim_end_matches(".git")
                .to_lowercase()
                .contains(&format!("github.com/{owner}/{repo}").to_lowercase())
        })
        .unwrap_or(false)
}

fn folder_is_blank(folder: &Path) -> Result<bool, String> {
    if !folder.exists() {
        return Ok(true);
    }
    Ok(fs::read_dir(folder).map_err(|e| e.to_string())?.next().is_none())
}

fn assert_clone_folder(folder: &Path, owner: &str, repo: &str) -> Result<(), String> {
    if folder.as_os_str().is_empty() {
        return Err("Сначала выберите папку, куда скачать репозиторий.".into());
    }
    if folder.parent().is_none() {
        return Err("Нельзя скачивать репозиторий в корень диска. Выберите пустую папку.".into());
    }
    if let Some(home) = home_dir() {
        let blocked = [
            home.clone(),
            home.join("Documents"),
            home.join("Desktop"),
            home.join("Downloads"),
            home.join("Документы"),
            home.join("Рабочий стол"),
            home.join("Загрузки"),
        ];
        if blocked.iter().any(|path| same_path(folder, path)) {
            return Err("Эта папка общая. Выберите пустую папку для репозитория.".into());
        }
    }
    if folder.join(".git").exists() {
        if remote_matches(folder, owner, repo) {
            return Ok(());
        }
        return Err("В этой папке уже другой git-репозиторий. Выберите пустую папку.".into());
    }
    if folder_is_blank(folder)? {
        return Ok(());
    }
    Err("Для скачивания нужна пустая папка или уже скачанный репозиторий schedule.".into())
}

fn sync_user_repo(folder: &Path, token: &mut String) -> Result<(), String> {
    run_git_auth(folder, &["fetch", "origin", "main"], token)?;
    if run_git(folder, &["merge-base", "--is-ancestor", "origin/main", "HEAD"], None).is_ok() {
        return Ok(());
    }
    if run_git(folder, &["merge", "--ff-only", "origin/main"], None).is_ok() {
        return Ok(());
    }
    Err("Локальная папка отстаёт от GitHub, и быстрое обновление не прошло. Выберите пустую папку и скачайте репозиторий заново.".into())
}

fn ensure_user_repo(
    app: &tauri::AppHandle,
    folder: &Path,
    owner: &str,
    repo: &str,
    token: &mut String,
) -> Result<(), String> {
    assert_clone_folder(folder, owner, repo)?;
    if !folder.join(".git").exists() {
        publish_log(app, "Скачиваю репозиторий schedule в выбранную папку.");
        clone_repo(folder, owner, repo, token)?;
    }
    publish_log(app, "Сверяю main на GitHub.");
    sync_user_repo(folder, token)?;
    if !folder.join("calendar.config.json").exists() {
        return Err("В скачанном репозитории нет calendar.config.json.".into());
    }
    Ok(())
}

fn clone_schedule_blocking(app: &tauri::AppHandle, folder: String, owner: String, repo: String) -> Result<String, String> {
    if !command_ok("git", &["--version"]) {
        return Err("Для скачивания нужен Git.".into());
    }
    let mut token = resolve_token(None)?;
    let root = PathBuf::from(&folder);
    ensure_user_repo(app, &root, &owner, &repo, &mut token)?;
    fs::read_to_string(root.join("calendar.config.json")).map_err(|e| e.to_string())
}

#[tauri::command]
async fn clone_schedule(app: tauri::AppHandle, folder: String, owner: String, repo: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || clone_schedule_blocking(&app, folder, owner, repo))
        .await
        .map_err(|e| e.to_string())?
}

fn update_config_blocking(
    app: &tauri::AppHandle,
    folder: String,
    owner: String,
    repo: String,
    token: Option<String>,
    config: String,
) -> Result<PublishResult, String> {
    publish_log(app, "Обновляю только calendar.config.json.");
    if !command_ok("git", &["--version"]) {
        return Err("Для публикации нужен Git.".into());
    }
    let mut token = resolve_token(token)?;
    let root = PathBuf::from(&folder);
    let (user_status, user) = github_json(&token, "GET", "https://api.github.com/user", None)?;
    if user_status >= 300 {
        return Err("GitHub не принял токен.".into());
    }
    let login = user
        .get("login")
        .and_then(|v| v.as_str())
        .unwrap_or(owner.as_str())
        .to_string();
    let owner = if owner.trim().is_empty() { login.clone() } else { owner };
    let config_api = format!("https://api.github.com/repos/{owner}/{repo}/contents/calendar.config.json");
    let (config_status, _) = github_json(&token, "GET", &config_api, None)?;
    if config_status == 404 {
        return Err("На GitHub ещё нет опубликованного календаря. Сначала выполните публикацию.".into());
    }
    if config_status >= 300 {
        return Err("Не удалось прочитать конфиг на GitHub.".into());
    }
    ensure_user_repo(app, &root, &owner, &repo, &mut token)?;
    fs::write(root.join("calendar.config.json"), &config).map_err(|e| e.to_string())?;
    run_git(&root, &["add", "--", "calendar.config.json"], None)?;
    let status = run_git(&root, &["status", "--porcelain", "--", "calendar.config.json"], None)?;
    if status.trim().is_empty() {
        publish_log(app, "Конфиг на GitHub уже совпадает с текущим.");
    } else {
        run_git(
            &root,
            &[
                "-c",
                &format!("user.name={login}"),
                "-c",
                &format!("user.email={login}@users.noreply.github.com"),
                "commit",
                "-m",
                "Update schedule config",
            ],
            None,
        )?;
        publish_log(app, "Коммит только с конфигом создан.");
        if let Err(err) = run_git_auth(&root, &["push", "origin", "main"], &mut token) {
            if write_denied(&err) || !err.to_lowercase().contains("rejected") {
                return Err(err);
            }
            publish_log(app, "На GitHub появились новые коммиты, повторяю обновление конфига.");
            sync_user_repo(&root, &mut token)?;
            fs::write(root.join("calendar.config.json"), &config).map_err(|e| e.to_string())?;
            run_git(&root, &["add", "--", "calendar.config.json"], None)?;
            let again = run_git(&root, &["status", "--porcelain", "--", "calendar.config.json"], None)?;
            if !again.trim().is_empty() {
                run_git(
                    &root,
                    &[
                        "-c",
                        &format!("user.name={login}"),
                        "-c",
                        &format!("user.email={login}@users.noreply.github.com"),
                        "commit",
                        "-m",
                        "Update schedule config",
                    ],
                    None,
                )?;
            }
            run_git_auth(&root, &["push", "origin", "main"], &mut token)?;
        }
        publish_log(app, "Конфиг отправлен на GitHub.");
    }
    Ok(PublishResult {
        repo_url: format!("https://github.com/{owner}/{repo}"),
        site_url: format!("https://{owner}.github.io/{repo}/"),
        pages: true,
        note: "Обновлён только конфиг. Остальные файлы сайта не менялись.".into(),
    })
}

fn publish_github_blocking(
    app: &tauri::AppHandle,
    folder: String,
    owner: String,
    repo: String,
    token: Option<String>,
    config_only: bool,
    config: String,
) -> Result<PublishResult, String> {
    if config_only {
        return update_config_blocking(app, folder, owner, repo, token, config);
    }
    publish_log(app, "Проверяю Git и доступ к GitHub.");
    if !command_ok("git", &["--version"]) {
        return Err("Для публикации нужен Git.".into());
    }
    let mut token = resolve_token(token)?;
    let root = PathBuf::from(&folder);
    assert_publish_folder(&root, Some((owner.as_str(), repo.as_str())))?;
    if !root.join("index.html").exists() || !root.join("calendar.config.json").exists() {
        return Err("Сначала подготовьте файлы сайта в выбранной папке.".into());
    }

    let (user_status, user) = github_json(&token, "GET", "https://api.github.com/user", None)?;
    if user_status >= 300 {
        return Err("GitHub не принял токен.".into());
    }
    let login = user
        .get("login")
        .and_then(|v| v.as_str())
        .unwrap_or(owner.as_str())
        .to_string();
    publish_log(app, &format!("GitHub принял вход как {login}."));
    let owner = if owner.trim().is_empty() { login.clone() } else { owner };
    let repo_api = format!("https://api.github.com/repos/{owner}/{repo}");
    let (repo_status, _) = github_json(&token, "GET", &repo_api, None)?;
    if repo_status == 404 {
        publish_log(app, &format!("Создаю репозиторий {owner}/{repo}."));
        let create_url = if owner == login {
            "https://api.github.com/user/repos".to_string()
        } else {
            format!("https://api.github.com/orgs/{owner}/repos")
        };
        let (create_status, created) = github_json(
            &token,
            "POST",
            &create_url,
            Some(serde_json::json!({
                "name": repo,
                "private": false,
                "auto_init": false,
                "description": "Schedule published with schedule"
            })),
        )?;
        if create_status >= 300 {
            return Err(format!("Не удалось создать репозиторий: {created}"));
        }
    } else if repo_status >= 300 {
        return Err("Не удалось открыть репозиторий на GitHub.".into());
    } else {
        publish_log(app, &format!("Репозиторий {owner}/{repo} уже есть, обновляю сайт."));
    }

    if !root.join(".git").exists() {
        publish_log(app, "Создаю git в папке сайта.");
        run_git(&root, &["init", "-b", "main"], None)?;
    }
    publish_log(app, "Собираю изменения конфига и сайта.");
    run_git(&root, &["add", "-A"], None)?;
    let status = run_git(&root, &["status", "--porcelain"], None)?;
    if !status.trim().is_empty() {
        run_git(
            &root,
            &[
                "-c",
                &format!("user.name={login}"),
                "-c",
                &format!("user.email={login}@users.noreply.github.com"),
                "commit",
                "-m",
                "Publish schedule",
            ],
            None,
        )?;
        publish_log(app, "Коммит с новым конфигом создан.");
    } else {
        publish_log(app, "Новых локальных изменений нет.");
    }
    if run_git(&root, &["remote", "get-url", "origin"], None).is_err() {
        run_git(
            &root,
            &[
                "remote",
                "add",
                "origin",
                &format!("https://github.com/{owner}/{repo}.git"),
            ],
            None,
        )?;
    } else {
        run_git(
            &root,
            &[
                "remote",
                "set-url",
                "origin",
                &format!("https://github.com/{owner}/{repo}.git"),
            ],
            None,
        )?;
    }
    run_git(&root, &["branch", "-M", "main"], None)?;
    publish_log(app, "Отправляю main на GitHub.");
    if let Err(err) = run_git_auth(&root, &["push", "-u", "origin", "main"], &mut token) {
        if write_denied(&err) {
            return Err(err);
        }
        publish_log(app, "Обычный пуш не прошёл, сверяю историю на GitHub.");
        let fetched = run_git_auth(&root, &["fetch", "origin", "main"], &mut token);
        if fetched.is_ok() {
            let merged = run_git_auth(
                &root,
                &["pull", "--rebase", "--allow-unrelated-histories", "origin", "main"],
                &mut token,
            );
            if merged.is_err() {
                publish_log(app, "Истории разошлись, объединяю с сохранением файлов сайта.");
                let _ = run_git(&root, &["rebase", "--abort"], None);
                run_git(
                    &root,
                    &[
                        "-c",
                        &format!("user.name={login}"),
                        "-c",
                        &format!("user.email={login}@users.noreply.github.com"),
                        "merge",
                        "--allow-unrelated-histories",
                        "-X",
                        "ours",
                        "origin/main",
                    ],
                    None,
                )?;
            }
            run_git_auth(&root, &["push", "-u", "origin", "main"], &mut token)?;
        } else {
            return Err(err);
        }
    }
    publish_log(app, "Пуш завершён.");

    let pages_api = format!("{repo_api}/pages");
    publish_log(app, "Проверяю GitHub Pages.");
    let (pages_status, pages_body) = github_json(&token, "GET", &pages_api, None)?;
    let mut pages = pages_status == 200;
    if pages_status == 404 {
        let (enable_status, enable_body) = github_json(
            &token,
            "POST",
            &pages_api,
            Some(serde_json::json!({
                "build_type": "legacy",
                "source": { "branch": "main", "path": "/" }
            })),
        )?;
        pages = enable_status < 300 || enable_status == 409;
        if !pages {
            return Ok(PublishResult {
                repo_url: format!("https://github.com/{owner}/{repo}"),
                site_url: format!("https://{owner}.github.io/{repo}/"),
                pages: false,
                note: format!("Репозиторий отправлен, но Pages не включились: {enable_body}"),
            });
        }
    } else if pages_status >= 300 {
        return Ok(PublishResult {
            repo_url: format!("https://github.com/{owner}/{repo}"),
            site_url: format!("https://{owner}.github.io/{repo}/"),
            pages: false,
            note: format!("Репозиторий отправлен, Pages пока недоступны: {pages_body}"),
        });
    }

    let site_url = if repo.eq_ignore_ascii_case(&format!("{owner}.github.io")) {
        format!("https://{owner}.github.io/")
    } else {
        format!("https://{owner}.github.io/{repo}/")
    };
    Ok(PublishResult {
        repo_url: format!("https://github.com/{owner}/{repo}"),
        site_url,
        pages,
        note: if pages {
            "Репозиторий и GitHub Pages готовы. Ссылка может открыться через минуту.".into()
        } else {
            "Репозиторий отправлен.".into()
        },
    })
}

#[tauri::command]
async fn publish_github(
    app: tauri::AppHandle,
    folder: String,
    owner: String,
    repo: String,
    token: Option<String>,
    config_only: bool,
    config: String,
) -> Result<PublishResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        publish_github_blocking(&app, folder, owner, repo, token, config_only, config)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(Serialize, Clone)]
struct GithubAccount {
    login: Option<String>,
    gh: bool,
}

#[derive(Serialize, Clone)]
struct GithubProfile {
    login: Option<String>,
    name: Option<String>,
    avatar_url: Option<String>,
    schedule_exists: bool,
    schedule_ready: bool,
    repo_url: Option<String>,
    site_url: Option<String>,
}

#[derive(Serialize, Clone)]
struct LoginStatus {
    state: String,
    code: Option<String>,
    login: Option<String>,
    error: Option<String>,
}

struct LoginJob {
    child: std::process::Child,
    log: std::sync::Arc<Mutex<String>>,
    used_gcm: bool,
    snapshot: LoginSnapshot,
}

static LOGIN_JOB: Mutex<Option<LoginJob>> = Mutex::new(None);

fn account_login(token: &str) -> Option<String> {
    let (status, body) = github_json(token, "GET", "https://api.github.com/user", None).ok()?;
    if status >= 300 {
        return None;
    }
    body.get("login").and_then(|v| v.as_str()).map(|s| s.to_string())
}

fn github_account_blocking() -> GithubAccount {
    let gh = command_ok("gh", &["--version"]) || command_ok("git", &["credential-manager", "--version"]);
    let login = resolve_token(None).ok().and_then(|token| account_login(&token));
    GithubAccount { login, gh }
}

fn empty_profile() -> GithubProfile {
    GithubProfile {
        login: None,
        name: None,
        avatar_url: None,
        schedule_exists: false,
        schedule_ready: false,
        repo_url: None,
        site_url: None,
    }
}

fn github_profile_blocking() -> GithubProfile {
    let Ok(token) = resolve_token(None) else {
        return empty_profile();
    };
    let Ok((status, user)) = github_json(&token, "GET", "https://api.github.com/user", None) else {
        return empty_profile();
    };
    if status >= 300 {
        return empty_profile();
    }
    let login = user.get("login").and_then(|v| v.as_str()).unwrap_or("").to_string();
    if login.is_empty() {
        return empty_profile();
    }
    let repo_url = format!("https://github.com/{login}/schedule");
    let site_url = format!("https://{login}.github.io/schedule/");
    let schedule_exists = github_json(
        &token,
        "GET",
        &format!("https://api.github.com/repos/{login}/schedule"),
        None,
    )
    .map(|(code, _)| code == 200)
    .unwrap_or(false);
    let schedule_ready = schedule_exists
        && github_json(
            &token,
            "GET",
            &format!("https://api.github.com/repos/{login}/schedule/contents/calendar.config.json"),
            None,
        )
        .map(|(code, _)| code == 200)
        .unwrap_or(false);
    GithubProfile {
        login: Some(login),
        name: user.get("name").and_then(|v| v.as_str()).map(|s| s.to_string()),
        avatar_url: user
            .get("avatar_url")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string()),
        schedule_exists,
        schedule_ready,
        repo_url: Some(repo_url),
        site_url: Some(site_url),
    }
}

#[tauri::command]
async fn github_profile() -> GithubProfile {
    tauri::async_runtime::spawn_blocking(github_profile_blocking)
        .await
        .unwrap_or_else(|_| empty_profile())
}

#[tauri::command]
fn github_logout() -> Result<(), String> {
    fs::create_dir_all(data_root()).map_err(|e| e.to_string())?;
    if token_path().exists() {
        fs::remove_file(token_path()).map_err(|e| e.to_string())?;
    }
    fs::write(signed_out_path(), "1").map_err(|e| e.to_string())
}

#[tauri::command]
async fn github_account() -> GithubAccount {
    tauri::async_runtime::spawn_blocking(github_account_blocking)
        .await
        .unwrap_or(GithubAccount {
            login: None,
            gh: false,
        })
}

fn extract_device_code(text: &str) -> Option<String> {
    text.split_whitespace().find_map(|part| {
        let clean = part.trim_matches(|c: char| !c.is_ascii_alphanumeric() && c != '-');
        let bytes = clean.as_bytes();
        if bytes.len() == 9 && bytes[4] == b'-' && clean.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
            Some(clean.to_string())
        } else {
            None
        }
    })
}

fn github_login_start_blocking() -> Result<LoginStatus, String> {
    let use_gcm = command_ok("git", &["credential-manager", "--version"]);
    let use_gh = command_ok("gh", &["--version"]);
    if !use_gcm && !use_gh {
        return Ok(LoginStatus {
            state: "manual".into(),
            code: None,
            login: None,
            error: None,
        });
    }
    let mut guard = LOGIN_JOB.lock().map_err(|e| e.to_string())?;
    if let Some(job) = guard.as_mut() {
        let _ = job.child.kill();
    }
    let snapshot = login_snapshot();
    let mut child = if use_gcm {
        let mut command = Command::new("git");
        command
            .args(["credential-manager", "github", "login", "--browser", "--force"])
            .env_remove("GIT_TERMINAL_PROMPT")
            .env_remove("GCM_INTERACTIVE")
            .env("GCM_INTERACTIVE", "auto")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        command.spawn()
    } else {
        Command::new("gh")
            .args([
                "auth",
                "login",
                "--hostname",
                "github.com",
                "--git-protocol",
                "https",
                "--web",
                "--skip-ssh-key",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
    }
    .map_err(|e| format!("Не удалось запустить вход GitHub: {e}"))?;
    let log = std::sync::Arc::new(Mutex::new(String::new()));
    for pipe in [child.stdout.take().map(|s| Box::new(s) as Box<dyn std::io::Read + Send>), child.stderr.take().map(|s| Box::new(s) as Box<dyn std::io::Read + Send>)] {
        if let Some(pipe) = pipe {
            let log = log.clone();
            std::thread::spawn(move || {
                let reader = BufReader::new(pipe);
                for line in reader.lines().map_while(Result::ok) {
                    if let Ok(mut text) = log.lock() {
                        text.push_str(&line);
                        text.push('\n');
                    }
                }
            });
        }
    }
    std::thread::sleep(Duration::from_millis(400));
    let code = log.lock().ok().and_then(|text| extract_device_code(&text));
    *guard = Some(LoginJob {
        child,
        log,
        used_gcm: use_gcm,
        snapshot,
    });
    Ok(LoginStatus {
        state: "waiting".into(),
        code,
        login: None,
        error: None,
    })
}

#[tauri::command]
async fn github_login_start() -> Result<LoginStatus, String> {
    tauri::async_runtime::spawn_blocking(github_login_start_blocking)
        .await
        .map_err(|e| e.to_string())?
}

fn github_login_status_blocking() -> Result<LoginStatus, String> {
    let mut guard = LOGIN_JOB.lock().map_err(|e| e.to_string())?;
    let Some(job) = guard.as_mut() else {
        let login = resolve_token(None).ok().and_then(|token| account_login(&token));
        return Ok(LoginStatus {
            state: if login.is_some() { "ready".into() } else { "idle".into() },
            code: None,
            login,
            error: None,
        });
    };
    let log = job.log.lock().map(|text| text.clone()).unwrap_or_default();
    let code = extract_device_code(&log);
    match job.child.try_wait().map_err(|e| e.to_string())? {
        None => Ok(LoginStatus {
            state: "waiting".into(),
            code,
            login: None,
            error: None,
        }),
        Some(status) => {
            let used_gcm = job.used_gcm;
            let snapshot = LoginSnapshot {
                marks: job.snapshot.marks.clone(),
                newest_user: job.snapshot.newest_user.clone(),
            };
            *guard = None;
            if !status.success() {
                return Ok(LoginStatus {
                    state: "error".into(),
                    code: None,
                    login: None,
                    error: Some(if log.trim().is_empty() {
                        "Вход в GitHub не завершился.".into()
                    } else {
                        log
                    }),
                });
            }
            let gh_token = Command::new("gh")
                .args(["auth", "token"])
                .output()
                .ok()
                .filter(|out| out.status.success())
                .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_string())
                .filter(|token| !token.is_empty());
            let token = if used_gcm {
                token_after_login(&snapshot).or(gh_token)
            } else {
                gh_token.or_else(credential_token)
            };
            if let Some(token) = token {
                fs::create_dir_all(data_root()).map_err(|e| e.to_string())?;
                fs::write(token_path(), &token).map_err(|e| e.to_string())?;
                clear_signed_out();
                return Ok(LoginStatus {
                    state: "ready".into(),
                    code: None,
                    login: account_login(&token),
                    error: None,
                });
            }
            Ok(LoginStatus {
                state: "error".into(),
                code: None,
                login: None,
                error: Some("GitHub вошёл, но доступ для публикации не получен.".into()),
            })
        }
    }
}

#[tauri::command]
async fn github_login_status() -> Result<LoginStatus, String> {
    tauri::async_runtime::spawn_blocking(github_login_status_blocking)
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn github_accounts() -> Vec<String> {
    tauri::async_runtime::spawn_blocking(gcm_accounts)
        .await
        .unwrap_or_default()
}

fn github_use_account_blocking(login: String) -> Result<LoginStatus, String> {
    let wanted = login.trim().to_string();
    if wanted.is_empty() || !gcm_accounts().iter().any(|account| account.eq_ignore_ascii_case(&wanted)) {
        return Err("Этот аккаунт GitHub не сохранён в Git.".into());
    }
    let Some(token) = credential_fill(Some(&wanted)) else {
        return Err("Не удалось прочитать вход этого аккаунта GitHub.".into());
    };
    let Some(actual) = account_login(&token) else {
        return Err("GitHub не принял сохранённый вход этого аккаунта.".into());
    };
    if !actual.eq_ignore_ascii_case(&wanted) {
        return Err(format!("Git вернул аккаунт {actual}, а не {wanted}."));
    }
    fs::create_dir_all(data_root()).map_err(|e| e.to_string())?;
    fs::write(token_path(), &token).map_err(|e| e.to_string())?;
    clear_signed_out();
    Ok(LoginStatus {
        state: "ready".into(),
        code: None,
        login: Some(actual),
        error: None,
    })
}

#[tauri::command]
async fn github_use_account(login: String) -> Result<LoginStatus, String> {
    tauri::async_runtime::spawn_blocking(move || github_use_account_blocking(login))
        .await
        .map_err(|e| e.to_string())?
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let _ = ensure_data_dir();
            let _ = app.get_webview_window("main");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            data_dir,
            ensure_data_dir,
            pick_folder,
            pick_image,
            list_schedules,
            read_schedule,
            write_schedule,
            delete_schedule,
            write_publish,
            copy_into,
            read_settings,
            write_settings,
            check_updates,
            install_update,
            open_url,
            app_version,
            github_ready,
            save_github_token,
            prepare_site,
            publish_github,
            clone_schedule,
            github_account,
            github_profile,
            github_logout,
            github_login_start,
            github_login_status,
            github_accounts,
            github_use_account
        ])
        .run(tauri::generate_context!())
        .expect("error while running personal schedule launcher");
}
