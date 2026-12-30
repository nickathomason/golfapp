import { describe, expect, it } from 'vitest'
import { formatBet, formatMoney, parseBetAmount } from './money'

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

describe('parseBetAmount', () => {
  it('reads dollars and cents', () => {
    expect(['5', '$10', '2.50', '.5', ' 20 ', '0'].map(parseBetAmount)).toEqual([5, 10, 2.5, 0.5, 20, 0])
  })

  it('refuses anything else, including a blank', () => {
    expect(['', 'five', '-5', '2.555', '1001', '1e3', null].map(parseBetAmount)).toEqual(Array(7).fill(null))
  })
})

describe('formatBet', () => {
  it('drops the cents from whole dollars', () => {
    expect([5, 2.5, '10.00'].map(formatBet)).toEqual(['$5', '$2.50', '$10'])
  })
})
