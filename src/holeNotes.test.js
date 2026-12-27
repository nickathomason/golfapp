import { describe, expect, it } from 'vitest'
import { mergePins, parseNotes, previewImport } from './holeNotes'

describe('importing notes', () => {
  it.each(['Hole 1', 'Hole 1:', 'HOLE 1', 'hole 1 -', '#1', '1.', '1)', '1 -'])('reads "%s" as a heading', (heading) => {
    expect(parseNotes(`${heading}\nAim left.`)).toEqual({ holes: { 1: 'Aim left.' }, unmatched: [], flagged: [] })
    expect(parseNotes(`${heading} Aim left.`).holes).toEqual({ 1: 'Aim left.' })
  })

  it('does not read distances and decimals as headings', () => {
    const text = 'Hole 4\n150 to the bunker\n1.5 clubs more\n12 yards deep\n3-putt country\n150 - carry'
    const { holes } = parseNotes(text)
    expect(holes).toEqual({ 4: text.slice(7) })
  })

  it('splits all 18 holes and allows a missing one', () => {
    const numbers = Array.from({ length: 18 }, (_, i) => i + 1).filter((hole) => hole !== 7)
    const { holes, flagged } = parseNotes(numbers.map((hole) => `${hole}. Note ${hole}\nmore`).join('\n\n'))
    expect(Object.keys(holes).map(Number)).toEqual(numbers)
    expect(holes[18]).toBe('Note 18\nmore')
    expect(flagged).toEqual([])
  })

  it('keeps text before the first heading as unmatched', () => {
    expect(parseNotes('My notes\n\nHole 2\nLong is dead.')).toMatchObject({ holes: { 2: 'Long is dead.' }, unmatched: ['My notes'] })
  })

  it('handles Windows and old Mac line endings', () => {
    expect(parseNotes('Hole 1\r\nA\r\nB\r\nHole 2\rC').holes).toEqual({ 1: 'A\nB', 2: 'C' })
  })

  it('does not split on a numbered list, even in the first hole', () => {
    const { holes, flagged } = parseNotes('Hole 1\nPlan:\n1. Driver\n2. Lay up\n3. Wedge\nHole 2\nx\nHole 3\ny')
    expect(holes).toEqual({ 1: 'Plan:\n1. Driver\n2. Lay up\n3. Wedge', 2: 'x', 3: 'y' })
    expect(flagged).toEqual([{ line: '1. Driver', hole: 1 }, { line: '2. Lay up', hole: 1 }, { line: '3. Wedge', hole: 1 }])
  })

  it('treats a number that does not rise as text, and flags it', () => {
    const { holes, flagged } = parseNotes('5. Five\n1. first\n2. second\n6. Six')
    expect(holes).toEqual({ 5: 'Five\n1. first\n2. second', 6: 'Six' })
    expect(flagged).toHaveLength(2)
    const outOfOrder = parseNotes('Hole 3\nthree\nHole 1\none')
    expect(outOfOrder.holes).toEqual({ 3: 'three\nHole 1\none' })
    expect(outOfOrder.flagged).toEqual([{ line: 'Hole 1', hole: 3 }])
  })

  it('has no hole 19 or 0', () => {
    const { holes, flagged } = parseNotes('Hole 18\nHome\nHole 19\nBar\nHole 0')
    expect(holes).toEqual({ 18: 'Home\nHole 19\nBar\nHole 0' })
    expect(flagged.map((entry) => entry.line)).toEqual(['Hole 19', 'Hole 0'])
  })

  it('never loses a line', () => {
    const text = 'Intro\nHole 2: a\n1. b\nHole 1\n19) c\n#4 d\n\n   e\n4. f'
    const { holes, unmatched } = parseNotes(text)
    const kept = [...unmatched, ...Object.values(holes)].join('\n')
    for (const word of ['Intro', 'a', '1. b', 'Hole 1', '19) c', 'd', 'e', '4. f']) expect(kept).toContain(word)
  })
})

describe('import preview', () => {
  const parsed = { holes: { 1: 'new', 2: 'same', 3: 'incoming', 4: 'x'.repeat(2100) } }
  const saved = { 2: { notes: 'same' }, 3: { notes: 'saved' }, 5: { notes: 'other' } }
  const row = (choices, hole) => previewImport(parsed, saved, choices)[hole - 1]

  it('covers all 18 holes and marks each one', () => {
    const rows = previewImport(parsed, saved, {})
    expect(rows).toHaveLength(18)
    expect(rows.slice(0, 5).map((entry) => entry.status)).toEqual(['new', 'unchanged', 'changed', 'new', 'none'])
    expect(rows.filter((entry) => entry.save).map((entry) => entry.hole)).toEqual([1, 4])
  })

  it('keeps an existing note unless told otherwise', () => {
    expect(row({}, 3)).toMatchObject({ choice: 'keep', result: 'saved', save: false })
    expect(row({ 3: 'replace' }, 3)).toMatchObject({ result: 'incoming', save: true })
    expect(row({ 3: 'add' }, 3)).toMatchObject({ result: 'saved\nincoming', save: true })
  })

  it('says how far over 2,000 characters a note is', () => {
    expect(row({}, 4).over).toBe(100)
  })
})

describe('pins', () => {
  const pin = (hole, value, second) => ({ hole, pin: value, updated_at: `2026-05-01T12:00:${second}Z` })

  it('takes the latest choice for each hole, from either side', () => {
    expect(mergePins([pin(1, 'front', '10'), pin(2, 'back', '10')], { 1: pin(1, 'back', '20'), 2: pin(2, 'front', '05') }))
      .toEqual({ 1: 'back', 2: 'back' })
    expect(mergePins([], {})).toEqual({})
  })
})
