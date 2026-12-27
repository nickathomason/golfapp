import { courseHandicap, parseIndex } from '../handicap'
import { isHeritageCourse } from '../heritage'

// Says what a GHIN index is worth from a tee, and offers it when the round uses another number
export default function HandicapHint({ index, tee, course, value, onlyIfDifferent = false, onUse }) {
  const parsed = parseIndex(index)
  if (Number.isNaN(parsed)) return <p className="text-sm text-red-700" role="alert">A GHIN index is a number up to 54, such as 20.9.</p>
  if (parsed === null || !tee || !isHeritageCourse(course)) return null
  const strokes = courseHandicap(index, tee, course)
  if (strokes === null) return <p className="text-sm text-gray-600">There is no rating for the {tee} tees, so check Round HCP yourself.</p>
  const same = String(value ?? '').trim() !== '' && Number(value) === strokes
  if (same && onlyIfDifferent) return null
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="text-sm text-gray-600">GHIN {index} from {tee} is a Round HCP of {strokes}.</p>
      {!same && (
        <button type="button" className="min-h-[44px] shrink-0 rounded-lg border border-emerald-800 px-3 text-base text-emerald-900" onClick={() => onUse(strokes)}>
          Use {strokes}
        </button>
      )}
    </div>
  )
}
