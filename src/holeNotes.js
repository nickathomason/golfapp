export const MAX_NOTE_LENGTH = 2000

const NAMED = /^\s*(?:hole\s*|#\s*)(\d{1,3})(?!\d)\s*[:.)\-–]?\s*(.*)$/i
const NUMBERED = /^\s*(\d{1,3})(?:[.)](?!\d)|\s+[-–](?=\s|$))\s*(.*)$/

function readHeading(line) {
  const named = NAMED.exec(line)
  const match = named || NUMBERED.exec(line)
  return match && { hole: Number(match[1]), rest: match[2], named: Boolean(named) }
}

const isHole = (number) => number >= 1 && number <= 18

// Splits pasted text by hole. Every line ends up in a hole or in unmatched. Lines that look like
// a heading but are not used as one are kept as text and listed in flagged.
export function parseNotes(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n')
  const headings = lines.map(readHeading)
  // Where the notes say "Hole 2", a line starting "2." is an item in a list
  const named = new Set(headings.filter((heading) => heading?.named).map((heading) => heading.hole))
  const holes = {}
  const unmatched = []
  const flagged = []
  let current = 0

  lines.forEach((line, index) => {
    const heading = headings[index]
    const usable = heading && isHole(heading.hole) && heading.hole > current
      && (heading.named || !named.has(heading.hole))
    if (usable) {
      current = heading.hole
      holes[current] = heading.rest ? [heading.rest] : []
      return
    }
    if (heading) flagged.push({ line: line.trim(), hole: current || null })
    if (current) holes[current].push(line)
    else if (line.trim()) unmatched.push(line)
  })

  const joined = {}
  for (const [hole, body] of Object.entries(holes)) {
    const note = body.map((line) => line.trimEnd()).join('\n').trim()
    if (note) joined[hole] = note
  }
  return { holes: joined, unmatched, flagged }
}

const CHOICES = {
  keep: (saved) => saved,
  replace: (_, incoming) => incoming,
  add: (saved, incoming) => `${saved}\n${incoming}`
}

// What an import would do to each hole. A hole that already has a note keeps it unless told otherwise.
export function previewImport(parsed, savedNotes, choices) {
  return Array.from({ length: 18 }, (_, index) => {
    const hole = index + 1
    const saved = savedNotes[hole]?.notes || ''
    const incoming = parsed.holes[hole] || ''
    const status = !incoming ? 'none' : !saved ? 'new' : saved === incoming ? 'unchanged' : 'changed'
    const choice = status === 'new' ? 'replace' : status === 'changed' ? choices[hole] || 'keep' : 'keep'
    const result = CHOICES[choice](saved, incoming)
    return { hole, saved, incoming, status, choice, result, over: Math.max(0, result.length - MAX_NOTE_LENGTH), save: result !== saved }
  })
}

// The latest choice wins, whether it came from the server or is still waiting on this phone
export function mergePins(rows, unsent) {
  const pins = {}
  for (const row of [...rows, ...Object.values(unsent).filter(Boolean)]) {
    const other = pins[row.hole]
    if (!other || Date.parse(row.updated_at) >= Date.parse(other.updated_at)) pins[row.hole] = row
  }
  return Object.fromEntries(Object.entries(pins).map(([hole, row]) => [hole, row.pin]))
}
