import { describe, expect, it } from 'vitest'
import { fromLocal, yardsToMeters } from './geo'
import { chooseTarget, greenDistances, hazardText, hazardsAhead, readHole, showYards } from './holeGeometry'

const origin = { lat: 34, lng: -84 }
const at = (x, y) => fromLocal(origin, { x: yardsToMeters(x), y: yardsToMeters(y) })
const box = (left, bottom, right, top) => [at(left, bottom), at(right, bottom), at(right, top), at(left, top)]
let nextId = 0
const feature = (kind, shape, points, label = '') => ({ id: nextId += 1, kind, shape, points, label })
const green = feature('green', 'Polygon', box(-10, 140, 10, 160))
const player = at(0, 0)

describe('green distances', () => {
  it('matches the plan for a square green', () => {
    const result = greenDistances(player, [green])
    expect([result.front, result.middle, result.back].map(Math.round)).toEqual([140, 150, 160])
    expect(result.onGreen).toBe(false)
  })

  it('changes as the player walks around the green', () => {
    // From the corner, the line runs across the diagonal
    const result = greenDistances(at(-100, 50), [green])
    expect(result.back - result.front).toBeCloseTo(20 * Math.SQRT2, 0)
    // From the far side, front and back swap over
    expect(Math.round(greenDistances(at(0, 300), [green]).front)).toBe(140)
  })

  it('uses only the points that exist', () => {
    const points = [feature('green_front', 'Point', [at(0, 140)]), feature('green_back', 'Point', [at(0, 162)])]
    const result = greenDistances(player, points)
    expect(Math.round(result.front)).toBe(140)
    expect(result.middle).toBe(null)
    expect(Math.round(result.back)).toBe(162)
  })

  it('knows when the player is on the green, and when nothing is mapped', () => {
    expect(readHole(at(5, 150), [green])).toEqual({ onGreen: true })
    expect(greenDistances(player, [])).toBe(null)
    expect(readHole(player, [feature('tee', 'Point', [player]), feature('bunker', 'Point', [at(0, 50)])])).toBe(null)
  })

  it('says so when the player is on another hole', () => {
    expect(readHole(at(0, -545), [green]).middle).toBeCloseTo(695, 0)
    expect(readHole(at(0, -555), [green])).toEqual({ offHole: true })
  })
})

describe('target', () => {
  const center = at(0, 400)
  const aim = (x, y, label) => feature('aim_point', 'Point', [at(x, y)], label)

  it('needs an aim point more than 40 yards away', () => {
    expect(chooseTarget(player, [aim(0, 39)], center).kind).toBe('green')
    expect(chooseTarget(player, [aim(0, 41)], center).kind).toBe('aim')
  })

  it('needs an aim point at least 40 yards closer to the green', () => {
    expect(chooseTarget(player, [aim(100, 30)], center).kind).toBe('green')
    expect(chooseTarget(player, [aim(100, 60)], center).kind).toBe('aim')
  })

  it('takes the nearest one, then the green once past it', () => {
    const aims = [aim(0, 300, 'Second'), aim(40, 200, 'Corner')]
    expect(chooseTarget(player, aims, center)).toMatchObject({ kind: 'aim', name: 'Corner' })
    expect(chooseTarget(at(40, 210), aims, center).name).toBe('Second')
    expect(chooseTarget(at(40, 290), aims, center).kind).toBe('green')
  })
})

describe('hazards', () => {
  const target = { point: at(0, 200) }
  const read = (...hazards) => hazardsAhead(player, target, hazards).map((hazard) => hazardText(hazard))
  const bunker = (...sides) => feature('bunker', 'Polygon', box(...sides))

  it('gives reach, clear and side', () => {
    expect(read(bunker(5, 180, 20, 205))).toEqual(['Bunker right: 180 to reach, 205 to clear'])
    expect(read(bunker(-20, 180, -5, 205))).toEqual(['Bunker left: 180 to reach, 205 to clear'])
    expect(read(bunker(-20, 180, 20, 205))).toEqual(['Bunker across: 180 to reach, 205 to clear'])
  })

  it('keeps right on the right whichever way the hole runs', () => {
    const [south] = hazardsAhead(at(0, 200), { point: at(0, 0) }, [bunker(5, 50, 20, 80)])
    expect(south.side).toBe('left')
    const [east] = hazardsAhead(player, { point: at(200, 0) }, [bunker(100, -20, 120, -5)])
    expect(east.side).toBe('right')
  })

  it('leaves out what is too wide, already passed, or well beyond the target', () => {
    expect(read(bunker(26, 100, 40, 120), bunker(5, -40, 20, -10), bunker(5, 231, 20, 250))).toEqual([])
    expect(read(bunker(24, 100, 40, 120), bunker(5, 229, 20, 250))).toHaveLength(2)
  })

  it('measures only the part inside the band', () => {
    const slanted = feature('water', 'Polygon', [at(20, 100), at(60, 300), at(60, 100)])
    const [water] = hazardsAhead(player, target, [slanted])
    expect(water.reach).toBeCloseTo(100, 0)
    expect(water.clear).toBeCloseTo(125, 0)
  })

  it('sees water wider than the band, and water alongside', () => {
    expect(read(feature('water', 'Polygon', box(-200, 90, 200, 130)))).toEqual(['Water across: 90 to reach, 130 to clear'])
    expect(read(feature('water', 'Polygon', box(-60, -50, -10, 150)))).toEqual(['Water left: starts beside you, 150 to clear'])
  })

  it('gives one distance for a point and only the side for out of bounds', () => {
    expect(read(feature('bunker', 'Point', [at(10, 150)], 'Church'))).toEqual(['Church right: 150'])
    expect(read(feature('out_of_bounds', 'LineString', [at(-15, -50), at(-15, 300)]))).toEqual(['Out of bounds left'])
    expect(read(feature('out_of_bounds', 'LineString', [at(-80, 100), at(-40, 150)]))).toEqual([])
  })

  it('lists the nearest three', () => {
    const many = [160, 40, 120, 80].map((y) => bunker(5, y, 15, y + 10))
    expect(hazardsAhead(player, target, many).map((hazard) => Math.round(hazard.reach))).toEqual([40, 80, 120])
  })

  it('leaves out a bunker the player is standing in', () => {
    expect(read(bunker(-5, -5, 5, 5))).toEqual([])
  })

  it('rounds to ten yards when GPS is weak', () => {
    expect([showYards(146.4, false), showYards(146.4, true)]).toEqual([146, 150])
    const [hazard] = hazardsAhead(player, target, [bunker(5, 178, 20, 204)])
    expect(hazardText(hazard, true)).toBe('Bunker right: about 180 to reach, about 200 to clear')
  })
})
