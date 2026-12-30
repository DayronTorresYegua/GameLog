import { useState, useRef, useEffect, useLayoutEffect, useId } from 'react'
import { ArrowLeft, ChevronDown, Check, Gamepad2, Star, X } from 'lucide-react'
import { states, number } from './library.js'
import { FilterIcon } from './FilterIcon.jsx'

export function Popup({ trigger, label, title, className = '', buttonClass = '', align = 'left', children }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const panel = useRef(null)
  const button = useRef(null)
  const id = useId()
  useLayoutEffect(() => {
    if (!open) return
    const box = panel.current.getBoundingClientRect()
    const anchor = button.current.getBoundingClientRect()
    const offset = Math.max(12 - box.left, Math.min(0, window.innerWidth - 12 - box.right))
    if (offset) panel.current.style.translate = offset + 'px 0'
    if (box.bottom > window.innerHeight - 10 && anchor.top > box.height + 16) {
      panel.current.classList.add('above')
    }
    function dismiss(event) {
      if (!root.current.contains(event.target)) setOpen(false)
    }
    function escape(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        button.current.focus()
      }
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])
  return <div ref={root} className={'popup ' + className}>
    <button type="button" className={buttonClass} ref={button} aria-label={label} title={title}
      aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
      {trigger}
    </button>
    {open && <div ref={panel} id={id} className={'menu ' + align} onClick={event => {
      if (event.target.closest('button')) {
        setOpen(false)
        button.current.focus()
      }
    }}>{children}</div>}
  </div>
}

export function Choice({ label, value, options, onChange, icon, align, className = '' }) {
  const shown = value ? options[value] : label
  return <Popup label={shown === label ? label : label + ' · ' + shown}
    trigger={<>{icon}<span>{shown}</span><ChevronDown size={15}/></>}
    className={'visual-choice ' + className} buttonClass="control" align={align}>
    {Object.entries(options).map(([key, text]) => <button key={key} type="button"
      className={value === key ? 'selected' : ''} onClick={() => onChange(key)}>
      <FilterIcon value={key} platform={className.startsWith('platform')}/>
      {text}{value === key && <Check size={16}/>}
    </button>)}
  </Popup>
}

export function Dialog({ title, children, back, close, className = '' }) {
  const panel = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = panel.current
    dialog.showModal()
    dialog.querySelector('[data-initial-focus]')?.focus({ preventScroll: true })
    return () => dialog.close()
  }, [])
  return <dialog ref={panel} aria-labelledby={titleId} className={className}
    onClick={e => { if (e.target === panel.current) close() }}
    onCancel={event => { event.preventDefault(); close() }}>
    <div className="dialog-content">
      <div className="dialog-heading">
        {back && <button className="icon-btn" type="button" onClick={back} aria-label="Volver"><ArrowLeft size={20}/></button>}
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-btn" onClick={close} aria-label="Cerrar"><X size={21}/></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function StateLabel({ status }) {
  return <><i className="dot" style={{ background: states[status].color }}/>{states[status].label}</>
}

export function Rating({ score }) {
  if (score === null) return null
  return <span className="rating"><Star size={14} fill="currentColor"/>{number(score)}</span>
}

export function Cover({ game, eager = false }) {
  const [failed, setFailed] = useState('')
  return game.cover && failed !== game.cover
    ? <img className="cover" src={game.cover.startsWith('/covers/') ? '.' + game.cover : game.cover} alt="" draggable="false"
        loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(game.cover)}/>
    : <span className="blank-cover"><Gamepad2/>{game.title || 'Sin portada'}</span>
}
