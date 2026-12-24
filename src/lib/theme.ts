export type Theme = 'light' | 'dark' | 'system'
const media = matchMedia('(prefers-color-scheme: dark)')

export const getTheme = () => (localStorage.getItem('minicrm.theme') as Theme | null) ?? 'system'
export function setTheme(theme: Theme) {
  localStorage.setItem('minicrm.theme', theme)
  apply()
}
function apply() {
  const theme = getTheme()
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches))
}
media.addEventListener('change', apply)
