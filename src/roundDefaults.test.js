import { describe, expect, it } from 'vitest'
import { assignTeam, defaultSetupPlayers, lastRoundSettings, slotForPlayer, slotsForCourse, teamBetOptional, teamsReady } from './roundDefaults'

const PROFILES = [
  { id: 'ron', display_name: 'Ron Ferriero', handicap_index: 11.3 },
  { id: 'nick', display_name: 'Nick Thomason', handicap_index: 16.1 },
  { id: 'bob', display_name: 'Bob Gansel', handicap_index: 20.9 },
  { id: 'carl', display_name: 'Carl Valentino', handicap_index: 23.7 },
  { id: 'dave', display_name: 'Dave Guest', handicap_index: 18 }
]

describe('lastRoundSettings', () => {
  it('takes each player\'s tee and handicaps from their most recent round', () => {
    const history = [
      { player_id: 'nick', tee_set: 'White', playing_handicap: 15, ghin_index: 16.1, rounds: { played_on: '2026-12-01', created_at: '2026-12-01T12:00:00Z' } },
      { player_id: 'nick', tee_set: 'Blue', playing_handicap: 17, ghin_index: 16.4, rounds: { played_on: '2026-12-20', created_at: '2026-12-20T12:00:00Z' } },
      { player_id: 'ron', tee_set: 'Member', playing_handicap: 10, ghin_index: 10.9, rounds: { played_on: '2026-12-01', created_at: '2026-12-01T12:00:00Z' } }
    ]
    expect(lastRoundSettings(history)).toEqual({
      nick: { tee: 'Blue', playingHandicap: 17, ghinIndex: 16.4 },
      ron: { tee: 'Member', playingHandicap: 10, ghinIndex: 10.9 }
    })
  })

  it('skips rounds from before tees were recorded per player', () => {
    const history = [
      { player_id: 'nick', tee_set: null, playing_handicap: null, ghin_index: null, rounds: { played_on: '2026-12-20' } },
      { player_id: 'nick', tee_set: 'White', playing_handicap: 15, ghin_index: 16.1, rounds: { played_on: '2026-12-01' } }
    ]
    expect(lastRoundSettings(history).nick.tee).toBe('White')
  })
})

describe('defaultSetupPlayers', () => {
  it('starts the regular foursome with the values they were given', () => {
    const slots = defaultSetupPlayers(PROFILES)
    expect(slots.map((slot) => slot.playerId)).toEqual(['ron', 'nick', 'bob', 'carl'])
    expect(slots[0]).toMatchObject({ tee: 'Member', playingHandicap: '11', ghinIndex: '11.3', team: '' })
  })

  it('prefers what each player used in their last round', () => {
    const slots = defaultSetupPlayers(PROFILES, { ron: { tee: 'Blue', playingHandicap: 12, ghinIndex: 11.8 } })
    expect(slots[0]).toMatchObject({ tee: 'Blue', playingHandicap: '12', ghinIndex: '11.8' })
    expect(slots[1]).toMatchObject({ tee: 'White', playingHandicap: '15', ghinIndex: '16.1' })
  })

  it('flags a regular who has no profile', () => {
    const slots = defaultSetupPlayers(PROFILES.filter((profile) => profile.id !== 'bob'))
    expect(slots[2]).toMatchObject({ playerId: '', missing: true, name: 'Bob Gansel' })
  })
})

describe('slotForPlayer', () => {
  it('starts a guest from their last round', () => {
    const slot = slotForPlayer(PROFILES[4], { dave: { tee: 'Blue', playingHandicap: 16, ghinIndex: 18.2 } })
    expect(slot).toMatchObject({ playerId: 'dave', tee: 'Blue', playingHandicap: '16', ghinIndex: '18.2', team: '' })
  })

  it('falls back to the White tee and the profile handicap', () => {
    const slot = slotForPlayer(PROFILES[4], {})
    expect(slot).toMatchObject({ tee: 'White', playingHandicap: '', ghinIndex: '18' })
  })
})

