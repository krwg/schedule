import { useEffect, useState } from 'react'
import { storageKey } from '../../config/storage'
import { githubProfileUrl } from '../../engine/github'

type Props = {
  login?: string
  name: string
  size?: number
  avatarUrl?: string
}

export function Avatar({ login, name, size = 40, avatarUrl }: Props) {
  const sized = (url: string) => `${url}${url.includes('?') ? '&' : '?'}s=${size * 2}`
  const [src, setSrc] = useState<string | null>(avatarUrl ? sized(avatarUrl) : null)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const github = login?.trim() || ''

  useEffect(() => {
    setLoaded(false)
    if (avatarUrl) {
      setSrc(sized(avatarUrl))
      setFailed(false)
    }

    if (!github) return

    let cancelled = false
    const cacheKey = storageKey(`avatar.${github}`)
    const cached = sessionStorage.getItem(cacheKey)
    if (cached) {
      setSrc(cached)
      return () => {
        cancelled = true
      }
    }

    fetch(`https://api.github.com/users/${encodeURIComponent(github)}`, {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data: { avatar_url?: string }) => {
        if (cancelled || !data.avatar_url) return
        const url = sized(data.avatar_url)
        sessionStorage.setItem(cacheKey, url)
        setSrc(url)
        setFailed(false)
      })
      .catch(() => {
        
      })

    return () => {
      cancelled = true
    }

  }, [github, size, avatarUrl])

  const showSkeleton = Boolean(src) && !failed && !loaded
  const inner = (
    <>
      {showSkeleton ? <span className="avatar-skeleton" aria-hidden /> : null}
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          width={size}
          height={size}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={{ opacity: loaded ? 1 : 0 }}
        />
      ) : (
        <span className="avatar-fallback" aria-hidden>
          {name.slice(0, 1)}
        </span>
      )}
    </>
  )

  if (!github) {
    return (
      <span className={`avatar${showSkeleton ? ' is-loading' : ''}`} style={{ width: size, height: size }}>
        {inner}
      </span>
    )
  }

  return (
    <a
      className={`avatar${showSkeleton ? ' is-loading' : ''}`}
      href={githubProfileUrl(github)}
      target="_blank"
      rel="noreferrer"
      title={`@${github}`}
      style={{ width: size, height: size }}
    >
      {inner}
    </a>
  )
}
