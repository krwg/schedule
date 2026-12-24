export function githubAvatarUrl(login: string, size = 128) {

  return `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?size=${size}`
}

export function githubProfileUrl(login: string) {
  return `https://github.com/${encodeURIComponent(login)}`
}
