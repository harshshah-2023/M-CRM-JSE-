import { emptyContact, isBlankContact, type Contact } from '../../shared/types.ts'

/**
 * Best-effort extraction of fields from pasted text. Runs locally with plain rules.
 * It only ever suggests values: the caller keeps the original text untouched.
 */
export interface Extracted {
  company_name: string
  job_role: string
  experience: string
  location: string
  expected_ctc: string
  source: string
  jd_url: string
  company_website: string
  linkedin_url: string
  job_description: string
  other_links: string[]
  contacts: Contact[]
  /** Fields worked out from weak hints, which the user should double-check. */
  guessed: ('company_name' | 'job_role' | 'location' | 'experience')[]
}

const LABELS: [RegExp, string][] = [
  [/^(company|company name|hiring company|client|client name|organi[sz]ation|employer)$/, 'company_name'],
  [/^(role|job role|role name|position|position name|job title|title|opening|job opening|hiring for|opening for|requirement)$/, 'job_role'],
  [/^(designation|job designation)$/, 'designation'],
  [/^(loc|location|locations|job location|work location|city)$/, 'location'],
  [/^(((required|work|relevant|min|minimum) )?(experience|exp)( (required|needed|range|level))?|years of experience)$/, 'experience'],
  [/^(expected ctc|ectc)$/, 'expected_ctc'],
  [/^(contact|contact person)$/, 'contact:Recruiter'],
  [/^(recruiter|recruiter name|contact name|posted by|name)$/, 'contact:Recruiter'],
  [/^(hr|hr name|hr contact|hr manager)$/, 'contact:HR'],
  [/^(hiring manager)$/, 'contact:Hiring Manager'],
  [/^(interviewer)$/, 'contact:Interviewer'],
  [/^(referral|referred by)$/, 'contact:Referral'],
  [/^(team member)$/, 'contact:Team Member'],
  [/^((phone|mobile|mob|contact|ph|tel|cell|whatsapp)( (no|number))?|telephone|call)$/, 'phone'],
  [/^(e-?mail|email id|email address|mail)$/, 'email'],
  [/^(linkedin|linkedin profile|profile)$/, 'linkedin'],
  [/^(website|company website)$/, 'company_website'],
  [/^(job description|jd|description|about the job|about the role|full job description|job summary|job details|role overview|about (this|the) (role|position)|what you(ll| will) do|(key |roles (and|&) |job )?responsibilities)$/, 'jd'],
  [/^(additional information|additional info|notes?|about (the )?company|company info|set alert for similar jobs|similar jobs)$/, 'stop'],
]
const labelKey = (label: string) => {
  const normal = label.trim().toLowerCase().replace(/\s+/g, ' ')
  return LABELS.find(([re]) => re.test(normal))?.[1]
}

