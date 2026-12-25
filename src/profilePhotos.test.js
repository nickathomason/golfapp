import { describe, expect, it } from 'vitest'
import { profilePhotoUrl } from './profilePhotos'

describe('profilePhotoUrl', () => {
  it('uses a saved profile photo when one is set', () => {
    expect(profilePhotoUrl('Dave Guest', 'https://example.com/dave.jpg')).toBe('https://example.com/dave.jpg')
    expect(profilePhotoUrl('Carl Valentino', 'data:image/jpeg;base64,abc')).toBe('data:image/jpeg;base64,abc')
    expect(profilePhotoUrl('Jeff Peterson', 'https://example.supabase.co/storage/v1/object/public/profile-photos/jeff.jpg')).toBe('https://example.supabase.co/storage/v1/object/public/profile-photos/jeff.jpg')
  })

  it('keeps the included photo when a known player has an older saved picture', () => {
    expect(profilePhotoUrl('Jeff Peterson', 'https://example.com/old-jeff.jpg')).toBe('/players/jeff-peterson.jpg')
    expect(profilePhotoUrl('Carl Valentino', 'https://example.com/carl.jpg')).toBe('/players/carl-valentino.jpg')
  })

  it('falls back to bundled photos for the regular foursome', () => {
    expect(profilePhotoUrl('  Carl Valentino  ', '')).toBe('/players/carl-valentino.jpg')
    expect(profilePhotoUrl('carl valentino', null)).toBe('/players/carl-valentino.jpg')
    expect(profilePhotoUrl('Bob Gansel', '')).toBe('/players/bob-gansel.jpg')
    expect(profilePhotoUrl('Ron Ferriero', '')).toBe('/players/ron-ferriero.jpg')
    expect(profilePhotoUrl('Nick Thomason', '')).toBe('/players/nick-thomason.jpg')
    expect(profilePhotoUrl('Jeff Peterson', '')).toBe('/players/jeff-peterson.jpg')
    expect(profilePhotoUrl('Jeff', '')).toBe('/players/jeff-peterson.jpg')
    expect(profilePhotoUrl('Carl', '')).toBe('/players/carl-valentino.jpg')
    expect(profilePhotoUrl('Bob', '')).toBe('/players/bob-gansel.jpg')
    expect(profilePhotoUrl('Ron', '')).toBe('/players/ron-ferriero.jpg')
    expect(profilePhotoUrl('Nick', '')).toBe('/players/nick-thomason.jpg')
    expect(profilePhotoUrl('Jeffrey Peterson', '')).toBe('/players/jeff-peterson.jpg')
    expect(profilePhotoUrl('Jeff  Peterson', '')).toBe('/players/jeff-peterson.jpg')
  })

  it('returns nothing when a player has no photo', () => {
    expect(profilePhotoUrl('Dave Guest', '')).toBe('')
    expect(profilePhotoUrl('Carl Smith', '')).toBe('')
  })
})
