import { Monitor, Gamepad2, Smartphone, Sword, Footprints, Swords, Crosshair,
  Puzzle, Trophy, Car, Ghost, Map, Music, Boxes, Joystick, ChessKnight, HeartPulse,
  Dices, BookOpen, RotateCcw, Target, Grid2x2, Clock3, Star, Calendar, ArrowDownAZ,
  Layers, Orbit, Sparkles, EyeOff, Hammer, Keyboard } from 'lucide-react'

const icons = {
  RPG: Sword, Acción: Swords, Aventura: Map, Disparos: Crosshair, Plataformas: Footprints,
  Carreras: Car, Deportes: Trophy, Puzles: Puzzle, Terror: Ghost, Estrategia: ChessKnight,
  Simulación: Boxes, Arcade: Joystick, Roguelike: RotateCcw, Metroidvania: Orbit,
  Música: Music, Sandbox: Hammer, Sigilo: EyeOff, 'Novela visual': BookOpen, Lucha: HeartPulse,
  Otro: Layers, Mesa: Dices, Supervivencia: Target, recent: Clock3, title: ArrowDownAZ,
  score: Star, year: Calendar,
}
const colors = ['#bba0ff', '#ff9972', '#7ed3ff', '#78deae', '#ffce72', '#f991bb']
export function FilterIcon({ value, platform }) {
  let Icon = icons[value] || Sparkles
  let color = colors[[...value].reduce((sum,c) => sum + c.charCodeAt(0),0) % colors.length]
  if (platform) {
    Icon = Gamepad2
    if (/^PS|PlayStation/.test(value)) color = '#71aaff'
    else if (/^Xbox/.test(value)) color = '#77df86'
    else if (/Switch|Wii|Game Boy|DS|GameCube/.test(value)) {
      Icon = Joystick
      color = '#ff7987'
    } else if (value === 'PC') { Icon = Monitor; color = '#80d6fc' }
    else if (/iOS|Android/.test(value)) Icon = Smartphone
    else if (value.includes('DOS')) Icon = Keyboard
  }
  if (!value) { Icon = Grid2x2; color = 'var(--accent)' }
  return <span aria-hidden="true" className="filter-icon" style={{ color }}><Icon/></span>
}