const EMAIL = /(?<![A-Z0-9._%+-])[A-Z0-9._%+-]{1,64}@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi
const URL_RE = /(?:https?:\/\/|www\.|(?:[a-z]{2,3}\.)?linkedin\.com\/)[^\s<>"'\])]+/gi
const PHONE = /(?<![\w/=+.-])(?:\+\d{1,3}[\s-]?)?(?:\d{10}|\d{5}[\s-]\d{5}|\d{3}[\s-]\d{3}[\s-]\d{4})(?![\w/-])/g
const JOB_PATH = /\/(jobs?|careers?|job-listings[^/]*|openings?|positions?|vacanc(?:y|ies)|apply)(?:[/?#-]|$)/i
const JOB_HOST = /(^|\.)(naukri\.com|indeed\.\w+|instahyre\.com|foundit\.in|wellfound\.com|lever\.co|greenhouse\.io|myworkdayjobs\.com|cutshort\.io|hirist\.\w+)$/i
const PERSON = /^[A-Z][\p{L}.'-]*(?:\s+[A-Z][\p{L}.'-]*){0,3}$/u

const YEARS = /(?<![\w.,₹$-])(\d{1,2}(?:\.\d)?)\s*(\+?)\s*(?:(?:-|–|—|to)\s*(\d{1,2}(?:\.\d)?)\s*\+?)?\s*(?:years?|yrs?)\b/gi
const tidyYears = ([, from, plus, to]: RegExpMatchArray) => `${from}${to ? `-${to}` : plus} ${from === '1' && !to && !plus ? 'year' : 'years'}`

/** The value of an "Experience:" label, or nothing if it is not an amount of experience. */
function labelledExperience(value: string): string {
  const years = [...value.matchAll(YEARS)][0]
  if (years) return tidyYears(years)
  return value.length <= 40 && /\d|\bfresher|\bentry[- ]level/i.test(value) ? value : ''
}

/** Years of experience in unlabelled text. A line holding nothing else is certain; the rest is a guess. */
function findExperience(text: string): { value: string; sure: boolean } | undefined {
  let best: { value: string; rank: number } | undefined
  for (const m of text.matchAll(YEARS)) {
    const before = text.slice(Math.max(0, m.index - 40), m.index).split('\n').pop()!
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 40).split('\n')[0]
    // "Posted 2 years ago", "2 years bond" and a company's "25 years of experience" are not requirements.
    if (Number(m[1]) > 15 || /^\s*(ago|old|bond|contract|warranty|degree)\b/i.test(after)) continue
    const alone = /^[^\p{L}\d]*$/u.test(before) && /^\s*(of )?(experience|exp)?( required)?[^\p{L}\d]*$/iu.test(after)
    const near = /\b(experience|exp|minimum|min|at ?least)\b/i.test(before) || /\b(experience|exp)\b/i.test(after)
    const rank = alone ? 3 : near ? 2 : m[2] || m[3] ? 1 : 0
    if (rank > (best?.rank ?? 0)) best = { value: tidyYears(m), rank }
  }
  return best && { value: best.value, sure: best.rank === 3 }
}

export const findEmails = (text: string) => unique(text.match(EMAIL) ?? [])
export const findUrls = (text: string) =>
  unique((text.match(URL_RE) ?? []).map((u) => u.replace(/[.,;:!?*]+$/, ''))
    .map((u) => (/^https?:/i.test(u) ? u : `https://${u}`)))

function unique(values: string[]) {
  const seen = new Set<string>()
  return values.filter((v) => !seen.has(v.toLowerCase()) && seen.add(v.toLowerCase()))
}
const hostOf = (url: string) => { try { return new URL(url).hostname } catch { return '' } }
const isProfile = (url: string) => /linkedin\.com\/(in|pub)\//i.test(url)

/** Recognise "Label: value", allowing bullets, emoji and *bold* around the label. */
function split(line: string): { key: string; value: string } | undefined {
  const m = /^[^\p{L}]{0,12}([A-Za-z][A-Za-z& -]{0,29}?)\s*\**\s*(?::|[-–]\s|\t)\s*\**\s*(.*)$/u.exec(line)
  const key = m && labelKey(m[1])
  if (m && key) return { key, value: m[2].trim() }
  const bare = labelKey(line.replace(/[^\p{L}& ]/gu, ''))
  return bare === 'jd' || bare === 'stop' ? { key: bare, value: '' } : undefined
}

const ROLE_WORD = '(?:developer|engineer|analyst|manager|architect|consultant|designer|tester|administrator|scientist|programmer|specialist|executive|associate|lead|intern|trainee|sde|devops|recruiter|accountant|officer|coordinator)'
const ROLE_LINE = new RegExp(`^(?=.{4,70}$)(?:[A-Z][\\w./+#&()-]*[ /-]+){0,6}${ROLE_WORD}(?: (?:I{1,3}|IV|V|\\d))?(?:\\s*[-(/,].{0,30})?$`, 'i')
const ROLE_PHRASE = new RegExp(`\\b(?:hiring|looking for|opening\\b[^.\\n]{0,40}? for|(?:hiring|openings?|opportunity|position|role|requirement|vacancy|interview|applying|application|profile)\\s+(?:for|of|as))\\s+(?:(?:an?|the|our|role|position|post|of|for)\\s+)*((?:(?!(?:an?|the|for|our|to|with|at)\\b)[\\w./+#&-]+\\s+){0,5}?${ROLE_WORD}(?:\\s+${ROLE_WORD})*)\\b`, 'i')
const ROLE_BEFORE = new RegExp(`\\b(?:an?|the|our)\\s+((?:(?!(?:an?|the|for|our|to|with|at)\\b)[\\w./+#&-]+\\s+){0,4}?${ROLE_WORD})\\s+(?:role|position|opening|opportunity|vacancy)\\b`, 'i')
const COMPANY_WORD = "[A-Z][\\w&'-]*(?:\\.\\w+)*"
const COMPANY_NAME = `(${COMPANY_WORD}(?: (?:${COMPANY_WORD}|&)){0,4})`
const COMPANY_PHRASES = [
  new RegExp(`\\b[Gg]reetings from ${COMPANY_NAME}`),
  new RegExp(`\\b(?:applying to|applied to|application to|interest in) ${COMPANY_NAME}`),
  new RegExp(`^(?:[Cc]areers|[Jj]obs) at ${COMPANY_NAME}\\s*$`, 'm'),
  new RegExp(`\\b(?:openings?|roles?|positions?|opportunit(?:y|ies)|work|working|job|career)\\b[^.\\n]{0,40}? (?:with|at) ${COMPANY_NAME}`),
  // "with" alone is left out: "experience with Python" is far more common than "with Acme".
  new RegExp(`\\b(?:from|at|@) ${COMPANY_NAME}(?= (?:is|are|for|in|as|we)\\b|\\s*[,.!?|]|\\s*$)`, 'm'),
  new RegExp(`\\b(?:[Aa]bout|[Jj]oin|[Ww]elcome to) ${COMPANY_NAME}\\s*[:!.]?\\s*$`, 'm'),
]
const CITIES = ['Mumbai', 'Navi Mumbai', 'Thane', 'Pune', 'Bengaluru', 'Bangalore', 'Hyderabad', 'Chennai', 'Delhi', 'New Delhi', 'Delhi NCR',
  'Noida', 'Greater Noida', 'Gurugram', 'Gurgaon', 'Kolkata', 'Ahmedabad', 'Gandhinagar', 'Vadodara', 'Surat', 'Indore', 'Bhopal', 'Nagpur',
  'Nashik', 'Jaipur', 'Chandigarh', 'Mohali', 'Lucknow', 'Kochi', 'Trivandrum', 'Thiruvananthapuram', 'Coimbatore', 'Mysuru', 'Mysore',
  'Visakhapatnam', 'Bhubaneswar', 'Goa']
const CITY = new RegExp(`\\b(${[...CITIES].sort((a, b) => b.length - a.length).join('|')})\\b`, 'gi')
const NOT_COMPANY = new RegExp(`^(?:${CITIES.join('|')}|The|Our|We|Us|You|This|LinkedIn|Naukri|Indeed|Remote|Home|Work|Least|Your|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$`, 'i')

/** Buttons, badges, ratings, pay and dates that surround the useful lines on job pages. */
const NOISE = new RegExp([
  '^(share|save|saved|apply|apply now|easy apply|applied|viewed|promoted.*|follow|following|message|show more( options)?|more|skip to .*|home|new|early applicant|actively .*|be an early applicant|register to apply|login to apply|send me jobs like this|report this job|try premium.*|retry premium.*|- ?job post|job poster|meet the hiring team|with verification|verified|your profile .*|see .* match.*)$',
  '^.* with verification$', '^.* logo$', '^.* logo for,?.*$',
  '^(full|part)[- ]?time.*$', '^(contract|internship|permanent|temporary|hybrid|remote|on-?site|work from office)$',
  '^[(]?\\d[\\d.,]*[+]?( ?(k|out of 5( stars)?|stars?|reviews?|ratings?|applicants|connections.*|followers.*|employees.*))?[)]?$',
  '^\\d+ ?(-|–|to) ?\\d+ ?(years?|yrs?).*$', '^\\d+[+]? ?(years?|yrs?).*$',
  '^(posted|openings|applicants|reposted|experience|salary|job applicants)\\b.*$', '^not disclosed$', '^[₹$€£].*$', '^.*\\b(lacs?|lakhs?|lpa)\\b.*$',
  '^\\d+ ?(h|d|w|mo|hours?|days?|weeks?|months?)( ago)?( •.*)?$',
].join('|'), 'i')
const GREETING = /^(hi|hii+|hello|hey|dear|greetings|good (morning|afternoon|evening)|respected)\b/i
const SIGN_OFF = /^(?=.*(?:thank|regard|cheers|sincerely|best))(many )?(thanks|thank you|thanks a lot|regards|cheers|sincerely|yours sincerely|best|(best|warm|kind|with) regards|with warm regards)?[\s,&]*(and|with)?\s*(best|warm|kind)?\s*(regards)?[,.!-]*$/i
const DEGREE = '(?:1st|2nd|3rd\\+?)(?: degree connection)?'

/** A line that is only a place, returned tidied up: "Hybrid - Pune, Mumbai (All Areas)" gives "Pune, Mumbai". */
function placeOf(line: string): string | undefined {
  if (line.length > 90) return undefined
  const place = line.replace(/^(hybrid|remote|on-?site)\s*[-–]\s*/i, '').replace(/\s*\(all areas\)/i, '').trim()
  const starts = place.match(CITY)?.some((c) => place.toLowerCase().startsWith(c.toLowerCase()))
  const country = /^[A-Z][\w .]+(?:, [A-Z][\w .]+)*, (?:India|United States|United Kingdom|Singapore|UAE|Germany|Canada|Australia)(?: \([\w -]+\))?$/.test(place)
  const whole = /^(india|remote)(?: \([\w -]+\))?$/i.test(place)
  // A sentence can start with a city too, so long word runs are refused.
  if (!country && !whole && !(starts && place.split(/[,/(|&-]/).every((p) => p.trim().split(/\s+/).length <= 3))) return undefined
  return place === place.toLowerCase() ? place.replace(/\b\w/g, (l) => l.toUpperCase()) : place
}

/** People named in email signatures and on LinkedIn profile lines, by the line they appear on. */
function findPeople(lines: string[]) {
  const people = new Map<number, Contact>()
  const used = new Set<number>()
  const next = (i: number) => lines.findIndex((l, n) => n > i && l)
  const add = (at: number, name: string, titleAt: number, inline = '') => {
    const title = (inline || lines[titleAt] || '').split(/\s*[|]\s*/)[0].replace(/\s+(?:at|@)\s+.*$/, '')
    const isTitle = title.length <= 70 && /\b(hr|human resources?|recruit\w*|talent|hiring|manager|lead|head|executive|director|partner|engineer|founder|consultant|specialist|associate|sourcer)\b/i.test(title)
    people.set(at, { ...emptyContact(), name, designation: isTitle ? title : '', type: /\bhr\b|human res/i.test(title) ? 'HR' : 'Recruiter' })
    used.add(at)
    if (isTitle && !inline) used.add(titleAt)
  }
  lines.forEach((line, i) => {
    if (!line) return
    const degree = new RegExp(`^(?:([A-Z].{1,49}?)\\s*)?[•·]?\\s*${DEGREE}$`).exec(line)
    if (degree) {
      let at = i
      if (!degree[1]) do at--; while (at >= 0 && !lines[at])
      const name = degree[1] ?? lines[at] ?? ''
      if (PERSON.test(name) && !people.has(at)) { add(at, name, next(i)); used.add(i) }
    } else if (SIGN_OFF.test(line)) {
      const at = next(i)
      if (at === -1) return
      const [name, ...rest] = lines[at].split(/\s*(?:[|,(]|\s[-–])\s*/)
      if (PERSON.test(name.replace(/\.$/, ''))) add(at, name.replace(/\.$/, ''), next(at), rest.filter(Boolean)[0])
    }
  })
  if (!people.size) {
    lines.forEach((line, i) => {
      const intro = /\b(?:[Tt]his is|I am|I'm|[Mm]y name is|[Mm]yself) ([A-Z][a-z]+(?: [A-Z][a-z]+)?)(?=,? (?:from|with|at|here)\b|,)/.exec(line)
      if (intro && !people.size) people.set(i, { ...emptyContact(), name: intro[1] })
    })
  }
  return { people, used }
}

/** Read the block of short lines at the top of a job page: role, company and place, in either order. */
function readHeader(lines: string[], skip: Set<number>) {
  const head: string[] = []
  for (let i = 0; i < lines.length && head.length < 14; i++) {
    const line = lines[i]
    if (split(line)?.key === 'jd') break
    if (line && !skip.has(i) && !NOISE.test(line) && line !== head[head.length - 1]) head.push(line)
  }
  if (head.slice(0, 3).some((l) => GREETING.test(l))) return undefined
  const isCompany = (l: string | undefined): l is string => !!l && l.length <= 60 && l.split(/\s+/).length <= 7 && /^[\p{Lu}\d]/u.test(l)
    && !/[:@!?#]|\.$|https?:|www\./.test(l) && !placeOf(l) && !ROLE_LINE.test(l) && !NOT_COMPANY.test(l)
  const at = head.findIndex((l) => ROLE_LINE.test(l) && !split(l))
  // "Company · Place (Hybrid)" on one line, or "Place · 3 days ago".
  const parts = head.map((l) => l.split(/\s+·\s+/))
  const location = parts.flat().map(placeOf).find(Boolean) ?? ''
  if (at === -1) {
    // Unfamiliar job title: use the place line. Job pages put "company, role, place · age"; result cards "role, company, place".
    const place = parts.findIndex((p) => placeOf(p[0]))
    const [far, near] = [head[place - 2], head[place - 1]]
    const plain = (l: string | undefined): l is string => !!l && l.length <= 80 && !/[:.!?@]/.test(l) && !placeOf(l)
    if (place >= 2 && place <= 5 && plain(far) && plain(near)) {
      const aged = parts[place].length > 1
      return { role: aged ? near : far, company: aged ? far : near, location, sure: false }
    }
  }
  const pair = parts.find((p) => p.length > 1 && isCompany(p[0]) && placeOf(p[1]))
  const beside = at === -1 ? undefined : [parts[at + 1]?.[0], parts[at - 1]?.[0]].map((l) => l?.replace(/^(?:careers|jobs) at /i, '')).find(isCompany)
  return { role: at === -1 ? '' : head[at], company: pair?.[0] ?? beside ?? '', location, sure: at !== -1 && location !== '' }
}

const PUBLIC_MAIL = /^(gmail|googlemail|yahoo|outlook|hotmail|live|rediffmail|rediff|icloud|proton|protonmail|aol|zoho|linkedin|naukri|indeed)$/i

/** The registrable part of an email domain: hr@mail.acme.co.in gives "acme". */
function companyFromEmail(email: string): string {
  const parts = email.split('@')[1].toLowerCase().split('.')
  parts.pop()
  if (parts.length > 1 && /^(co|com|org|net|ac|gov)$/.test(parts[parts.length - 1])) parts.pop()
  const name = parts.pop() ?? ''
  if (!name || PUBLIC_MAIL.test(name)) return ''
  return name.split('-').map((w) => w[0]?.toUpperCase() + w.slice(1)).join(' ')
}

export function extract(text: string): Extracted {
  const out: Extracted = {
    company_name: '', job_role: '', experience: '', location: '', expected_ctc: '', source: '', jd_url: '',
    company_website: '', linkedin_url: '', job_description: '', other_links: [], contacts: [], guessed: [],
  }
  const lines = text.replace(/\r\n?/g, '\n').split('\n').flatMap((line) => {
    // "Role: X | Location: Y" on one line becomes one line per label.
    const parts = line.split(/\s*[|•]\s*/)
    return parts.filter((p) => split(p)?.value).length > 1 ? parts : [line]
  }).map((l) => l.replace(/\*([^*]+)\*/g, '$1').trim())
  const { people, used } = findPeople(lines)
  const contacts: Contact[] = []
  const websites: string[] = []
  let current: Contact | undefined
  const contactFor = (field: 'email' | 'phone' | 'linkedin') => {
    if (!current || current[field]) contacts.push((current = emptyContact()))
    return current
  }
  const setOnce = (field: 'company_name' | 'job_role' | 'location' | 'expected_ctc', value: string) => {
    if (!out[field] && value.length <= 150) out[field] = value
  }

  // Pass 1: "Label: value" lines, plus the job description block.
  let jd: string[] | undefined
  for (let i = 0; i < lines.length; i++) {
    const person = people.get(i)
    if (person) {
      // A signature or profile line also ends a description.
      if (jd) out.job_description ||= jd.join('\n').trim()
      jd = undefined
      contacts.push((current = person))
      const phone = lines[i].match(PHONE)?.[0]
      if (phone) person.phone = phone
      continue
    }
    if (jd && SIGN_OFF.test(lines[i]) && lines[i]) continue
    const found = split(lines[i])
    if (jd) {
      // Role or location lines inside a description belong to it; contact details end it.
      if (found && ((found.key === 'stop' && jd.some(Boolean)) || /^(contact|email|phone)/.test(found.key))) {
        out.job_description ||= jd.join('\n').trim()
        jd = undefined
      } else {
        jd.push(lines[i])
        continue
      }
    }
    if (!found) continue
    let { key, value } = found
    if (key === 'stop') continue
    if (key === 'jd') {
      jd = value ? [value] : []
      continue
    }
    if (!value) {
      // Label on its own line: the value is the next non-empty line.
      const next = lines.findIndex((l, n) => n > i && l)
      if (next === -1 || split(lines[next])) continue
      if (key === 'experience' && !labelledExperience(lines[next])) continue
      value = lines[(i = next)]
    }
    if (/^\[.*\]$/.test(value)) continue
    if (key.startsWith('contact:')) {
      const name = value.replace(EMAIL, '').replace(PHONE, '').replace(URL_RE, '').split(/[,(|<]/)[0].replace(/[\s-]+$/, '')
      if (!name || name.length > 60) continue
      contacts.push((current = { ...emptyContact(), name, type: key.slice(8) }))
      const email = findEmails(value)[0]
      if (email) current.email = email
      const phone = value.match(PHONE)?.[0]
      if (phone) current.phone = phone
    } else if (key === 'experience') {
      out.experience ||= labelledExperience(value)
    } else if (key === 'designation') {
      if (current && !current.designation) current.designation = value
      else setOnce('job_role', value)
    } else if (key === 'email') {
      for (const email of findEmails(value)) contactFor('email').email = email
    } else if (key === 'phone') {
      const phone = value.match(PHONE)?.[0]
      if (phone) contactFor('phone').phone = phone
    } else if (key === 'linkedin') {
      const url = findUrls(value).find(isProfile)
      if (url) contactFor('linkedin').linkedin = url
    } else if (key === 'company_website') {
      const url = findUrls(value)[0] ?? (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(value) ? `https://${value}` : '')
      if (url) websites.push(url)
    } else {
      setOnce(key as 'company_name', value.replace(/^\*+|\*+$/g, ''))
    }
  }
  if (jd) out.job_description ||= jd.join('\n').trim()

  // Pass 2: common shapes of text copied from job sites and emails.
  const filled = lines.filter(Boolean)
  filled.forEach((line, i) => {
    const before = filled[i - 1] ?? ''
    const logo = /^(.{2,80}?) logo$/i.exec(line)
    if (logo) setOnce('company_name', logo[1])

    const linkedin = /^(.{2,80}?)\s+·\s+(?:.*\b(?:ago|applicants?|applied)\b.*)$/i.exec(line)
    if (linkedin && !/^\d/.test(linkedin[1])) {
      if (placeOf(linkedin[1])) setOnce('location', linkedin[1])
      if (before.length <= 100 && !NOISE.test(before) && placeOf(linkedin[1]) && !placeOf(before)) setOnce('job_role', before)
    }
    const naukri = /^\(?\d[\d,.]*\+? Reviews?\)?$/i.test(line)
    if (naukri) {
      const at = /^\d(\.\d)?$/.test(before) ? i - 2 : i - 1
      if (at >= 1) {
        setOnce('company_name', filled[at])
        setOnce('job_role', filled[at - 1])
      }
    }
    if (i >= 2 && /^\d+ ?(-|–|to) ?\d+ ?(years|yrs)/i.test(line) && [before, filled[i - 2]].every((l) => l.length <= 80 && !/[:.!?@]/.test(l) && !NOISE.test(l))) {
      setOnce('company_name', before)
      setOnce('job_role', filled[i - 2])
    }
    const hiring = /^([A-Z][\w&.,' -]{1,60}?) is (?:currently )?(?:hiring|looking for)(?: for)?(?: an?)? ([A-Z][^.!,]{2,70}?)(?: in ([A-Z][^.!]{2,60}?))?[.!]?$/.exec(line)
    if (hiring && !/^(we|our|my|the|this|he|she|they|who)\b/i.test(hiring[1])) {
      setOnce('company_name', hiring[1])
      setOnce('job_role', hiring[2])
      if (hiring[3]) setOnce('location', hiring[3])
    }
  })

  // Weaker hints, used only for what is still missing and flagged for checking.
  const guess = (field: Extracted['guessed'][number], value: string | undefined) => {
    if (out[field] || !value?.trim()) return
    out[field] = value.trim().replace(/[.,]+$/, '')
    out.guessed.push(field)
  }
  const header = readHeader(lines, used)
  if (header) {
    const put = header.sure ? setOnce : guess
    if (header.role) put('job_role', header.role)
    if (header.company) put('company_name', header.company)
    if (header.location) setOnce('location', header.location)
  }
  // Descriptions mention many tools and places, so look for hints outside them first.
  const outside = out.job_description ? lines.join('\n').replace(out.job_description, '') : lines.join('\n')
  guess('job_role', ROLE_PHRASE.exec(outside)?.[1])
  guess('job_role', ROLE_BEFORE.exec(outside)?.[1])
  guess('job_role', filled.slice(0, 15).find((l) => ROLE_LINE.test(l) && !split(l) && !contacts.some((c) => l.startsWith(c.designation || '\n'))))
  for (const re of COMPANY_PHRASES) {
    const name = re.exec(outside)?.[1]
    if (name && !NOT_COMPANY.test(name)) guess('company_name', name)
  }
  guess('company_name', findEmails(text).map(companyFromEmail).find(Boolean))
  const places = unique((outside.match(CITY) ?? text.match(CITY) ?? []).map((c) => c.replace(/\b\w/g, (l) => l.toUpperCase())))
  const experience = findExperience(outside) ?? findExperience(text)
  if (experience?.sure) out.experience ||= experience.value
  else guess('experience', experience?.value)
  guess('location', places.length ? places.slice(0, 3).join(', ') : /\b(?:remote|work from home|wfh)\b/i.test(text) ? 'Remote' : '')

  // Pass 3: emails, phones and links found anywhere.
  for (const email of findEmails(text)) {
    if (/^(no-?reply|do-?not-?reply|notifications?)\b/i.test(email)) continue
    if (contacts.some((c) => c.email.toLowerCase() === email.toLowerCase())) continue
    const at = text.toLowerCase().indexOf(email.toLowerCase())
    const written = /([\p{L}][\p{L}.' -]{1,50}?)\s*[<(]\s*$/u.exec(text.slice(Math.max(0, at - 60), at))?.[1].trim()
    const local = email.split('@')[0].toLowerCase()
    const target = contacts.find((c) => !c.email && c.name
      && (c.name === written || c.name.toLowerCase().split(/\s+/).some((p) => p.length > 2 && local.includes(p))))
      ?? (contacts.length === 1 && !contacts[0].email && !written ? contacts[0] : undefined)
    if (target) target.email = email
    else contacts.push({ ...emptyContact(), name: written && PERSON.test(written) ? written : '', email })
  }
  const known = new Set(contacts.map((c) => c.phone.replace(/\D/g, '')))
  const phones = unique(text.match(PHONE) ?? []).filter((p) => !known.has(p.replace(/\D/g, '')))
  if (phones.length && contacts.length <= 1) {
    if (!contacts.length) contacts.push(emptyContact())
    contacts[0].phone ||= phones[0]
  }

  for (const url of findUrls(text)) {
    const host = hostOf(url)
    if (isProfile(url)) {
      if (contacts.some((c) => c.linkedin === url)) continue
      const slug = url.toLowerCase()
      const target = contacts.find((c) => !c.linkedin && c.name
        && c.name.toLowerCase().split(/\s+/).some((p) => p.length > 2 && slug.includes(p)))
        ?? (contacts.length === 1 && !contacts[0].linkedin ? contacts[0] : undefined)
      if (target) target.linkedin = url
      else contacts.push({ ...emptyContact(), linkedin: url })
    } else if (websites.includes(url) && !out.company_website) out.company_website = url
    else if (/linkedin\.com$/i.test(host) && /\/jobs\//i.test(url) && !out.linkedin_url) out.linkedin_url = url
    else if (!/linkedin\.com$/i.test(host) && (JOB_HOST.test(host) || JOB_PATH.test(url)) && !out.jd_url) out.jd_url = url
    else out.other_links.push(url)
  }
  if (!out.company_website && websites[0]) out.company_website = websites[0]

  if (out.linkedin_url) out.source = 'LinkedIn'
  else if (/naukri\.com$/i.test(hostOf(out.jd_url))) out.source = 'Naukri'

  out.contacts = contacts.filter((c) => !isBlankContact(c))
  return out
}

/** Add newly found contacts to the ones already entered, without overwriting or duplicating. */
export function mergeContacts(existing: Contact[], found: Contact[]): Contact[] {
  const result = existing.filter((c) => !isBlankContact(c)).map((c) => ({ ...c }))
  const same = (a: string, b: string) => a.trim() !== '' && a.trim().toLowerCase() === b.trim().toLowerCase()
  for (const c of found) {
    const match = result.find((r) =>
      (c.email && findEmails(r.email).some((e) => same(e, c.email))) || same(r.linkedin, c.linkedin)
      || (same(r.name, c.name) && (!r.email || !c.email)))
    if (!match) result.push(c)
    else for (const f of ['name', 'designation', 'email', 'phone', 'linkedin'] as const) match[f] ||= c[f]
  }
  return result
}
