export const capacity = 2500
export const maxBytes = 2 * 1024 * 1024
export const roles = { student: 'Uczeń', teacher: 'Nauczyciel', staff: 'Pracownik', leader: 'Lider', member: 'Członek' }
export class InputError extends Error {}

// Accept UTF-8 CSV with a header and one record per line. Never echo field values.
function fields(line, separator, row) {
  const values = []
  let value = '', quoted = false, closed = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quoted) {
      if (c !== '"') value += c
      else if (line[i + 1] === '"') { value += '"'; i++ }
      else { quoted = false; closed = true }
    } else if (c === separator) {
      values.push(value.trim())
      value = ''
      closed = false
    } else if (c === '"' && !value && !closed) quoted = true
    else if (closed || c === '"') throw new InputError(`Nieprawidłowy cudzysłów w wierszu ${row}.`)
    else value += c
  }
  if (quoted) throw new InputError(`Niedomknięty cudzysłów w wierszu ${row}.`)
  values.push(value.trim())
  return values
}

export function validEmail(address) {
  if (typeof address !== 'string' || address.length > 254) return false
  const [local, domain, extra] = address.split('@')
  if (!local || !domain || extra !== undefined || local.length > 64) return false
  if (!/^[a-z0-9_+.'-]+$/.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false
  const labels = domain.split('.')
  return labels.length > 1 && /^[a-z]{2,63}$/.test(labels.at(-1)) &&
    labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
}

const columnAliases = new Map([
  ['imię', 'firstname'], ['imie', 'firstname'], ['nazwisko', 'lastname'], ['telefon', 'phone'], ['e-mail', 'email']
])

export function validPhone(value) {
  // Keep leading zeroes and formatting. No country or identity is inferred.
  return typeof value === 'string' && value.length <= 32 && /^\+?\d+(?:[ -]\d+)*$/.test(value) &&
    /^\+?\d{7,15}$/.test(value.replace(/[ -]/g, ''))
}

export function records(csv) {
  if (typeof csv !== 'string' || csv.length > maxBytes || new TextEncoder().encode(csv).byteLength > maxBytes) throw new InputError('Limit pliku wynosi 2 MB.')
  const lines = csv.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/)
  const header = lines.shift()
  const separator = header.includes(';') ? ';' : ','
  const keys = fields(header, separator, 1).map(field => {
    const key = field.normalize('NFC').toLowerCase()
    return columnAliases.get(key) ?? key
  })
  const split = keys.includes('firstname')
  const expected = split ? ['firstname', 'lastname', 'email', 'phone'] : ['name', 'email', 'role', 'school', 'group']
  const sizes = split ? [3, 4] : [2, 4, 5]
  if (!sizes.includes(keys.length) || !expected.slice(0, keys.length).every(key => keys.includes(key)))
    throw new InputError('Sprawdź nagłówki CSV. Użyj formatu imię,nazwisko,email z opcjonalnym telefonem lub formatu szkolnego.')
  if (!lines.length || lines.length > capacity) throw new InputError('Wybierz od 1 do 2500 rekordów.')
  return lines.map((line, index) => {
    const row = index + 2
    const values = fields(line, separator, row)
    const record = Object.fromEntries(keys.map((key, i) => [key, values[i]]))
    const { firstname, lastname, phone, group = '' } = record
    const name = split ? `${firstname} ${lastname}` : record.name
    const role = split ? 'member' : record.role ?? 'student'
    const school = split ? '' : record.school ?? 'Szkoła'
    const email = record.email?.toLowerCase()
    if (values.length !== keys.length ||
        (split && (![firstname, lastname].every(value => value && /^\p{L}/u.test(value)) || (phone && !validPhone(phone)))) ||
        !name || name.length > 120 || !/\p{L}/u.test(name) ||
        !email || !validEmail(email) || !Object.hasOwn(roles, role) || (!split && !school) || school.length > 160 ||
        group.length > 100 || /[\p{Cc}\uFFFD]/u.test(line)) throw new InputError(`Nieprawidłowe dane w wierszu ${row}.`)
    return { name, email, role, school, group, firstname, lastname, phone }
  })
}

// Drafts from photos and text files can have gaps. Keep the original line numbers
// so the editor can repair one row without changing any other lines.
export function reviewContacts(text, existing = new Set()) {
  const batch = []
  const problem = (message, line, complete) => ({ batch, message, line, complete })
  if (text.length > maxBytes || new TextEncoder().encode(text).byteLength > maxBytes)
    return problem('Lista może mieć do 2 MB.')
  const lines = text.split(/\r\n?|\n/)
  const seen = new Set(existing.keys())
  let header, delimiter, started = false
  for (let i = 0; i < lines.length; i++) {
    const line = i + 1
    if (!lines[i].trim()) continue
    if (batch.length >= capacity) return problem('Lista może mieć do ' + capacity + ' osób.', line)
    if (lines[i].length > 1024 || /[\p{Cc}\uFFFD]/u.test(lines[i].replaceAll('\t', '')))
      return problem('Sprawdź długość wiersza i kodowanie UTF-8.', line)
    // Never strip a numeric prefix from a CSV field, e.g. 12.anna@example.test.
    const raw = header ? lines[i] : lines[i].trim().replace(/^(?:\(?\d+\s*[.):;,|–-]|\d+(?=\s)|[•·*-])\s*/u, '')
    const sep = delimiter || raw.match(/[;,|\t]/)?.[0]
    let parts
    try {
      parts = sep ? fields(raw, sep, line) : raw.split(/\s+/)
    } catch (error) { return problem(error.message, line) }
    if (!started) {
      started = true
      const keys = parts.map(part => part.toLowerCase()).map(key => columnAliases.get(key) ?? key)
      if (keys.includes('firstname') && keys.includes('lastname')) {
        if (new Set(keys).size !== keys.length || keys.some(key => !['firstname','lastname','email','phone'].includes(key)))
          return problem('Sprawdź nagłówki. Użyj pól imię, nazwisko, email i telefon.', line)
        if (sep) {
          delimiter = sep
          // A list of names can be completed in place, one email at a time.
          header = keys.includes('email') ? keys : [...keys, 'email']
        }
        continue
      }
    }
    let first, last, address, phone, complete
    if (header) {
      if (parts.length > header.length) return problem('Za dużo kolumn.', line)
      ;[first,last,address,phone] = ['firstname','lastname','email','phone'].map(k => parts[header.indexOf(k)])
      complete = mail => {
        parts[header.indexOf('email')] = mail
        return parts.map(p => p.includes(delimiter) || p.includes('"') ? '"' + p.replaceAll('"','""') + '"' : p).join(delimiter)
      }
    } else {
      // The first two tokens are the minimum name. A phone may span several tokens.
      const words = parts.join(' ').trim().split(/\s+/)
      const boundary = words.findIndex(w => /[@\d+]/.test(w))
      const names = boundary < 0 ? words : words.slice(0, boundary)
      const rest = words.slice(names.length)
      first = names.shift()
      last = names.join(' ')
      if (rest[0]?.includes('@')) address = rest.shift()
      phone = rest.join(' ')
      complete = mail => [first,last,mail,phone].filter(Boolean).join(' ')
    }
    const name = first + ' ' + last
    if (!first || !last || name.length > 120 || ![first,last].every(p => /^\p{L}[\p{L}\p{M}’ʼ'. -]*$/u.test(p)))
      return problem('Sprawdź imię i nazwisko.', line)
    const email = address?.toLowerCase()
    if (!email) return problem('Brakuje adresu e-mail.', line, complete)
    if (!validEmail(email)) return problem('Popraw adres e-mail.', line)
    if (phone && !validPhone(phone)) return problem('Popraw telefon lub usuń numer.', line)
    if (seen.has(email)) return problem('Powtórzony adres e-mail.', line)
    seen.add(email)
    batch.push({ name, firstname: first, lastname: last, email, phone: phone || '' })
  }
  return batch.length ? { batch } : problem('Wpisz co najmniej jedną osobę.')
}
