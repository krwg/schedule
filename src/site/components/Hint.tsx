import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'


export function Hint({ text, label }: { text: string; label: string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number; maxWidth: number } | null>(null)
  const rootRef = useRef<HTMLSpanElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false)
        setPinned(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setPinned(false)
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open || !btnRef.current) {
      setCoords(null)
      return
    }
    const place = () => {
      const r = btnRef.current!.getBoundingClientRect()
      const pad = 12
      const maxWidth = Math.min(280, window.innerWidth - pad * 2)
      let left = r.left
      if (left + maxWidth > window.innerWidth - pad) {
        left = Math.max(pad, window.innerWidth - pad - maxWidth)
      }
      const below = r.bottom + 8
      const top = below + 120 > window.innerHeight ? Math.max(pad, r.top - 8 - 100) : below
      setCoords({ top, left, maxWidth })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, text])

  return (
    <span
      className={`hint${open ? ' is-open' : ''}`}
      ref={rootRef}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false)
      }}
    >
      <button
        ref={btnRef}
        type="button"
        className="hint-btn pressable"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        title={text}
        onClick={() => {
          setPinned((v) => !v)
          setOpen(true)
        }}
      >
        ?
      </button>
      {open && coords
        ? createPortal(
            <span
              className="hint-bubble is-portal"
              id={id}
              role="tooltip"
              style={{
                top: coords.top,
                left: coords.left,
                maxWidth: coords.maxWidth,
                width: coords.maxWidth,
              }}
            >
              {text}
            </span>,
            document.body,
          )
        : null}
    </span>
  )
}
