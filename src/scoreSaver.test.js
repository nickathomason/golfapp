import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createScoreSaver } from './scoreSaver'

function deferred() {
  let resolve
  const promise = new Promise((r) => { resolve = r })
  return { promise, resolve }
}

describe('createScoreSaver', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('writes once, with the latest value, after the taps stop', async () => {
    const write = vi.fn().mockResolvedValue(null)
    const saver = createScoreSaver({ write, delayMs: 500 })

    saver.queue('ron:1', { strokes: 4 })
    saver.queue('ron:1', { strokes: 5 })
    saver.queue('ron:1', { strokes: 6 })
    expect(write).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(500)
    expect(write).toHaveBeenCalledTimes(1)
    expect(write).toHaveBeenCalledWith('ron:1', { strokes: 6 })
  })

  it('writes each player and hole separately', async () => {
    const write = vi.fn().mockResolvedValue(null)
    const saver = createScoreSaver({ write, delayMs: 500 })

    saver.queue('ron:1', { strokes: 4 })
    saver.queue('nick:1', { strokes: 5 })
    await vi.advanceTimersByTimeAsync(500)

    expect(write).toHaveBeenCalledTimes(2)
  })

  it('writes straight away when flushed', async () => {
    const write = vi.fn().mockResolvedValue(null)
    const saver = createScoreSaver({ write, delayMs: 500 })

    saver.queue('ron:1', { strokes: 4 })
    await saver.flush()

    expect(write).toHaveBeenCalledWith('ron:1', { strokes: 4 })
    await vi.advanceTimersByTimeAsync(500)
    expect(write).toHaveBeenCalledTimes(1)
  })

  it('sends a change made during a write once that write finishes', async () => {
    const first = deferred()
    const write = vi.fn()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValue(null)
    const saver = createScoreSaver({ write, delayMs: 500 })

    saver.queue('ron:1', { strokes: 4 })
    await vi.advanceTimersByTimeAsync(500)
    saver.queue('ron:1', { strokes: 5 })
    await vi.advanceTimersByTimeAsync(500)
    expect(write).toHaveBeenCalledTimes(1)

    first.resolve(null)
    await vi.advanceTimersByTimeAsync(0)
    expect(write).toHaveBeenCalledTimes(2)
    expect(write).toHaveBeenLastCalledWith('ron:1', { strokes: 5 })
  })

  it('passes null to remove a score', async () => {
    const write = vi.fn().mockResolvedValue(null)
    const saver = createScoreSaver({ write, delayMs: 500 })

    saver.queue('ron:1', null)
    await saver.flush()

    expect(write).toHaveBeenCalledWith('ron:1', null)
  })

  it('reports saving, then saved', async () => {
    const onStatus = vi.fn()
    const saver = createScoreSaver({ write: vi.fn().mockResolvedValue(null), delayMs: 500, onStatus })

    saver.queue('ron:1', { strokes: 4 })
    expect(onStatus).toHaveBeenLastCalledWith('ron:1', 'saving', null)
    await saver.flush()
    expect(onStatus).toHaveBeenLastCalledWith('ron:1', 'saved', null)
  })

  it('keeps a failed write and sends it again on retry', async () => {
    const onStatus = vi.fn()
    const write = vi.fn()
      .mockResolvedValueOnce('No connection')
      .mockResolvedValue(null)
    const saver = createScoreSaver({ write, delayMs: 500, onStatus })

    saver.queue('ron:1', { strokes: 4 })
    await saver.flush()
    expect(onStatus).toHaveBeenLastCalledWith('ron:1', 'error', 'No connection')
    expect(saver.unsavedCount()).toBe(1)

    await saver.retry()
    expect(write).toHaveBeenCalledTimes(2)
    expect(write).toHaveBeenLastCalledWith('ron:1', { strokes: 4 })
    expect(onStatus).toHaveBeenLastCalledWith('ron:1', 'saved', null)
    expect(saver.unsavedCount()).toBe(0)
  })

  it('treats a thrown error as a failed write', async () => {
    const onStatus = vi.fn()
    const saver = createScoreSaver({
      write: vi.fn().mockRejectedValue(new Error('Failed to fetch')),
      delayMs: 500,
      onStatus
    })

    saver.queue('ron:1', { strokes: 4 })
    await saver.flush()

    expect(onStatus).toHaveBeenLastCalledWith('ron:1', 'error', 'Failed to fetch')
  })

  it('says which scores are still unsent', async () => {
    const write = vi.fn().mockResolvedValueOnce('Failed to fetch').mockResolvedValue(null)
    const saver = createScoreSaver({ write, delayMs: 500 })

    expect(saver.isUnsaved('ron:1')).toBe(false)
    saver.queue('ron:1', { strokes: 4 })
    expect(saver.isUnsaved('ron:1')).toBe(true)
    await vi.advanceTimersByTimeAsync(500)
    expect(saver.isUnsaved('ron:1')).toBe(true)
    expect(saver.failedCount()).toBe(1)

    await saver.retry()
    expect(saver.isUnsaved('ron:1')).toBe(false)
    expect(saver.failedCount()).toBe(0)
  })
})
