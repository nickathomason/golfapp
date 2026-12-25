import { describe, expect, it } from 'vitest'
import { profilePhotoUrl } from './profilePhotos'

describe('profilePhotoUrl', () => {
  it('uses a saved profile photo when one is set', () => {
    expect(profilePhotoUrl('Carl Valentino', 'https://example.com/carl.jpg')).toBe('https://example.com/carl.jpg')
  })

  it('falls back to Carl Valentino’s bundled photo', () => {
    expect(profilePhotoUrl('  Carl Valentino  ', '')).toBe('/players/carl-valentino.jpg')
    expect(profilePhotoUrl('carl valentino', null)).toBe('/players/carl-valentino.jpg')
  })

  it('returns nothing when a player has no photo', () => {
    expect(profilePhotoUrl('Ron Ferriero', '')).toBe('')
  })
})
