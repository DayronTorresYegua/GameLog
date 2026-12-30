export async function searchOnline(query, signal) {
  const term = query.trim()
  if (term.length < 2) return []
  if (term.length > 120) throw new Error('Usa un máximo de 120 caracteres para buscar en Steam.')

  try {
    const response = await fetch('/api/games?' + new URLSearchParams({ q: term }), { signal })
    if (response.ok) {
      const games = await response.json()
      if (Array.isArray(games)) return games
    }
  } catch (error) {
    if (signal?.aborted) throw error
  }
  throw new Error('No se pudo consultar Steam. Puedes buscar en el catálogo local o añadir el juego manualmente.')
}
