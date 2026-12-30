'use strict'
const byId = id => document.getElementById(id)
const text = (id, value) => { byId(id).textContent = value }
const states = { accepted: 'Przyjęte', pending: 'Oczekuje', revoked: 'Cofnięte', expired: 'Wygasło' }
const modal = document.querySelector('dialog')
const pageSize = 8
let state, action, currentPage = 0
const format = n => n.toLocaleString('pl-PL')
const code = id => '#' + String(id).padStart(4, '0')

async function request(path, input) {
  const response = await fetch('/api/' + path, input ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  } : {})
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}

function openDialog(row, accepting) {
  action = { id: row.id, accepting }
  text('persona', accepting ? 'Symulacja • odbiorca' : 'Panel lidera')
  text('action-title', accepting ? 'Dołącz do zespołu' : 'Cofnąć zaproszenie?')
  const details = [code(row.id), 'Szkoła Przykładowa', row.team, state.roles[row.role]].join(' · ')
  const date = new Date(row.expires).toLocaleString('pl-PL')
  text('detail', details + (accepting ? '. Zaproszenie ważne do ' + date + '.' : '. Odbiorca utraci możliwość potwierdzenia udziału.'))
  text('consentText', state.consentText)
  byId('agreement').hidden = !accepting
  byId('consent').checked = false
  byId('confirm').disabled = accepting
  text('confirm', accepting ? 'Przyjmij zaproszenie' : 'Cofnij zaproszenie')
  text('warning', '')
  modal.showModal()
}

function renderRows() {
  const team = byId('team').value
  const filter = byId('filter').value
  const group = state.entries.filter(item => !team || item.team === team)
  const rows = group.filter(item => !filter || item.state === filter)
  currentPage = Math.min(currentPage, Math.max(0, Math.ceil(rows.length / pageSize) - 1))
  const start = currentPage * pageSize
  const tbody = document.querySelector('tbody')
  tbody.replaceChildren()
  for (const row of rows.slice(start, start + pageSize)) {
    const tr = tbody.insertRow()
    for (const label of [code(row.id), row.team, state.roles[row.role]]) tr.insertCell().textContent = label
    const badge = document.createElement('span')
    badge.className = 'badge ' + row.state
    badge.textContent = states[row.state]
    tr.insertCell().append(badge)
    const actions = tr.insertCell()
    if (row.state === 'pending') {
      for (const [label, accepting] of [['Otwórz', true], ['Cofnij', false]]) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = label
        button.setAttribute('aria-label', label + ' zaproszenie ' + code(row.id))
        button.onclick = () => openDialog(row, accepting)
        actions.append(button)
      }
    }
  }
  document.querySelector('table').hidden = !rows.length
  byId('pagination').hidden = !rows.length
  byId('prev').disabled = currentPage === 0
  byId('next').disabled = start + pageSize >= rows.length
  text('page', `${start + 1}–${Math.min(start + pageSize, rows.length)} z ${format(rows.length)}`)
  if (state.entries.length) {
    const count = group.filter(item => item.state === 'accepted').length
    text('help', `Potwierdzenia w grupie: ${count} z ${format(group.length)}. ` +
      (rows.length ? 'Wybierz „Otwórz”, aby przejść do roli odbiorcy.' : 'Brak zaproszeń o wybranym statusie.'))
  }
}

async function refresh() {
  state = await request('state')
  const { entries, counts, lastImport } = state
  for (const [key, value] of Object.entries(counts)) text(key, format(value))
  const teams = new Set(entries.map(entry => entry.team))
  const unready = new Set(entries.filter(entry => entry.state !== 'accepted').map(entry => entry.team))
  text('ready', (teams.size - unready.size) + ' / 100')
  text('summary', entries.length ? `${counts.accepted} z ${format(entries.length)} osób potwierdziło udział. Gotowy zespół wymaga zgody każdej osoby.` :
    'Zespół będzie gotowy po potwierdzeniu udziału przez wszystkie 25 osób.')
  byId('meter').value = counts.accepted
  if (lastImport) {
    text('time', `Ostatni import • ${lastImport.elapsedMs} ms · Dodano ${format(lastImport.created)} · Duplikaty ${format(lastImport.duplicates)}`)
    text('prepare', 'Sprawdź ponownie ten sam plik')
  }
  byId('prepare').disabled = false
  if (byId('team').options.length === 1) {
    for (const team of teams) byId('team').add(new Option(team, team))
  }
  renderRows()
}

byId('prepare').onclick = async () => {
  byId('prepare').disabled = true
  text('notice', 'Trwa przygotowywanie zaproszeń…')
  try {
    const { created } = await request('prepare', { authorized: true })
    await refresh()
    text('notice', created ? 'Przygotowano osobne zaproszenia. Teraz każdy odbiorca może sam potwierdzić udział.' :
      'Wszystkie adresy były już na liście. Poprzednie decyzje zachowano.')
  } catch {
    text('notice', 'Nie udało się odświeżyć importu. Ponowne użycie pliku nie utworzy duplikatów.')
    byId('prepare').disabled = false
  }
}
byId('team').onchange = byId('filter').onchange = () => { currentPage = 0; renderRows() }
byId('prev').onclick = () => { currentPage--; renderRows() }
byId('next').onclick = () => { currentPage++; renderRows() }
byId('consent').onchange = () => { byId('confirm').disabled = !byId('consent').checked }
byId('cancel').onclick = () => modal.close()
byId('confirm').onclick = async () => {
  const { id, accepting } = action
  byId('confirm').disabled = true
  try {
    await request(accepting ? 'confirm' : 'revoke', { id, consent: byId('consent').checked })
    modal.close()
    text('notice', code(id) + (accepting ? ' · Potwierdzono udział.' : ' · Cofnięto zaproszenie.'))
    await refresh()
  } catch {
    text(modal.open ? 'warning' : 'notice', 'Nie można potwierdzić aktualnego stanu. Odśwież stronę.')
  }
}
refresh().catch(() => text('notice', 'Nie udało się połączyć z serwerem lokalnym.'))
