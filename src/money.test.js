import { describe, expect, it } from 'vitest'
import { formatMoney } from './money'

describe('formatMoney', () => {
  it('puts the sign before the dollar sign', () => {
    expect(formatMoney(20)).toBe('+$20.00')
    expect(formatMoney(-20)).toBe('−$20.00')
  })

  it('shows even as plain zero', () => {
    expect(formatMoney(0)).toBe('$0.00')
    expect(formatMoney(-0.001)).toBe('$0.00')
  })

  it('keeps cents', () => {
    expect(formatMoney(6.666)).toBe('+$6.67')
    expect(formatMoney('-3.5')).toBe('−$3.50')
  })

  it('treats a missing amount as zero', () => {
    expect(formatMoney(null)).toBe('$0.00')
    expect(formatMoney(undefined)).toBe('$0.00')
  })
})