describe('changing course', () => {
  const BEARS = "Bear's Best Atlanta"
  const row = (id, tee, hcp, index, course, day) => ({
    player_id: id, tee_set: tee, playing_handicap: hcp, ghin_index: index, rounds: { course, played_on: day }
  })
  const summary = (slots) => slots.map((slot) => [slot.tee, slot.playingHandicap])

  it("moves the foursome to Bear's Best tees and back, keeping teams", () => {
    const start = assignTeam(defaultSetupPlayers(PROFILES), 'Ron Ferriero', '1')
    const there = slotsForCourse(start, PROFILES, [], BEARS)
    // Red has no men's rating, so Bob and Carl have to be typed in
    expect(summary(there)).toEqual([['Blue', '12'], ['White', '14'], ['Red', ''], ['Red', '']])
    expect(there[0].team).toBe('1')
    expect(slotsForCourse(there, PROFILES, [], 'Heritage Golf Links')).toEqual(start)
  })

  it('goes back to what each player used at that course', () => {
    const history = [
      row('ron', 'Member', 10, 11.3, 'Heritage Golf Links', '2026-12-01'),
      row('ron', 'Blue', 12, 11.3, BEARS, '2026-12-20'),
      row('bob', 'Red', 14, 20.9, BEARS, '2026-12-20')
    ]
    expect(lastRoundSettings(history).ron).toEqual({ tee: 'Member', playingHandicap: 10, ghinIndex: 11.3 })
    expect(lastRoundSettings(history).bob).toEqual({ tee: 'Red', playingHandicap: 12, ghinIndex: 20.9 })
    expect(lastRoundSettings(history, BEARS).bob.playingHandicap).toBe(14)
  })

  it('works from an index typed on this screen, and from the latest one played', () => {
    const typed = defaultSetupPlayers(PROFILES).map((slot) => ({ ...slot, ghinIndex: '10' }))
    expect(summary(slotsForCourse(typed, PROFILES, [], BEARS))[1]).toEqual(['White', '7'])
    const history = [
      row('nick', 'White', 15, 16.1, 'Heritage Golf Links', '2026-12-01'),
      row('nick', 'White', 7, 10, BEARS, '2026-12-20')
    ]
    expect(lastRoundSettings(history).nick).toEqual({ tee: 'White', playingHandicap: 8, ghinIndex: 10 })
  })

  it('changes nothing for a course with no card', () => {
    const start = defaultSetupPlayers(PROFILES)
    expect(slotsForCourse(start, PROFILES, [], 'Pine Hills')).toBe(start)
  })
})

describe('assignTeam', () => {
  const four = () => defaultSetupPlayers(PROFILES)
  const teams = (slots) => slots.map((slot) => slot.team)

  it('puts one player on a team', () => {
    expect(teams(assignTeam(four(), 'Ron Ferriero', '1'))).toEqual(['1', '', '', ''])
  })

  it('fills in the other team once one side is full', () => {
    const slots = assignTeam(assignTeam(four(), 'Ron Ferriero', '1'), 'Bob Gansel', '1')
    expect(teams(slots)).toEqual(['1', '2', '1', '2'])
  })

  it('takes a player off a team when the same team is tapped again', () => {
    const slots = assignTeam(assignTeam(four(), 'Ron Ferriero', '1'), 'Ron Ferriero', '1')
    expect(teams(slots)).toEqual(['', '', '', ''])
  })

  it('does not move players who are already placed', () => {
    let slots = assignTeam(four(), 'Ron Ferriero', '1')
    slots = assignTeam(slots, 'Nick Thomason', '2')
    slots = assignTeam(slots, 'Bob Gansel', '2')
    expect(teams(slots)).toEqual(['1', '2', '2', '1'])
  })

  it('leaves the rest alone with an odd number of players', () => {
    const three = four().map((slot, index) => (index === 3 ? { ...slot, playerId: '' } : slot))
    expect(teams(assignTeam(three, 'Ron Ferriero', '1'))).toEqual(['1', '', '', ''])
  })
})

describe('teamsReady', () => {
  it('needs every player on a team and both teams used', () => {
    const slots = defaultSetupPlayers(PROFILES)
    expect(teamsReady(slots)).toBe(false)
    expect(teamsReady(slots.map((slot) => ({ ...slot, team: '1' })))).toBe(false)
    expect(teamsReady(assignTeam(assignTeam(slots, 'Ron Ferriero', '1'), 'Bob Gansel', '1'))).toBe(true)
  })

  it('ignores slots that are not playing', () => {
    const slots = defaultSetupPlayers(PROFILES).map((slot, index) => ({
      ...slot,
      playerId: index < 2 ? slot.playerId : '',
      team: index === 0 ? '1' : index === 1 ? '2' : ''
    }))
    expect(teamsReady(slots)).toBe(true)
  })
})

describe('teamBetOptional', () => {
  it('lets only groups of fewer than four go without teams', () => {
    expect([2, 3, 4, 5].map(teamBetOptional)).toEqual([true, true, false, false])
  })
})
