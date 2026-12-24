import { invoke } from '@tauri-apps/api/core'
import { t, uiLang } from './i18n'

export type ScheduleMeta = { id: string; name: string; folder: string }
export type LauncherSettings = { theme: string; language: string; auto_update: boolean }
export type UpdateInfo = { current: string; latest: string; newer: boolean; notes: string; url: string }
export type GithubReady = { git: boolean; token: boolean }
export type PublishResult = { repo_url: string; site_url: string; pages: boolean; note: string }

const memory = {
  schedules: new Map<string, { meta: ScheduleMeta; config: string }>(),
  settings: { theme: 'auto', language: 'ru', auto_update: true } as LauncherSettings,
}

export function isTauri() {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) return invoke<T>(cmd, args)
  return mock<T>(cmd, args)
}

function mock<T>(cmd: string, args?: Record<string, unknown>): T {
  switch (cmd) {
    case 'ensure_data_dir':
    case 'data_dir':
      return 'browser-demo/data' as T
    case 'app_version':
      return '1.3.0' as T
    case 'list_schedules':
      return [...memory.schedules.values()].map((s) => s.meta) as T
    case 'read_schedule':
      return (memory.schedules.get(String(args?.id))?.config ?? '{}') as T
    case 'write_schedule': {
      const id = String(args?.id)
      memory.schedules.set(id, {
        meta: { id, name: String(args?.name), folder: String(args?.folder) },
        config: String(args?.config),
      })
      return undefined as T
    }
    case 'delete_schedule':
      memory.schedules.delete(String(args?.id))
      return undefined as T
    case 'write_publish':
    case 'open_url':
      return undefined as T
    case 'copy_into':
      return String(args?.destName ?? 'avatar.jpg') as T
    case 'read_settings':
      return memory.settings as T
    case 'write_settings':
      memory.settings = args?.settings as LauncherSettings
      return undefined as T
    case 'pick_folder':
      return 'browser-demo/publish' as T
    case 'pick_image':
      return 'browser-demo/avatar.jpg' as T
    case 'install_update':
      return t(uiLang(memory.settings.language), 'demoUpdate') as T
    case 'check_updates':
      return {
        current: '1.3.0',
        latest: '1.3.0',
        newer: false,
        notes: '## [1.3.0]\n\nPortable launcher for a personal schedule.\n\n- Setup wizard\n- Rosters 5/2, 2/2, 1/3 and floating dates\n- Release notes in Markdown',
        url: 'https://github.com/krwg/schedule/releases',
      } as T
    case 'github_ready':
      return { git: true, token: false } as T
    case 'save_github_token':
      return undefined as T
    case 'prepare_site':
      return undefined as T
    case 'publish_github': {
      const owner = String(args?.owner || 'you')
      const repo = String(args?.repo || 'schedule')
      return {
        repo_url: `https://github.com/${owner}/${repo}`,
        site_url: `https://${owner}.github.io/${repo}/`,
        pages: true,
        note: t(uiLang(memory.settings.language), 'demoPublish'),
      } as T
    }
    default:
      throw new Error(`unknown command ${cmd}`)
  }
}

export const api = {
  ensureDataDir: () => call<string>('ensure_data_dir'),
  dataDir: () => call<string>('data_dir'),
  appVersion: () => call<string>('app_version'),
  pickFolder: () => call<string | null>('pick_folder'),
  pickImage: () => call<string | null>('pick_image'),
  listSchedules: () => call<ScheduleMeta[]>('list_schedules'),
  readSchedule: (id: string) => call<string>('read_schedule', { id }),
  writeSchedule: (id: string, name: string, folder: string, config: string) =>
    call<void>('write_schedule', { id, name, folder, config }),
  deleteSchedule: (id: string) => call<void>('delete_schedule', { id }),
  writePublish: (folder: string, config: string, readme: string) =>
    call<void>('write_publish', { folder, config, readme }),
  copyInto: (src: string, destFolder: string, destName: string) =>
    call<string>('copy_into', { src, destFolder, destName }),
  readSettings: () => call<LauncherSettings>('read_settings'),
  writeSettings: (settings: LauncherSettings) => call<void>('write_settings', { settings }),
  checkUpdates: () => call<UpdateInfo>('check_updates'),
  installUpdate: () => call<string>('install_update'),
  openUrl: (url: string) => call<void>('open_url', { url }),
  githubReady: () => call<GithubReady>('github_ready'),
  saveGithubToken: (token: string) => call<void>('save_github_token', { token }),
  prepareSite: (folder: string, files: Record<string, string>) => call<void>('prepare_site', { folder, files }),
  publishGithub: (folder: string, owner: string, repo: string, token?: string) =>
    call<PublishResult>('publish_github', { folder, owner, repo, token: token ?? null }),
}
