use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::Manager;

const APP_VERSION: &str = "1.3.0";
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
    let root = PathBuf::from(folder);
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

#[tauri::command]
fn check_updates() -> Result<UpdateInfo, String> {
    let client = reqwest::blocking::Client::builder()
        .user_agent("schedule-launcher/1.3.0")
        .build()
        .map_err(|e| e.to_string())?;
    let response = client.get(RELEASES_URL).send().map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Ok(UpdateInfo {
            current: APP_VERSION.into(),
            latest: APP_VERSION.into(),
            newer: false,
            notes: "Релиз 1.3.0 ещё не опубликован на GitHub. Показаны локальные заметки.".into(),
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
        newer: latest != APP_VERSION,
        latest,
        notes,
        url,
    })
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

#[tauri::command]
fn install_update() -> Result<String, String> {
    let client = reqwest::blocking::Client::builder()
        .user_agent("schedule-launcher/1.3.0")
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
    if latest == APP_VERSION {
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
        let script = format!(
            "ping 127.0.0.1 -n 3 > nul & move /Y \"{}\" \"{}\" & start \"\" \"{}\"",
            staged.display(),
            exe.display(),
            exe.display()
        );
        Command::new("cmd")
            .args(["/C", &script])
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

fn resolve_token(explicit: Option<String>) -> Result<String, String> {
    if let Some(token) = explicit {
        let clean = token.trim().to_string();
        if !clean.is_empty() {
            return Ok(clean);
        }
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
    Err("Нужен доступ к GitHub. Выполните gh auth login или вставьте токен с правом repo.".into())
}

fn redact(text: &str, token: &str) -> String {
    if token.is_empty() {
        text.to_string()
    } else {
        text.replace(token, "***")
    }
}

fn run_git(folder: &Path, args: &[&str], token: Option<&str>) -> Result<String, String> {
    let mut cmd = Command::new("git");
    cmd.current_dir(folder);
    if let Some(token) = token {
        cmd.arg("-c").arg(format!("http.extraHeader=AUTHORIZATION: bearer {token}"));
    }
    cmd.args(args);
    let out = cmd.output().map_err(|e| format!("git не найден: {e}"))?;
    let stdout = String::from_utf8_lossy(&out.stdout).to_string();
    let stderr = String::from_utf8_lossy(&out.stderr).to_string();
    if out.status.success() {
        Ok(stdout)
    } else {
        Err(redact(&format!("{stdout}{stderr}"), token.unwrap_or("")))
    }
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
        .user_agent("schedule-launcher/1.3.0")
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
fn github_ready() -> GithubReady {
    GithubReady {
        git: command_ok("git", &["--version"]),
        token: resolve_token(None).is_ok(),
    }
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
    fs::write(token_path(), clean).map_err(|e| e.to_string())
}

#[tauri::command]
fn prepare_site(
    app: tauri::AppHandle,
    folder: String,
    files: HashMap<String, String>,
) -> Result<(), String> {
    let root = PathBuf::from(&folder);
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    copy_dir(&site_bundle_dir(&app)?, &root)?;
    for (name, body) in files {
        if name.contains("..") || name.contains('/') || name.contains('\\') {
            return Err(format!("недопустимое имя файла: {name}"));
        }
        fs::write(root.join(name), body).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn publish_github(
    folder: String,
    owner: String,
    repo: String,
    token: Option<String>,
) -> Result<PublishResult, String> {
    if !command_ok("git", &["--version"]) {
        return Err("Для публикации нужен Git.".into());
    }
    let token = resolve_token(token)?;
    let root = PathBuf::from(&folder);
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
    let owner = if owner.trim().is_empty() { login.clone() } else { owner };
    let repo_api = format!("https://api.github.com/repos/{owner}/{repo}");
    let (repo_status, _) = github_json(&token, "GET", &repo_api, None)?;
    if repo_status == 404 {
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
    }

    if !root.join(".git").exists() {
        run_git(&root, &["init", "-b", "main"], None)?;
    }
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
    }
    let _ = run_git(&root, &["remote", "remove", "origin"], None);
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
    run_git(&root, &["branch", "-M", "main"], None)?;
    run_git(&root, &["push", "-u", "origin", "main"], Some(&token))?;

    let pages_api = format!("{repo_api}/pages");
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
            publish_github
        ])
        .run(tauri::generate_context!())
        .expect("error while running personal schedule launcher");
}
