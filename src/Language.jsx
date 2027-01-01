import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import english from './english.js'

const Language = createContext(null)
const key = 'gamelog:language'
const browserLanguage = () => /^es(-|$)/i.test(navigator.language) ? 'es' : 'en'

function savedPreference() {
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'en' || saved === 'es') return saved
  } catch { /* Storage may be disabled. */ }
  return null
}

export function LanguageProvider({ children }) {
  const [preference, setPreference] = useState(savedPreference)
  const [browser, setBrowser] = useState(browserLanguage)
  const language = preference ?? browser
  useEffect(() => {
    const update = () => setBrowser(browserLanguage())
    window.addEventListener('languagechange', update)
    return () => window.removeEventListener('languagechange', update)
  }, [])

  const value = useMemo(() => {
    const formatter = new Intl.NumberFormat(language === 'es' ? 'es-ES' : 'en-US', {
      maximumFractionDigits: 1, useGrouping: 'always',
    })
    function t(key, params) {
      let text = language === 'en' && Object.hasOwn(english, key) ? english[key] : key
      if (!params) return text
      if (params.count === 1) text = text.replace('{count} juegos', '1 juego').replace('{count} games', '1 game')
      return text.replace(/\{(\w+)\}/g, (_, name) => params[name])
    }
    function changeLanguage(next) {
      setPreference(next)
      try {
        localStorage.setItem(key, next)
      } catch { /* Keep the choice in memory. */ }
    }
    return { language, changeLanguage, t, number: formatter.format }
  }, [language])

  useEffect(() => {
    document.documentElement.lang = language
    document.querySelector('meta[name="description"]').content = value.t('Crea tu lista de videojuegos pendientes, jugados y completados. Guarda notas, fechas y puntuaciones, y consulta tus estadísticas. Empieza sin crear una cuenta.')
  }, [language, value])

  return <Language.Provider value={value}>{children}</Language.Provider>
}

export const useLanguage = () => useContext(Language)
