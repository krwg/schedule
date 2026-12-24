export type PagesTarget = {
  owner: string
  repo: string
  github: string
  repoUrl: string
  siteUrl: string
  basePath: string
}

function stripGit(value: string) {
  return value.replace(/\.git$/i, '').replace(/\/+$/, '')
}


export function pagesFromRepoUrl(input: string): PagesTarget | null {
  const raw = stripGit(input.trim())
  if (!raw) return null

  let owner = ''
  let repo = ''
  const ssh = raw.match(/^git@github\.com:([^/]+)\/([^/]+)$/i)
  const https = raw.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/]+)\/([^/]+)$/i)
  const short = raw.match(/^([^/\s]+)\/([^/\s]+)$/)
  if (ssh) {
    owner = ssh[1]!
    repo = ssh[2]!
  } else if (https) {
    owner = https[1]!
    repo = https[2]!
  } else if (short) {
    owner = short[1]!
    repo = short[2]!
  } else {
    return null
  }

  const userSite = repo.toLowerCase() === `${owner.toLowerCase()}.github.io`
  return {
    owner,
    repo,
    github: owner,
    repoUrl: `https://github.com/${owner}/${repo}`,
    siteUrl: userSite ? `https://${owner}.github.io/` : `https://${owner}.github.io/${repo}/`,
    basePath: userSite ? '/' : `/${repo}/`,
  }
}

export function applyPagesTarget<T extends {
  site: { basePath: string; siteUrl: string; repoUrl?: string; storagePrefix: string; uidHost: string }
  profile: { github?: string }
}>(cfg: T, target: PagesTarget, fillGithub: boolean) {
  cfg.site.repoUrl = target.repoUrl
  cfg.site.siteUrl = target.siteUrl
  cfg.site.basePath = target.basePath
  const slug = target.repo.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'calendar'
  cfg.site.storagePrefix = slug.slice(0, 40)
  cfg.site.uidHost = slug.slice(0, 62)
  if (fillGithub) cfg.profile.github = target.github
  return cfg
}
