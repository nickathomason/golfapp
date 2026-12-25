import { normalizeName } from './roundDefaults'

const BUNDLED_PHOTOS = {
  'carl valentino': '/players/carl-valentino.jpg',
  carl: '/players/carl-valentino.jpg',
  'bob gansel': '/players/bob-gansel.jpg',
  bob: '/players/bob-gansel.jpg',
  'ron ferriero': '/players/ron-ferriero.jpg',
  ron: '/players/ron-ferriero.jpg',
  'nick thomason': '/players/nick-thomason.jpg',
  nick: '/players/nick-thomason.jpg',
  'jeff peterson': '/players/jeff-peterson.jpg',
  'jeffrey peterson': '/players/jeff-peterson.jpg',
  jeff: '/players/jeff-peterson.jpg',
  jeffrey: '/players/jeff-peterson.jpg'
}

function photoKey(name) {
  return normalizeName(name).replace(/\s+/g, ' ')
}

export function bundledPhotoUrl(name) {
  const key = photoKey(name)
  if (!key) return ''
  if (BUNDLED_PHOTOS[key]) return BUNDLED_PHOTOS[key]
  const parts = key.split(' ')
  if (parts.length > 1) {
    const firstLast = `${parts[0]} ${parts[parts.length - 1]}`
    if (BUNDLED_PHOTOS[firstLast]) return BUNDLED_PHOTOS[firstLast]
  }
  return ''
}

export function profilePhotoUrl(name, storedUrl) {
  const saved = String(storedUrl || '').trim()
  const bundled = bundledPhotoUrl(name)
  // A photo chosen on the phone is stored as a data URL and should still win.
  // An older saved link should not hide the picture included for this group.
  if (saved.startsWith('data:image/')) return saved
  if (bundled) return bundled
  return saved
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
