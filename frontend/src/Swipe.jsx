import { useState } from 'react'

// A short drag moves the artwork. A longer one switches tracks.
export default function Swipe({ children, onMove }) {
  const [start, setStart] = useState(null)
  const [distance, setDistance] = useState(0)

  function finish() {
    if (Math.abs(distance) > 45) onMove(distance < 0 ? 1 : -1)
    setStart(null)
    setDistance(0)
  }

  return <div className="swipe"
    style={{ transform: distance ? 'translateX(' + distance / 5 + 'px) rotate(' + distance / 140 + 'deg)' : '' }}
    onDragStart={e => e.preventDefault()}
    onPointerDown={e => { if (e.button === 0) setStart(e.clientX) }}
    onPointerMove={e => {
      if (start === null) return
      const delta = e.clientX - start
      if (Math.abs(delta) > 9) {
        e.currentTarget.setPointerCapture(e.pointerId)
        setDistance(Math.max(-165, Math.min(165, delta)))
      }
    }}
    onPointerCancel={() => { setStart(null); setDistance(0) }}
    onPointerUp={finish} onPointerLeave={finish}>
    {children}
  </div>
}
