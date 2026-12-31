import { useState } from 'react'

// Small, hand-drawn controls. Button labels also work with screen readers.
const paths = {
  queue: 'M3 5h18M3 11h11M3 17h7M16 13l6 4-6 4z',
  moon: 'M20.8 14.2A9 9 0 0 1 9.8 3.2a9 9 0 1 0 11 11Z',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  play: 'M6 3.5 21 12 6 20.5Z',
  pause: 'M6 4h4v16H6z M14 4h4v16h-4z',
  previous: 'M4 4h2v16H4z M20 4 7 12l13 8z',
  next: 'M18 4h2v16h-2z M4 4l13 8-13 8z',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  volume: 'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  heart: 'M12 20.3 3.9 12C-2.2 5.6 7.6-.2 12 6.6 16.4-.2 26.2 5.6 20.1 12Z',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
  close: 'M5 5l14 14M5 19 19 5',
  more: 'M4 12h.1M12 12h.1M20 12h.1',
  menu: 'M3 6h18M3 12h14M3 18h18',
  upload: 'M12 15V3M6 9l6-6 6 6M3 15v5h18v-5',
  album: 'M2.5 12a9.5 9.5 0 1 1 19 0 9.5 9.5 0 1 1-19 0 M10 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0 M5.6 12a6.4 6.4 0 0 1 6.4-6.4',
  studio: 'M3 9v6M7.5 5v14M12 2v20M16.5 7v10M21 10v4',
  shuffle: 'M3 6h2c6 0 7 12 13 12h3l-3-3M18 21l3-3M3 18h2q3 0 5-4M14 9q2-3 4-3h3l-3-3M18 9l3-3',
  repeat: 'M4 12V9q0-4 4-4h11l-3-3M16 8l3-3M20 12v3q0 4-4 4H5l3 3M8 16l-3 3',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  filter: 'M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6m9 4v6',
}

export function Icon({ name, size = 20 }) {
  const solid = ['play', 'pause', 'previous', 'next'].includes(name)
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
    fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeLinecap="round"
    strokeLinejoin="round" strokeWidth={name === 'more' ? 3.4 : solid ? 0.5 : 1.8}>
    <path d={paths[name]} />
  </svg>
}

export function Button({ icon, label, size, className = '', ...props }) {
  return <button type="button" className={'icon ' + className} title={label}
    aria-label={label} {...props}><Icon name={icon} size={size} /></button>
}

export function Cover({ track, className = '' }) {
  const [broken, setBroken] = useState('')
  const url = track?.coverImage
  const valid = url && url !== broken && /^(https?:|blob:|data:image\/)/i.test(url)
  if (valid) return <img className={'cover ' + className} referrerPolicy="no-referrer"
    src={url} alt="" onError={() => setBroken(url)} />
  return <span className={'cover fallback ' + className}><Icon name="album" size="55%" /></span>
}

export function Heart({ track, music }) {
  const liked = music.likes.some(item => item._id === track._id)
  const label = (liked ? 'Unlike ' : 'Like ') + track.title
  return <button className="heart icon" title={label} aria-label={label}
    disabled={music.savingLike} aria-pressed={liked} onClick={() => music.like(track)}>
    <Icon name="heart" />
    <span><Icon name="heart" /></span>
  </button>
}

export function clock(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '–:––'
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}

export function Contact() {
  return <a href="https://github.com/80Sourav" target="_blank" rel="noreferrer">GitHub · @80Sourav</a>
}
