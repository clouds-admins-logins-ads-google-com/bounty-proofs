import { useEffect, useRef } from 'react'

import { ASCII_ART } from './asciiFigure'

/*
  Lengan kucing + tangan + papan "UR GAY" dipisah dari kepala & badan, lalu
  diputar bersama di bahu sehingga papannya condong ke arah cursor.

  isMoving(baris, kolom) menentukan karakter mana yang ikut bergerak (0-based).
  Kalau gambar diganti, sesuaikan fungsi ini dan PIVOT, atau set ANIMATE = false.
*/
const ANIMATE = true
const isMoving = (row: number, col: number) => (row <= 22 && col >= 14) || (row <= 18 && col >= 13)
/** Titik putar = bahu, tempat lengan menyambung ke kepala (satuan karakter/baris). */
const PIVOT = { col: 14, row: 21.5 }
/** Arah papan saat diam, dilihat dari bahu (derajat dari arah atas, + = ke kanan). */
const REST = 40
/** Seberapa kuat papan mengikuti cursor, dan batas putarannya (derajat). */
const FOLLOW = 0.2
const MAX_LEFT = -15
const MAX_RIGHT = 9

const BLANK = '⠀'
const lines = ASCII_ART.split('\n').map((line) => [...line])
const columns = Math.max(...lines.map((chars) => chars.length))

const staticArt = lines
  .map((chars, row) => chars.map((ch, col) => (ANIMATE && isMoving(row, col) ? BLANK : ch)).join(''))
  .join('\n')

const movingArt = lines
  .map((chars, row) => chars.map((ch, col) => (isMoving(row, col) ? ch : BLANK)).join(''))
  .join('\n')

export function AsciiArt() {
  const artRef = useRef<HTMLPreElement>(null)
  const armRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const art = artRef.current
    const arm = armRef.current
    if (!art || !arm) return

    // Lebar satu karakter braille bisa beda dari 1ch font mono, jadi diukur.
    const measure = () => art.style.setProperty('--cw', `${art.offsetWidth / columns}px`)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(art)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => observer.disconnect()
    }

    let target = 0
    let current = 0
    let frame = 0
    let lastMove = performance.now()

    const onMove = (event: PointerEvent) => {
      const box = art.getBoundingClientRect()
      const px = box.left + (PIVOT.col / columns) * box.width
      const py = box.top + (PIVOT.row / lines.length) * box.height
      // 0° = cursor tepat di atas bahu, negatif = ke kiri, positif = ke kanan.
      const angle = (Math.atan2(event.clientX - px, py - event.clientY) * 180) / Math.PI
      target = Math.max(MAX_LEFT, Math.min(MAX_RIGHT, (angle - REST) * FOLLOW))
      lastMove = performance.now()
      if (!frame) frame = requestAnimationFrame(tick)
    }

    const tick = (now: number) => {
      // Cursor diam lebih dari 2,5 detik: papan bergoyang pelan sendiri.
      const idle = now - lastMove > 2500
      const goal = idle ? target + Math.sin(now / 520) * 2.5 : target
      current += (goal - current) * 0.1
      arm.style.transform = `rotate(${current.toFixed(2)}deg)`
      frame = idle || Math.abs(goal - current) > 0.03 ? requestAnimationFrame(tick) : 0
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    frame = requestAnimationFrame(tick)
    return () => {
      observer.disconnect()
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <pre
      ref={artRef}
      className="ascii-art relative mx-auto w-fit"
      role="img"
      aria-label="Kucing ASCII memegang papan bertuliskan UR GAY; papannya condong mengikuti cursor."
    >
      {staticArt}
      {ANIMATE && (
        <span
          ref={armRef}
          aria-hidden
          className="ascii-paw"
          style={{ transformOrigin: `calc(${PIVOT.col} * var(--cw, 1ch)) calc(${PIVOT.row} * 1lh)` }}
        >
          {movingArt}
        </span>
      )}
    </pre>
  )
}
