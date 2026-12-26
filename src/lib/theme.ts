import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark' | 'system'
const listeners = new Set<() => void>()
const media = matchMedia('(prefers-color-scheme: dark)')

const getTheme = () => (localStorage.getItem('minicrm.theme') as Theme | null) ?? 'system'
export function setTheme(theme: Theme) {
  localStorage.setItem('minicrm.theme', theme)
  apply()
}
function apply() {
  const theme = getTheme()
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches))
  listeners.forEach((l) => l())
}
media.addEventListener('change', apply)

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
/** The chosen setting, and whether the page is dark right now. */
export const useTheme = () => ({
  theme: useSyncExternalStore(subscribe, getTheme),
  dark: useSyncExternalStore(subscribe, () => document.documentElement.classList.contains('dark')),
})
