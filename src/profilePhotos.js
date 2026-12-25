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

export function isChosenPhoto(saved) {
  const value = String(saved || '').trim()
  return value.startsWith('data:image/') || value.includes('/storage/v1/object/public/profile-photos/')
}

export function isStalePhotoUrl(saved) {
  const value = String(saved || '').trim()
  return /^https?:\/\//i.test(value) && !isChosenPhoto(value)
}

export function profilePhotoUrl(name, storedUrl) {
  const saved = String(storedUrl || '').trim()
  const bundled = bundledPhotoUrl(name)
  // A photo chosen on the phone, or stored as a file, should still win.
  // An older saved link should not hide the picture included for this group.
  if (isChosenPhoto(saved)) return saved
  if (bundled) return bundled
  return saved
}

export async function uploadProfilePhoto(supabase, userId, file) {
  const blob = await readProfilePhotoFile(file)
  const path = `${userId}.jpg`
  const { error } = await supabase.storage.from('profile-photos').upload(path, blob, {
    upsert: true,
    contentType: 'image/jpeg'
  })
  if (!error) {
    const { data } = supabase.storage.from('profile-photos').getPublicUrl(path)
    return `${data.publicUrl}?v=${Date.now()}`
  }
  // Until the photo bucket exists, keep the cropped picture on the profile itself.
  return await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('That photo could not be saved.'))
    reader.readAsDataURL(blob)
  })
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
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('That photo could not be read.'))
          return
        }
        resolve(blob)
      }, 'image/jpeg', 0.82)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('That photo could not be read.'))
    }
    image.src = objectUrl
  })
}
