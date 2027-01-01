import { useLanguage } from './Language.jsx'
import { useLayoutEffect, useRef, useState } from 'react'
import { Gamepad2, RotateCcw, ZoomIn } from 'lucide-react'

const centered = { x: .5, y: .5, zoom: 1 }
const limit = n => Math.min(1, Math.max(0, n))

export function Avatar({ profile }) {
  const { language } = useLanguage()
  if (profile.avatar) return <ProfileImage src={profile.avatar} crop={profile.avatarCrop}/>
  const initial = profile.name?.normalize().match(/[\p{L}\p{N}]/u)?.[0]
  return <span className="default-avatar" aria-hidden="true">
    {initial ? initial.toLocaleUpperCase(language) : <Gamepad2/>}
  </span>
}

// Share the same proportional crop in the editor, header and miniature.
export function ProfileImage({ src, crop = centered, alt = '' }) {
  const position = crop.x * 100 + '% ' + crop.y * 100 + '%'
  return <img className="profile-image" src={src} alt={alt} draggable={false}
    style={{ objectPosition: position, transformOrigin: position, transform: 'scale(' + crop.zoom + ')' }}/>
}

export function CropEditor({ src, label, banner = false, crop = centered, onChange }) {
  const { t } = useLanguage()
  const frame = useRef(null)
  const drag = useRef(null)
  const [aspect, setAspect] = useState(banner ? 5 : 1)
  useLayoutEffect(() => {
    if (!banner) return
    const header = document.querySelector('.header-art')
    const measure = () => setAspect(header.clientWidth / header.clientHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    return () => observer.disconnect()
  }, [banner])

  function geometry() {
    const { clientWidth: w, clientHeight: h } = frame.current
    const { naturalWidth, naturalHeight } = frame.current.querySelector('img')
    if (!naturalWidth || !naturalHeight) return null
    const scale = Math.max(w / naturalWidth, h / naturalHeight) * crop.zoom
    return { w, h, dx: naturalWidth * scale - w, dy: naturalHeight * scale - h }
  }

  function start(event) {
    if (event.button !== 0 || !event.isPrimary) return
    const box = geometry()
    if (!box) return
    frame.current.setPointerCapture(event.pointerId)
    drag.current = { ...box, crop, id: event.pointerId, x: event.clientX, y: event.clientY }
  }
  function move(event) {
    const from = drag.current
    if (!from || event.pointerId !== from.id) return
    onChange({
      zoom: from.crop.zoom,
      x: from.dx > .01 ? limit(from.crop.x - (event.clientX - from.x) / from.dx) : .5,
      y: from.dy > .01 ? limit(from.crop.y - (event.clientY - from.y) / from.dy) : .5,
    })
  }
  function zoomTo(zoom) {
    const box = geometry()
    if (!box) return
    const ratio = zoom / crop.zoom
    // Keep the center of the visible crop stationary when magnifying.
    function center(value, overflow, length) {
      const room = (overflow + length) * ratio - length
      return room > .01 ? limit(((value * overflow + length / 2) * ratio - length / 2) / room) : .5
    }
    onChange({ zoom, x: center(crop.x, box.dx, box.w), y: center(crop.y, box.dy, box.h) })
  }
  function arrow(event) {
    const step = event.shiftKey ? .1 : .025
    const directions = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (!Object.hasOwn(directions, event.key)) return
    event.preventDefault()
    const [x,y] = directions[event.key]
    onChange({ ...crop, x: limit(crop.x + x), y: limit(crop.y + y) })
  }

  return <div className={'crop-editor ' + (banner ? 'crop-background' : 'crop-avatar')}>
    <div className="crop-frame" style={{ aspectRatio: aspect }} ref={frame} tabIndex={0}
      role="group" aria-label={t('Mover ') + label + t(' con las flechas o arrastrando')}
      onKeyDown={arrow} onPointerDown={start} onPointerMove={move}
      onLostPointerCapture={() => { drag.current = null }}>
      <ProfileImage src={src} crop={crop} alt={label}/>
    </div>
    <div className="crop-tools">
      <ZoomIn size={17}/>
      <input type="range" min="1" max="4" step="0.01" value={crop.zoom}
        aria-label={t('Zoom de ') + label} aria-valuetext={Math.round(crop.zoom * 100) + '%'}
        onChange={event => zoomTo(Number(event.target.value))}/>
      <span>{Math.round(crop.zoom * 100)}%</span>
      <button type="button" className="icon-btn" title={t('Restablecer encuadre')}
        aria-label={t('Restablecer ') + label} onClick={() => onChange(centered)}><RotateCcw size={16}/></button>
    </div>
  </div>
}
