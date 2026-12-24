import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { cn } from 'cn'
import { findEmails } from '@/lib/extract'
import { safeHref } from '@/lib/format'

export function Field({ label, required, className, children }: {
  label: string; required?: boolean; className?: string; children: ReactNode
}) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1', className)}>
      <span className="text-xs font-medium text-muted-foreground">
        {label}{required && <span className="text-destructive"> *</span>}
      </span>
      {children}
    </label>
  )
}

export function Select({ options, blank, className, ...props }: ComponentProps<'select'> & {
  options: readonly string[]; blank?: string
}) {
  // Keep an imported value that is not in the list instead of silently changing it.
  const value = String(props.value ?? '')
  const all = value && !options.includes(value) ? [...options, value] : options
  return (
    <select
      className={cn('h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50', className)}
      {...props}
    >
      {blank !== undefined && <option value="">{blank}</option>}
      {all.map((o) => <option key={o}>{o}</option>)}
    </select>
  )
}

/**
 * Date input that reports only finished dates. While a date is being typed the browser
 * emits empty or year-0002 values, which must not be saved.
 */
export function DateInput({ value, onCommit, className, ...props }: Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string; onCommit: (value: string) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current && ref.current.value !== value) ref.current.value = value
  }, [value])
  const commit = (input: HTMLInputElement, done: boolean) => {
    if (input.value === value) return
    if (input.value ? input.value >= '2000' && input.value.length === 10 : done && !input.validity.badInput) onCommit(input.value)
    else if (done) input.value = value
  }
  return (
    <input
      ref={ref} type="date" defaultValue={value}
      onChange={(e) => commit(e.target, false)}
      onBlur={(e) => commit(e.target, true)}
      className={cn('h-8 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50', className)}
      {...props}
    />
  )
}

const linkStyle = 'text-primary underline-offset-2 hover:underline'

export function Link({ url, children, className }: { url: string; children?: ReactNode; className?: string }) {
  const href = safeHref(url)
  if (!href) return <span className={className}>{url}</span>
  return <a href={href} target="_blank" rel="noreferrer" title={url} className={cn(linkStyle, className)}>{children ?? url}</a>
}

/** A contact's email field may hold several addresses; each gets its own link. */
export function Emails({ value }: { value: string }) {
  const emails = findEmails(value)
  if (!emails.length) return <>{value}</>
  return emails.map((e, i) => (
    <span key={e}>{i > 0 && ', '}<a href={`mailto:${e}`} className={linkStyle}>{e}</a></span>
  ))
}

/** Plain text with its URLs and email addresses made clickable. */
export function LinkedText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"')\]]+|(?<![\w.%+-])[\w.%+-]{1,64}@[\w-]+(?:\.[\w-]+)+)/g)
  return (
    <div className="whitespace-pre-wrap break-words">
      {parts.map((p, i) => (i % 2 === 0 ? p : p.includes('://')
        ? <Link key={i} url={p} />
        : <a key={i} href={`mailto:${p}`} className={linkStyle}>{p}</a>))}
    </div>
  )
}
