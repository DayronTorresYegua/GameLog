// Read dimensions before asking the browser to allocate the decoded bitmap.
function dimensions(view, type) {
  const byte = i => view.getUint8(i)
  const word = i => view.getUint16(i)
  const tag = i => view.getUint32(i)
  if (type === 'image/png' && tag(0) === 0x89504e47 && tag(4) === 0x0d0a1a0a && tag(12) === 0x49484452) {
    return [tag(16), tag(20)]
  }
  if (type === 'image/jpeg' && word(0) === 0xffd8) {
    let i = 2
    while (byte(i++) === 0xff) {
      while (byte(i) === 0xff) i++
      const marker = byte(i++)
      if ([0xc0, 0xc1, 0xc2].includes(marker)) return [word(i + 5), word(i + 3)]
      if (marker === 0xda || word(i) < 2) break
      i += word(i)
    }
  }
  if (type === 'image/webp' && tag(0) === 0x52494646 && tag(8) === 0x57454250) {
    const little = i => view.getUint32(i, true)
    switch (tag(12)) {
      case 0x56503858: return [1 + (little(24) & 0xffffff), 1 + (little(27) & 0xffffff)]
      case 0x5650384c: return [1 + (little(21) & 16383), 1 + ((little(21) >>> 14) & 16383)]
      case 0x56503820: return [little(26) & 16383, (little(26) >>> 16) & 16383]
    }
  }
  throw new Error()
}

export const fitsImage = (w, h) => w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 24000000

export function validDimensions(bytes, type) {
  try { return fitsImage(...dimensions(new DataView(bytes), type)) }
  catch { return false }
}

export async function readCover(file, key = 'cover') {
  if (!validDimensions(await file.arrayBuffer(), file.type)) {
    throw new Error('Imagen no válida. Usa hasta 8192 píxeles por lado y 24 megapíxeles.')
  }
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('No se pudo leer la imagen. Prueba con otra.')
  try {
    const max = { cover: 1200, avatar: 768, background: 2048 }[key]
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', .88)
  } finally { bitmap.close() }
}
