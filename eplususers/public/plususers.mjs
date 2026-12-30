import { capacity, maxBytes, records, InputError, validEmail, validPhone } from './contacts.mjs'

import { ledStudio } from './led.mjs'

// No personal data leaves the demo. The same component runs in the
// article, the standalone file and the local dashboard. Only static HTML is parsed.
class PlusUsers extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    const root = this.attachShadow({ mode: 'open' })
    const textureText = text => [...text].map((ch, i) =>
      '<span class="letter l-' + ch + (ch === 'S' && i === text.length - 1 ? ' last-s' : '') + '">' + ch + '</span>'
    ).join('')
    const cross = '<span class="cross"><i></i><b></b></span>'
    root.innerHTML = `
      <section class="launch">
        <div><b>+users</b><span>Jeden formularz dla całej grupy</span></div>
        <button id="launch" aria-haspopup="dialog">Otwórz formularz +users <span aria-hidden="true">→</span></button>
      </section>
      <dialog aria-labelledby="title" aria-describedby="privacy">
        <div class="switcher" role="group" aria-label="Motyw strony">
          <button id="modern" type="button" aria-pressed="true">Nowy</button>
          <button id="classic" type="button" aria-pressed="false">Stary</button>
          <button id="led" type="button" aria-pressed="false">LED 3D</button>
        </div>
        <button id="history" type="button" aria-controls="archive" aria-expanded="false">Historia</button>
        <button id="close" aria-label="Zamknij formularz" type="button">×</button>
        <section id="archive" aria-label="Historia projektu" hidden>
          <div class="archive-cover" aria-label="EPLUSUSER, rekonstrukcja typograficzna">
            <div class="cover-letters" aria-hidden="true">${textureText('EPLUSUSER')}</div>
          </div>
          <div class="archive-text">
            <div class="overline">terraforming_planet &nbsp; / &nbsp; <time datetime="2023-03-12">12 marca 2023</time></div>
            <h2 tabindex="-1" id="archive-title">Od EPLUSUSER do +users</h2>
            <p>Na zrzucie z Instagrama widać napis EPLUSUSER i opis „Wieloosobowa rejestracja użytkowników”. Autor wspomina, że obie grafiki narysował w GIMP-ie, a kod pierwszej strony napisał sam, bez pomocy AI.</p>
            <p>Na białym projekcie widać znak plus nad napisem USERS, cztery pary pól i małe kolorowe kwadraty. W lipcu 2024 r. opis +users pojawił się też w repozytorium ChatGpu.</p>
            <p>Stary motyw odtwarza ten układ w HTML i CSS. W tej wersji dwa wiersze służą do wpisania dwóch osób. Baner i litery to współczesne rekonstrukcje. Pierwotnego pliku HTML nie udało się dotąd odnaleźć.</p>
            <details id="source"><summary>Zobacz archiwalny rysunek +USERS</summary>
              <img id="evidence" width="576" height="325" alt="Zachowany na zrzucie ekranu projekt z czterema parami pól">
              <p>Fragment zrzutu repozytorium Terraforming-Planet. <a href="https://github.com/user-attachments/assets/67fbe3db-515d-4576-ab0d-1536004077e3" target="_blank" rel="noreferrer">Otwórz grafikę na GitHubie ↗</a></p>
            </details>
            <details id="load-art">
              <summary>Pokaż własne pliki z GIMP-a</summary>
              <p>Wybierz plik PNG, JPG lub WebP do 16 MB. Obrazy zostają w tej karcie do odświeżenia. Wczytanie nie zmienia oryginału.</p>
              <div class="art-inputs">
                <label>Projekt +USERS na białym tle<input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp"></label>
                <label>Baner EPLUSUSER lub zrzut wpisu<input type="file" id="cover-file" accept="image/png,image/jpeg,image/webp"></label>
              </div>
              <p id="art-status" role="status"></p>
              <button id="remove-art" type="button" hidden>Usuń wczytane obrazy</button>
            </details>
            <button id="return" class="primary" type="button">Wróć do formularza →</button>
          </div>
        </section>
        <div class="shell">
          <section id="led-studio" aria-label="Studio liter 3D" hidden>
            <div class="studio-top"><b>+USERS</b> <span>Studio liter 3D</span></div>
            <div class="studio-main">
              <div class="visual">
                <div id="display" role="group">
                  <video id="weather" loop muted playsinline disablepictureinpicture aria-hidden="true"></video>
                  <img id="poster" alt="+USERS nad krajobrazem">
                  <canvas id="letters" width="1280" height="720" hidden></canvas>
                  <canvas id="elements" width="1280" height="720" aria-hidden="true"></canvas>
                  <div id="flat" hidden aria-hidden="true"></div>
                  <div class="screen-controls"><button id="screen-pause" aria-label="Odtwórz lub zatrzymaj animację">Ⅱ / ▶</button><button id="screen-exit">Wróć</button></div>
                </div>
                <div class="player">
                  <span><b id="selected-letter"></b><strong id="led-caption"></strong></span>
                  <button id="pause">Ⅱ Pauza</button><button id="cinema">Pełny ekran</button>
                </div>
              </div>
              <div class="editor">
                <div class="overline">+users &nbsp; / &nbsp; 129 modeli</div>
                <h3>Litery i żywioły</h3>
                <p>Co trzy sekundy kolejny znak pokazuje krajobraz, a poprzedni odzyskuje swoją fakturę.</p>
                <div id="scene" role="group" aria-label="Pogoda"></div>
                <label for="inscription">Twój napis</label>
                <div class="input-box"><input id="inscription" autocomplete="off" spellcheck="false" maxlength="14" placeholder="+USERS" aria-describedby="letter-hint"><button id="original" type="button">Logo</button></div>
                <small id="letter-hint">Do 14 znaków z alfabetu poniżej.</small>
                <div class="options"><button id="shuffle">Losuj znak</button><button id="alphabet" aria-expanded="false" aria-controls="character-grid">Alfabet ↓</button></div>
                <div class="moments">
                  <button id="drops" type="button">Krople i parasolka</button>
                  <button id="effects" aria-pressed="true" type="button">Efekty włączone</button>
                </div>
                <p id="led-status" role="status"></p>
                <p id="video-warning" hidden>Nie udało się wczytać krajobrazów. Sprawdź dostęp do pliku weather.mp4.</p>
              </div>
            </div>
            <div id="character-grid" hidden></div>
            <div class="downloads">
              <span>Pobierz</span>
              <a data-model="Plususers-Zywioly-HD.mp4" download>Film HD · 12 s</a>
              <a data-model="plus-users.glb" download>Logo GLB</a>
              <a data-model="alphabet.glb" download>Alfabet GLB</a>
              <a data-model="glyphs.zip" download>129 modeli w ZIP</a>
            </div>
          </section>
          <div class="side">
            <div class="brand"><span>+</span>users</div>
            <div class="pass" aria-hidden="true">
              <div class="overline">ChatGPU &nbsp; / &nbsp; Grupa</div>
              <strong id="amount">0</strong>
              <div id="unit">biletów</div>
              <div class="tear"></div>
              <div class="stripes"></div>
              <div class="serial">DEMO &nbsp; · &nbsp; +USERS</div>
            </div>
            <p id="privacy">Symulacja lokalna. Używaj fikcyjnych danych. Bez wysyłki, rezerwacji i płatności.</p>
          </div>
          <div class="panel">
            <div class="old-head">
              <div class="classic-logo" role="img" aria-label="+ USERS">
                <div class="type-logo" aria-hidden="true">${cross}<div class="word">${textureText('USERS')}</div></div>
              </div>
              <span class="credit">Rekonstrukcja HTML · według projektu autora</span>
            </div>
            <div class="overline" id="step">01 &nbsp; / &nbsp; Organizator</div>
            <h2 id="title" tabindex="-1">Rejestracja grupowa</h2>
            <div id="edit">
              <div class="purpose">
                <label for="kind">Rodzaj grupy</label>
                <select id="kind">
                  <option value="festival">Festiwal</option>
                  <option>Firma</option><option>Firma programistyczna</option>
                  <option>Organizacja</option><option>Wycieczka prywatna</option>
                  <option>Wyjazd firmowy</option><option>Szkoła</option><option>Turniej</option>
                </select>
              </div>
              <form id="person" autocomplete="off" novalidate>
                <div class="fields" id="row-one" role="group" aria-label="Pierwsza osoba">
                  <label>Imię<input id="first" required maxlength="119" placeholder="Anna" dir="auto"></label>
                  <label>Nazwisko<input id="last" required maxlength="119" placeholder="Nowak" dir="auto"></label>
                  <label>E-mail<input id="email" type="email" required maxlength="254" placeholder="anna@example.test"></label>
                  <label>Telefon <small>(opcjonalnie)</small><input id="phone" type="tel" maxlength="32" placeholder="+48 000 000 000"></label>
                </div>
                <div class="fields" id="row-two" role="group" aria-label="Druga osoba" hidden>
                  <label><span>Imię drugiej osoby</span><input id="first2" maxlength="119" placeholder="Jan" dir="auto"></label>
                  <label><span>Nazwisko drugiej osoby</span><input id="last2" maxlength="119" placeholder="Lis" dir="auto"></label>
                  <label><span>E-mail drugiej osoby</span><input id="email2" type="email" maxlength="254" placeholder="jan@example.test"></label>
                  <label><span>Telefon drugiej osoby (opcjonalnie)</span><input id="phone2" type="tel" maxlength="32" placeholder="+48 000 000 000"></label>
                </div>
                <div class="chips" aria-hidden="true">${[1,2,3,4].map(n=>'<span>'+ '<i></i>'.repeat(n) +'</span>').join('')}</div>
                <div class="actions">
                  <button id="add" type="submit">+ Dodaj osobę</button>
                  <input type="file" id="file" accept=".csv,text/csv" hidden>
                  <button type="button" id="upload">Wczytaj CSV</button>
                  <button type="button" class="text" id="sample">Wstaw 100 osób</button>
                </div>
              </form>
              <div id="error" role="alert"></div>
              <div class="line">
                <h3>Lista uczestników <span id="count" aria-live="polite">0</span></h3>
                <button class="text" id="clear" hidden>Wyczyść</button>
              </div>
              <p id="empty">Dodaj osobę lub wczytaj plik CSV z kolumnami <strong>imię, nazwisko, email</strong> i opcjonalnie <strong>telefon</strong>.</p>
              <ul id="list" aria-label="Uczestnicy" hidden></ul>
              <button id="prepare" class="primary">Przygotuj zamówienie →</button>
            </div>
            <div id="review" hidden>
              <p id="summary" role="status"></p>
              <progress value="0" id="progress" aria-label="Liczba potwierdzeń"></progress>
              <label>Podgląd skrzynki uczestnika<select id="recipient"></select></label>
              <section class="mail">
                <div class="overline" id="subject"></div>
                <h3 id="greeting"></h3>
                <p id="body"></p>
                <button class="primary" id="finish">Dokończ rejestrację →</button>
                <form id="checkin" hidden autocomplete="off">
                  <label>Jak podpisać identyfikator?<input id="badge" maxlength="120" required dir="auto"></label>
                  <label class="consent"><input type="checkbox" id="consent" required>Dane są poprawne. Potwierdzam udział w symulacji.</label>
                  <button class="primary">Potwierdź udział</button>
                </form>
              </section>
              <div class="actions">
                <button id="back">← Wróć do listy</button>
                <button id="next">Następna osoba →</button>
              </div>
            </div>
          </div>
          <span class="corner" aria-hidden="true">${cross}</span>
        </div>
      </dialog>`
    const inline = document.getElementById('plus-style')
    if (inline) root.prepend(inline.content.cloneNode(true))
    else {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = '/plususers.css'
      root.prepend(link)
    }

    const get = id => root.getElementById(id)
    const dialog = root.querySelector('dialog')
    const rows = ['', '2'].map(suffix => ['first', 'last', 'email', 'phone'].map(id => get(id + suffix)))
    const inputs = rows.flat()
    const nonempty = row => row.some(el => el.value.trim())
    const asset = name => {
      if (typeof embeddedAsset === 'function') return embeddedAsset(name)
      const dir=name.endsWith('.glb')||name.endsWith('.zip')?'type3d/':'public/'
      return inline?'../eplususers/'+dir+name:'/'+name
    }
    get('source').ontoggle=()=>{if(get('source').open)get('evidence').src=asset('plususers-archiwum.png')}
    get('alphabet').onclick=()=>{
      get('character-grid').hidden=!get('character-grid').hidden
      get('alphabet').setAttribute('aria-expanded',String(!get('character-grid').hidden))
      get('alphabet').textContent=get('character-grid').hidden?'Alfabet ↓':'Zwiń ↑'
    }
    let studio
    function theme(old, led=false) {
      this.dataset.theme = led ? 'led' : old ? 'old' : 'new'
      get('led-studio').hidden=!led
      get('led').setAttribute('aria-pressed', String(led))
      if(led) studio??=ledStudio(root,asset)
      studio?.(led && dialog.open && !dialog.classList.contains('reviewing'))
      get('modern').setAttribute('aria-pressed', String(!old && !led))
      get('classic').setAttribute('aria-pressed', String(old))
      get('row-two').hidden = !old && !led && !nonempty(rows[1])
      get('add').textContent = old || led || nonempty(rows[1]) ? '+ Dodaj do listy' : '+ Dodaj osobę'
      if (this.hasAttribute('autostart')) document.documentElement.dataset.theme = this.dataset.theme
      dialog.scrollTop = 0
    }
    const setTheme = theme.bind(this)
    get('modern').onclick = () => setTheme(false)
    get('classic').onclick = () => setTheme(true)
    get('led').onclick = () => setTheme(false,true)
    const chosen = ({'#stary':'old','#nowy':'new','#led':'led'})[location.hash] || this.dataset.theme
    setTheme(chosen==='old',chosen==='led')
    const syncPlayer = () => studio?.(this.dataset.theme==='led' && dialog.open && get('archive').hidden && !dialog.classList.contains('reviewing'))
    this.syncPlayer = syncPlayer

    const history = open => {
      get('archive').hidden = !open
      syncPlayer()
      root.querySelector('.shell').hidden = open
      root.querySelector('.switcher').hidden = open
      get('history').setAttribute('aria-expanded', String(open))
      get('history').textContent = open ? '← Formularz' : 'Historia'
      dialog.setAttribute('aria-labelledby', open ? 'archive-title' : 'title')
      dialog.scrollTop = 0
      get(open ? 'archive-title' : 'history').focus({preventScroll:true})
    }
    get('history').onclick = () => history(get('archive').hidden)
    get('return').onclick = () => history(false)

    // Local files are only displayed by the browser. No conversion or upload.
    const logo = root.querySelector('.classic-logo')
    const cover = root.querySelector('.archive-cover')
    const restore = container => {
      const previous = container.querySelector('img')
      if (previous) {
        URL.revokeObjectURL(previous.src)
        previous.remove()
      }
      container.classList.remove('has-file', 'full-design', 'phone-shot')
    }
    for (const [field, container] of [['logo-file',logo],['cover-file',cover]]) {
      get(field).onchange = async event => {
        const file = event.target.files[0]
        if (!file) return
        event.target.value = ''
        if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 16*1024*1024) {
          get('art-status').textContent = 'Wybierz PNG, JPG lub WebP do 16 MB.'
          return
        }
        const image = new Image()
        image.alt = container === logo ? '+USERS' : 'EPLUSUSER'
        image.src = URL.createObjectURL(file)
        try { await image.decode() }
        catch {
          URL.revokeObjectURL(image.src)
          get('art-status').textContent = 'Przeglądarka nie odczytała obrazu.'
          return
        }
        restore(container)
        const ratio = image.naturalWidth / image.naturalHeight
        container.classList.toggle('full-design', container === logo && Math.abs(ratio - 16/9) < .03)
        container.classList.toggle('phone-shot', container === cover && Math.abs(ratio - 916/2048) < .02)
        container.classList.add('has-file')
        container.append(image)
        get('remove-art').hidden = false
        get('art-status').textContent = container === logo ? 'Projekt wczytany. Wróć do formularza i wybierz Stary.' : 'Baner wczytany. Zobacz go u góry.'
      }
    }
    get('remove-art').onclick = () => {
      restore(logo)
      restore(cover)
      get('art-status').textContent = 'Przywrócono rekonstrukcję.'
      get('remove-art').hidden = true
    }
    const people = new Map()
    const labels = new Intl.PluralRules('pl')
    const tickets = () => get('kind').value === 'festival'
    const context = () => get('kind').selectedOptions[0].textContent
    function quantity() {
      const forms = tickets() ? ['bilet', 'bilety', 'biletów'] : ['zaproszenie', 'zaproszenia', 'zaproszeń']
      return forms[['one', 'few', 'many'].indexOf(labels.select(people.size))]
    }
    const given = () => rows.some(nonempty)
    function fail(message, field) {
      get('error').textContent = message
      if (field) {
        field.setAttribute('aria-invalid', 'true')
        field.focus()
      }
    }
    function clearError() {
      get('error').textContent = ''
      inputs.forEach(el => el.removeAttribute('aria-invalid'))
    }
    function count() {
      const n = people.size
      get('amount').textContent = get('count').textContent = n
      get('unit').textContent = quantity()
      get('empty').hidden = n > 0
      get('clear').hidden = get('list').hidden = n === 0
      get('sample').disabled = n > 0 || given()
      const action = tickets() ? 'Przygotuj zamówienie' : 'Przygotuj zaproszenia'
      get('prepare').textContent = action + (n && !given() ? ' · ' + n + ' ' + quantity() : '') + ' →'
    }
    function row(person) {
      const item = document.createElement('li')
      const details = document.createElement('div')
      const email = document.createElement('small')
      email.textContent = person.email
      const status = document.createElement('small')
      status.className = 'accepted'
      status.textContent = 'Udział potwierdzony'
      status.hidden = true
      details.append(person.name, email, status)
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.setAttribute('aria-label', 'Usuń osobę ' + person.name)
      remove.textContent = '×'
      remove.onclick = () => {
        const target = item.nextElementSibling || item.previousElementSibling
        people.delete(person.email)
        item.remove()
        clearError()
        count()
        const focusTarget = target?.querySelector('button') || get('first')
        focusTarget.focus()
      }
      item.append(details, remove)
      return item
    }
    function insert(batch) {
      clearError()
      if (batch.length + people.size > capacity) {
        fail('Lista może mieć do 2500 osób.')
        return false
      }
      const seen = new Set(people.keys())
      for (const p of batch) {
        if (seen.has(p.email)) {
          fail('Powtórzony adres e-mail. Lista pozostała bez zmian.', batch.length === 1 && given() ? get('email') : null)
          return false
        }
        seen.add(p.email)
      }
      const fragment = document.createDocumentFragment()
      for (const p of batch) {
        people.set(p.email, p)
        fragment.append(row(p))
      }
      get('list').append(fragment)
      count()
      return true
    }
    function addPerson() {
      clearError()
      const batch = []
      for (const fields of rows) {
        if (!nonempty(fields)) continue
        const [first, last, address, phone] = fields.map(el => el.value.trim())
        const email = address.toLowerCase()
        if (!/^\p{L}/u.test(first)) return fail('Wpisz imię.', fields[0])
        if (!/^\p{L}/u.test(last)) return fail('Wpisz nazwisko.', fields[1])
        const name = first + ' ' + last
        if (name.length > 120) return fail('Imię i nazwisko ze spacją mogą mieć razem do 120 znaków.', fields[1])
        if (!validEmail(email)) return fail('Podaj prawidłowy adres e-mail.', fields[2])
        if (phone && !validPhone(phone)) return fail('Podaj od 7 do 15 cyfr lub zostaw pole telefonu puste.', fields[3])
        if (people.has(email) || batch.some(p => p.email === email))
          return fail('Powtórzony adres e-mail. Lista pozostała bez zmian.', fields[2])
        batch.push({ name, email, phone })
      }
      if (!batch.length) return fail('Wpisz imię.', get('first'))
      if (!insert(batch)) return false
      get('person').reset()
      if (get('modern').getAttribute('aria-pressed') === 'true') {
        get('row-two').hidden = true
        get('add').textContent = '+ Dodaj osobę'
      }
      get('list').scrollTop = get('list').scrollHeight
      return true
    }
    get('person').oninput = () => { clearError(); count() }
    get('person').onsubmit = e => {
      e.preventDefault()
      if (addPerson()) get('first').focus()
    }
    get('sample').onclick = () => {
      const first = ['Anna', 'Jan', 'Zofia', 'Igor', 'Agata', 'Oskar', 'Helena', 'Adam', 'Nina', 'Hubert']
      const last = ['Nowak', 'Lis', 'Wójcik', 'Wilk', 'Zając', 'Kot', 'Kruk', 'Maj', 'Krawiec', 'Kowal']
      insert(Array.from({ length: 100 }, (_, i) => ({
        name: first[i % 10] + ' ' + last[Math.floor(i / 10)],
        email: 'osoba' + (i + 1) + '@example.test'
      })))
    }
    get('upload').onclick = () => get('file').click()
    get('file').onchange = async e => {
      const file = e.target.files[0]
      e.target.value = ''
      if (!file) return
      if (file.size > maxBytes) return fail('Wybierz plik CSV do 2 MB.')
      get('upload').disabled = get('prepare').disabled = true
      try {
        const batch = records(await file.text())
        if (!batch[0].firstname) return fail('Użyj osobnych kolumn imię, nazwisko, email i opcjonalnie telefon.')
        insert(batch)
      } catch (error) {
        fail(error instanceof InputError ? error.message : 'Nie udało się odczytać pliku CSV.')
      } finally {
        get('upload').disabled = get('prepare').disabled = false
      }
    }
    get('clear').onclick = () => {
      if (!window.confirm('Usunąć całą listę i potwierdzenia z tej symulacji?')) return
      people.clear()
      get('list').replaceChildren()
      get('person').reset()
      setTheme(this.dataset.theme === 'old',this.dataset.theme==='led')
      clearError()
      count()
      get('first').focus()
    }
    get('kind').onchange = () => {
      // A decision for one group cannot carry over to a different invitation.
      for (const person of people.values()) delete person.badge
      get('list').querySelectorAll('.accepted').forEach(el => { el.hidden = true })
      count()
    }

    const recipient = get('recipient')
    function participantLabel(person, index) {
      return (index + 1) + '. ' + person.email + (person.badge ? ' (potwierdzono)' : '')
    }
    function showMessage() {
      const person = people.get(recipient.value)
      const n = people.size
      const confirmed = [...people.values()].filter(p => p.badge).length
      get('summary').textContent = context() + ' · ' + n + ' ' + quantity() +
        '. Potwierdzenia ' + confirmed + ' z ' + n + '. Pozostało ' + (n - confirmed) + '.'
      get('progress').max = n
      get('progress').value = confirmed
      get('subject').textContent = person.badge
        ? (tickets() ? 'Bilet imienny · przykład' : 'Potwierdzenie · przykład')
        : 'E-mail · zaproszenie'
      get('greeting').textContent = person.badge || person.name
      get('body').textContent = person.badge
        ? 'Udział potwierdzony. Ta wiadomość jest przeznaczona dla ' + person.email + '.'
        : (tickets() ? 'Twoje zgłoszenie na festiwal jest gotowe.' : 'Masz zaproszenie do grupy „' + context() + '”.') +
          ' Sprawdź dane i dokończ rejestrację dla adresu ' + person.email + '.'
      get('finish').hidden = Boolean(person.badge)
      get('next').disabled = n < 2
      get('checkin').hidden = true
      get('badge').setCustomValidity('')
      get('badge').value = person.name
      get('consent').checked = false
    }
    function switchView(review) {
      dialog.classList.toggle('reviewing',review)
      syncPlayer()
      get('edit').hidden = review
      get('review').hidden = !review
      get('step').textContent = review ? '02  /  Uczestnik' : '01  /  Organizator'
      get('title').textContent = review ? 'Osobne wiadomości' : 'Rejestracja grupowa'
      dialog.scrollTop = 0
      get('title').focus({ preventScroll: true })
    }
    get('prepare').onclick = () => {
      if ((given() || !people.size) && !addPerson()) return
      clearError()
      recipient.replaceChildren()
      let i = 0
      const options = document.createDocumentFragment()
      for (const person of people.values()) options.append(new Option(participantLabel(person, i++), person.email))
      recipient.append(options)
      showMessage()
      switchView(true)
    }
    recipient.onchange = showMessage
    get('next').onclick = () => {
      recipient.selectedIndex = (recipient.selectedIndex + 1) % people.size
      showMessage()
    }
    get('finish').onclick = () => {
      get('finish').hidden = true
      get('checkin').hidden = false
      get('badge').focus()
    }
    get('badge').oninput = e => e.target.setCustomValidity('')
    get('checkin').onsubmit = e => {
      e.preventDefault()
      const badge = get('badge').value.trim()
      if (!badge) {
        get('badge').setCustomValidity('Wpisz imię i nazwisko lub podpis.')
        get('badge').reportValidity()
        return
      }
      const person = people.get(recipient.value)
      const index = recipient.selectedIndex
      person.badge = badge
      recipient.options[index].textContent = participantLabel(person, index)
      get('list').children[index].querySelector('.accepted').hidden = false
      showMessage()
      recipient.focus()
    }
    get('back').onclick = () => {
      recipient.replaceChildren()
      for (const id of ['body', 'greeting', 'summary']) get(id).textContent = ''
      get('checkin').reset()
      switchView(false)
    }
    get('launch').onclick = () => this.open()
    get('close').onclick = () => dialog.close()
    dialog.oncancel = event => {
      if (!get('archive').hidden) {
        event.preventDefault()
        history(false)
      }
    }
    dialog.onclose = () => { if (!get('archive').hidden) history(false); syncPlayer() }
    count()
    if (this.hasAttribute('autostart') || location.hash === '#plususers') this.open()
  }
  open() {
    const root = this.shadowRoot
    root.querySelector('dialog').showModal()
    root.getElementById('title').focus({preventScroll:true})
    this.syncPlayer()
  }
}
customElements.define('plus-users', PlusUsers)
