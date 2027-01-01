import { useEffect, useState } from 'react'

/** Nilai yang baru berganti setelah diam sejenak, jadi yang hanya terlewati saat menggulir cepat diabaikan. */
export function useSettled<Value>(value: Value, delayMs: number) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])
  return settled
}
