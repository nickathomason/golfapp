import { normalizeName } from './roundDefaults'

const BUNDLED_PHOTOS = {
  'carl valentino': '/players/carl-valentino.jpg',
  'bob gansel': '/players/bob-gansel.jpg',
  'ron ferriero': '/players/ron-ferriero.jpg',
  'nick thomason': '/players/nick-thomason.jpg',
  'jeff peterson': '/players/jeff-peterson.jpg',
  jeff: '/players/jeff-peterson.jpg'
}

export function profilePhotoUrl(name, storedUrl) {
  const saved = String(storedUrl || '').trim()
  if (saved) return saved
  return BUNDLED_PHOTOS[normalizeName(name)] || ''
}

export function readProfilePhotoFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !String(file.type || '').startsWith('image/')) {
      reject(new Error('Choose a photo from this phone.'))
      return
    }
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)
    image.onload = () => {
      const size = 256
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d')
      const scale = Math.max(size / image.width, size / image.height)
      const width = image.width * scale
      const height = image.height * scale
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height)
      URL.revokeObjectURL(objectUrl)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('That photo could not be read.'))
    }
    image.src = objectUrl
  })
}
