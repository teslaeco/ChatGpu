import { createGroups } from './groups.mjs'
import { capacity, maxBytes, records, reviewContacts, InputError, validEmail, validPhone } from './contacts.mjs'
import { scanList } from './scan.mjs'

import { ledStudio } from './led.mjs'

// A static, deterministic mist layer for the reconstructed EPLUSUSER banner.
function paintArchiveMist(canvas) {
  const ctx=canvas.getContext('2d')
  if (!ctx) return
  const {width,height}=canvas
  const field=new Float32Array(256*256)
  let seed=12032023
  for (let i=0;i<field.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    field[i]=seed/4294967296-.5
  }
  function noise(x,y) {
    const i=Math.floor(x), j=Math.floor(y)
    const a=i&255, b=(i+1)&255, c=(j&255)<<8, d=((j+1)&255)<<8
    x-=i
    y-=j
    x*=x*(3-2*x)
    y*=y*(3-2*y)
    return (1-y)*((1-x)*field[a+c]+x*field[b+c])+y*((1-x)*field[a+d]+x*field[b+d])
  }
  const mist=ctx.createImageData(width,height)
  let p=0
  for(let j=0;j<height;j++) for(let i=0;i<width;i++){
    const x=i/width*8, y=j/height*4.5
    const u=x+.7*noise(x,y)+.21*noise(3*x,3*y)
    const v=y+.61*noise(y+13,x)+.18*noise(4*y,4*x)
    const fog=noise(u,v)+.55*noise(2*u,2*v)+.3*noise(4*u,4*v)+.18*noise(9*u,9*v)+.09*noise(24*u,24*v)
    const tone=130+185*fog+10*field[(i+341*j)&65535]
    mist.data[p++]=tone
    mist.data[p++]=tone
    mist.data[p++]=tone
    mist.data[p++]=255
  }
  ctx.putImageData(mist,0,0)
}

// No personal data leaves the demo. The same component runs in the
// article, the standalone file and the local dashboard. Only static HTML is parsed.
class PlusUsers extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return this.syncPlayer()
    const root = this.attachShadow({ mode: 'open' })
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
          <div class="archive-cover" role="img" aria-label="EPLUSUSER, rekonstrukcja baneru">
            <canvas id="archive-mist" width="732" height="454" aria-hidden="true"></canvas>
            <div class="cover-letters" aria-hidden="true">
              <span data-art="grid">E</span><span data-art="grid">P</span><span data-art="grid">L</span>
              <span data-art="u">U</span><span data-art="circuit">S</span><span data-art="u">U</span>
              <span data-art="mosaic">S</span><span data-art="e">E</span><span data-art="r">R</span>
            </div>
          </div>
          <div class="archive-text">
            <div class="overline">terraforming_planet &nbsp; / &nbsp; <time datetime="2023-03-12">12 marca 2023</time></div>
            <h2 tabindex="-1" id="archive-title">Od EPLUSUSER do +users</h2>
            <p>Na zrzucie z Instagrama widać napis EPLUSUSER i opis „Wieloosobowa rejestracja użytkowników”. Autor wspomina, że obie grafiki narysował w GIMP-ie, a kod pierwszej strony napisał sam, bez pomocy AI.</p>
            <p>Na białym projekcie widać znak plus nad napisem USERS, cztery pary pól i małe kolorowe kwadraty. W lipcu 2024 r. opis +users pojawił się też w repozytorium ChatGpu.</p>
            <p>Motyw Stary korzysta z oryginału na GitHubie, gdy jest dostępny. Do powiększeń i modeli 3D odtworzyliśmy wzory w grafice wektorowej. Przyjrzyj się cyfrom na R i porównaj oba S. Baner EPLUSUSER jest rekonstrukcją. Pierwotnego HTML nie udało się dotąd odnaleźć.</p>
            <p id="art-source" role="status"></p>
            <label id="detail-choice" hidden><input type="checkbox" id="detail-mode"> Użyj wersji wektorowej w formularzu</label>
            <details id="macro" hidden>
              <summary>Obejrzyj detale liter</summary>
              <div id="macro-keys" role="group" aria-label="Wybierz element logo"></div>
              <div id="macro-plate"><span data-art="r" role="img" aria-label="Litera R"></span></div>
              <p id="macro-info" aria-live="polite"></p>
            </details>
            <a id="vector-link" download="Plususers-rekonstrukcja.svg" hidden>Pobierz rekonstrukcję SVG</a>
            <details id="source"><summary>Zobacz archiwalny rysunek +USERS</summary>
              <img id="evidence" width="576" height="325" alt="Archiwalny projekt z czterema parami pól">
              <p><span id="evidence-info"></span> <a id="original-art" referrerpolicy="no-referrer" href="https://github.com/user-attachments/assets/67fbe3db-515d-4576-ab0d-1536004077e3" target="_blank" rel="noreferrer">Otwórz grafikę na GitHubie ↗</a></p>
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
            <section id="trailer-panel" aria-label="Zwiastun +USERS" hidden>
              <div class="film-heading"><h3 id="film-title">Litery i żywioły</h3><span id="film-length">24 s · Full HD</span></div>
              <video id="trailer" controls playsinline preload="none" aria-label="Litery i żywioły. Zwiastun z polskim lektorem i napisami, 24 sekundy"></video>
              <div class="trailer-tools">
                <button id="trailer-back" type="button">← Wróć do studia</button>
                <button id="trailer-replay" type="button">↻ Od początku</button>
                <button id="trailer-captions" type="button" aria-pressed="false">Napisy PL</button>
                <a id="trailer-download" download="Plususers-Trailer.mp4">Pobierz zwiastun MP4</a>
              </div>
              <nav id="chapters" aria-label="Przejdź do sceny"></nav>
              <div class="film-switch"><button id="other-film" type="button"></button></div>
              <p id="concept-note" hidden><a href="https://teslaeco.github.io/ChatGpu/blog/10-rzek.html" target="_blank" rel="noopener">Porównaj trzy etapy zazieleniania ↗</a><br>Trasy rzek są umowne. Film powstał niezależnie od organizatorów Tomorrowland i Sunburn Festival.</p>
              <p class="screening-info">Lektor syntetyczny · Napisy PL · Błyski i grzmoty &nbsp; <a href="https://github.com/teslaeco/ChatGpu/blob/main/eplususers/cinema/TRAILER-CREDITS.md" target="_blank" rel="noreferrer">Autorzy i źródła</a></p>
              <p id="trailer-error" hidden role="status">Nie udało się odtworzyć zwiastuna. Spróbuj ponownie lub pobierz plik MP4.</p>
            </section>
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
                <button id="open-planet" type="button" class="primary" aria-expanded="false" aria-controls="trailer-panel" aria-describedby="trailer-hint">▷ Od iskry do rzek · 1:06</button>
                <button id="open-trailer" class="short-film" type="button" aria-expanded="false" aria-controls="trailer-panel" aria-describedby="trailer-hint">Litery i żywioły · 24 s</button>
                <small id="trailer-hint">Polski głos i napisy. Film zawiera błyski i grzmoty.</small>
                <p>Co trzy sekundy kolejny znak pokazuje krajobraz, a poprzedni odzyskuje swoją fakturę.</p>
                <div id="scene" role="group" aria-label="Pogoda"></div>
                <label for="inscription">Twój napis</label>
                <div class="input-box"><input id="inscription" autocomplete="off" spellcheck="false" maxlength="14" placeholder="+USERS" aria-describedby="letter-hint"><button id="original" type="button">Logo</button></div>
                <small id="letter-hint">Do 14 znaków z alfabetu poniżej.</small>
                <a id="make-cover" href="https://teslaeco.github.io/ChatGpu/blog/letters/#napis=%2BUSERS" target="_blank" rel="noopener noreferrer">Użyj napisu na okładce lub zaproszeniu ↗</a>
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
              <a data-model="Plususers-Zywioly-HD.mp4" download>Etiuda bez lektora · 12 s</a>
              <a data-model="plus-users.glb" download>+USERS · rekonstrukcja 3D (GLB)</a>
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
                <span data-art="logo" aria-hidden="true">+USERS</span>
              </div>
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
              <section class="rosters" aria-label="Podział listy">
                <div id="group-nav" hidden>
                  <label>Aktywna grupa<select id="group"></select></label>
                  <label>Nazwa grupy<input type="text" id="group-name" maxlength="48" autocomplete="off"></label>
                </div>
                <details id="group-settings">
                  <summary>Podziel listę na grupy <span id="group-caption">10 × 100</span></summary>
                  <p>Ustaw liczbę grup i miejsc. Podzielimy listę po kolei. Import z pliku zapełni najpierw wybraną grupę, potem kolejne. Na końcu wróci do pierwszej.</p>
                  <div class="group-plan">
                    <label>Liczba grup<input id="group-number" type="number" min="1" max="2500" step="1" value="10"></label>
                    <label>Miejsc w grupie<input id="group-size" type="number" min="1" max="2500" step="1" value="100"></label>
                    <button type="button" id="group-split">Utwórz grupy</button>
                  </div>
                  <div class="group-plan-footer">
                    <button type="button" class="text" id="group-sample">Demo · 10 grup po 100 osób</button>
                    <button type="button" class="text" id="group-reset" hidden>Połącz w jedną listę</button>
                  </div>
                  <div id="group-error" role="alert"></div>
                </details>
                <p id="group-total" role="status" hidden></p>
              </section>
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
                <div class="chips" aria-hidden="true"><span data-art="one"></span><span data-art="two"></span><span data-art="three"></span><span data-art="four"></span></div>
                <div class="actions">
                  <button id="add" type="submit">+ Dodaj osobę</button>
                  <input type="file" id="file" accept=".csv,text/csv" hidden>
                  <button type="button" id="upload">Wczytaj CSV</button>
                  <input type="file" id="attachment" accept="image/png,image/jpeg,image/webp,.txt,text/plain,.csv,text/csv" hidden>
                  <button type="button" id="attach" aria-controls="attachment-panel" aria-expanded="false">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 11 10.5 20.5a6 6 0 0 1-8.5-8.5l10-10a4 4 0 0 1 5.7 5.7l-9.5 9.5a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>
                    Zdjęcie lub TXT
                  </button>
                  <button type="button" class="text" id="sample">Wstaw 100 osób</button>
                </div>
                <span class="corner" data-art="corner" aria-hidden="true"></span>
              </form>
              <section id="attachment-panel" aria-labelledby="attachment-title" hidden>
                <div class="attachment-top">
                  <h3 id="attachment-title" tabindex="-1">Sprawdź listę</h3>
                  <button type="button" id="attachment-cancel">Anuluj</button>
                </div>
                <p>Plik zostaje na tym urządzeniu. Sprawdź pisownię imion, adresy e-mail i telefony przed dodaniem osób.</p>
                <progress id="attachment-progress" max="1" aria-label="Odczyt pliku"></progress>
                <div id="attachment-editor" hidden>
                  <label for="attachment-text">Jedna osoba w każdym wierszu</label>
                  <textarea id="attachment-text" rows="5" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Anna Nowak anna@example.test +48 000 000 000" aria-describedby="attachment-status"></textarea>
                </div>
                <div class="attachment-result">
                  <p role="status" id="attachment-status"></p>
                  <button type="button" id="attachment-jump" hidden>Pokaż wiersz</button>
                </div>
                <form id="attachment-fix" autocomplete="off" hidden>
                  <label>Brakujący e-mail<input type="email" id="attachment-email" placeholder="anna@example.test" maxlength="254" spellcheck="false" required></label>
                  <button>Uzupełnij</button>
                </form>
                <button class="primary" type="button" id="attachment-add" hidden>Dodaj do listy</button>
              </section>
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
    get('alphabet').onclick=()=>{
      get('character-grid').hidden=!get('character-grid').hidden
      get('alphabet').setAttribute('aria-expanded',String(!get('character-grid').hidden))
      get('alphabet').textContent=get('character-grid').hidden?'Alfabet ↓':'Zwiń ↑'
    }
    // Pixel rectangles [left, top, width, height] measured separately on both images.
    const archiveCrops = {logo:[146,0,289,199]}
    const originalCrops = {
      plus:[735,1,424,414], logo:[491,0,952,656], one:[190,861,37,37], two:[691,862,82,37],
      three:[1159,862,82,80], four:[1648,864,80,80], corner:[3,996,82,82],
      grid:[192,863,33,33], u:[491,431,176,219], circuit:[1274,438,169,218],
      mosaic:[692,430,168,222], e:[889,442,144,210], r:[1063,443,194,210]
    }
    function crop(image, [x,y,w,h], width=image.naturalWidth, height=image.naturalHeight) {
      image.style.left = -100*x/w+'%'
      image.style.top = -100*y/h+'%'
      image.style.width = 100*width/w+'%'
      image.style.height = 100*height/h+'%'
    }
    let original, vector
    function displayArt(image) {
      for (const part of root.querySelectorAll('[data-art]')) {
        const tile=image.cloneNode()
        crop(tile,originalCrops[part.dataset.art],1920,1080)
        part.replaceChildren(tile)
      }
      get('art-source').textContent=image===original
        ? 'W formularzu widzisz oryginalny rysunek z GitHuba.'
        : 'W formularzu widzisz rekonstrukcję wektorową.'
    }
    const enlarged=get('macro-plate').firstElementChild
    const faces=[
      ['+','plus','Trzy odblaski i barwna spirala'],
      ['U','u','Turkusowa ścieżka wokół granatowego wnętrza'],
      ['S₁','mosaic','Mozaika w odcieniach błękitu i zieleni'],
      ['E','e','Białe, przerywane pasma na czarnym tle'],
      ['R','r','Naprzemienne rzędy 01010 i 10101'],
      ['S₂','circuit','Niebiesko-zielona siatka']
    ]
    const macroButtons=faces.map(([letter,kind,description])=>{
      const button=document.createElement('button')
      button.type='button'
      button.textContent=letter
      button.setAttribute('aria-label',letter+' · '+description)
      button.onclick=()=>{
        const bounds=originalCrops[kind]
        enlarged.dataset.art=kind
        enlarged.setAttribute('aria-label',letter+' · '+description)
        enlarged.style.aspectRatio=bounds[2]+'/'+bounds[3]
        if(enlarged.firstElementChild) crop(enlarged.firstElementChild,bounds,1920,1080)
        for (const key of macroButtons) key.setAttribute('aria-pressed',String(key===button))
        get('macro-info').textContent=description
      }
      get('macro-keys').append(button)
      return button
    })
    macroButtons[4].click()
    function evidence() {
      if (get('source').open) {
        get('evidence').src=original?.src || asset('plususers-archiwum.png')
        get('evidence-info').textContent=original?'Oryginalny plik z GitHuba.':'Kopia archiwalna ze zrzutu repozytorium Terraforming-Planet.'
      }
    }
    get('source').ontoggle=evidence
    get('detail-mode').onchange=event=>displayArt(event.target.checked?vector:original)
    async function loadArtwork() {
      // The small historical screenshot is for comparison only, never a logo texture.
      async function prepare(url,isOriginal) {
        const image=new Image()
        image.referrerPolicy='no-referrer'
        image.alt=''
        image.src=url
        try { await image.decode() } catch { return }
        if (image.naturalWidth<1800 || Math.abs(image.naturalWidth/image.naturalHeight-16/9)>.005) return
        if (isOriginal) {
          original=image
          evidence()
        } else {
          vector=image
          get('vector-link').href=url
          get('vector-link').hidden=false
        }
        if (original && vector) get('detail-choice').hidden=false
        displayArt(original || vector)
        get('macro').hidden=false
      }
      const bundled=prepare(asset('plususers-detail.svg'),false)
      const hosted=inline && location.protocol==='https:' && !/^(localhost|127\.|\[::1\])/.test(location.hostname)
      if (hosted && navigator.onLine && typeof embeddedAsset!=='function') {
        await prepare(get('original-art').href,true)
      }
      await bundled
    }
    let studio, artwork, mistReady=false
    function theme(old, led=false) {
      this.dataset.theme = led ? 'led' : old ? 'old' : 'new'
      if (old) artwork??=loadArtwork()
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
    const chosen = ({'#stary':'old','#nowy':'new','#led':'led','#film':'led','#planeta':'led','#detale':'old'})[location.hash] || this.dataset.theme
    setTheme(chosen==='old',chosen==='led')
    const syncPlayer = () => studio?.(this.isConnected && this.dataset.theme==='led' && dialog.open && get('archive').hidden && !dialog.classList.contains('reviewing'))
    this.syncPlayer = syncPlayer

    const history = open => {
      get('archive').hidden = !open
      if (open) {
        artwork??=loadArtwork()
        if (!mistReady) {
          paintArchiveMist(get('archive-mist'))
          mistReady=true
        }
      }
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
      const previous = container.querySelector(':scope > img')
      if (previous) {
        URL.revokeObjectURL(previous.src)
        previous.remove()
      }
      container.classList.remove('has-file', 'full-design', 'phone-shot')
      if (container === cover) cover.setAttribute('aria-label','EPLUSUSER, rekonstrukcja baneru')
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
        if (container === logo && Math.abs(ratio - 16/9) < .03) {
          container.classList.add('full-design')
          if (image.naturalWidth===576 && image.naturalHeight===325) crop(image,archiveCrops.logo)
          else crop(image,originalCrops.logo,1920,1080)
        }
        container.classList.toggle('phone-shot', container === cover && Math.abs(ratio - 916/2048) < .02)
        container.classList.add('has-file')
        if (container === cover) cover.setAttribute('aria-label','EPLUSUSER, wczytany baner')
        container.append(image)
        get('remove-art').hidden = false
        if(container===logo) get('art-source').hidden=true
        get('art-status').textContent = container === logo ? 'Projekt wczytany. Wróć do formularza i wybierz Stary.' : 'Baner wczytany. Zobacz go u góry.'
      }
    }
    get('remove-art').onclick = () => {
      restore(logo)
      restore(cover)
      get('art-source').hidden=false
      get('art-status').textContent = 'Przywrócono rysunek +USERS i domyślny baner.'
      get('remove-art').hidden = true
    }
    const plan = createGroups(capacity)
    let active = 0, people = plan.groups[0].people
    const groupSelect = get('group')
    function groupOption(i) {
      const g = plan.groups[i]
      return g.name + ' · ' + g.people.size + '/' + plan.size
    }
    function updateGroups() {
      const n = plan.groups.length, single = n === 1 && plan.size === capacity
      get('group-nav').hidden = get('group-total').hidden = get('group-reset').hidden = single
      get('group-sample').disabled = plan.total() > 0 || given()
      if (single) return
      if (groupSelect.options.length !== n) {
        const opts = document.createDocumentFragment()
        for (let i=0;i<n;i++) opts.append(new Option(groupOption(i),i))
        groupSelect.replaceChildren(opts)
      } else {
        plan.groups.forEach((group,i)=>{
          const item=groupSelect.options[i], text=groupOption(i)
          if(item.textContent!==text)item.textContent=text
        })
      }
      groupSelect.selectedIndex=active
      get('group-total').textContent='Łącznie '+plan.total()+' z '+(n*plan.size)+' miejsc. Poniższa lista i zaproszenia dotyczą wybranej grupy.'
    }
    function selectGroup(i) {
      closeAttachment()
      active=i
      const g=plan.groups[i]
      people=g.people
      get('group-name').value=g.name
      get('list').replaceChildren(...[...people.values()].map(row))
      get('list').scrollTop=0
      clearError()
      get('group-error').textContent=''
      count()
    }
    function canChangeGroup() {
      if (given() || !get('attachment-panel').hidden || get('upload').disabled) {
        fail('Najpierw dodaj lub usuń dane z formularza i zakończ podgląd załącznika.')
        return false
      }
      return true
    }
    groupSelect.onchange=()=>{
      if (!canChangeGroup()) {groupSelect.selectedIndex=active;return}
      selectGroup(groupSelect.selectedIndex)
    }
    get('group-name').onchange=e=>{
      const name=e.target.value.trim()
      if(!name || plan.groups.some((g,i)=>i!==active && g.name.toLowerCase()===name.toLowerCase())){
        e.target.value=plan.groups[active].name
        fail('Wpisz unikalną nazwę grupy.')
        return
      }
      plan.groups[active].name=e.target.value=name
      clearError()
      updateGroups()
    }
    function splitGroups(n,size) {
      if(!canChangeGroup())return false
      if ((plan.groups.length>1 || [...people.values()].some(p=>p.badge)) &&
          !window.confirm('Ponownie podzielić listę? Dane osób zostaną zachowane, a nazwy grup i potwierdzenia z symulacji zostaną wyzerowane.'))return false
      const error=plan.split(n,size)
      get('group-error').textContent=error
      if(error)return false
      const single=n===1 && size===capacity
      get('group-number').value=single?10:n
      get('group-size').value=single?100:size
      get('group-caption').textContent=single?'10 × 100':n+' × '+size
      get('group-settings').open=false
      selectGroup(0)
      if(!single)groupSelect.focus()
      return true
    }
    get('group-split').onclick=()=>splitGroups(get('group-number').valueAsNumber,get('group-size').valueAsNumber)
    get('group-reset').onclick=()=>splitGroups(1,capacity)
    get('group-sample').onclick=()=>{
      if(plan.total()===0 && splitGroups(10,100)) insert(samplePeople(1000,0))
    }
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
      updateGroups()
      get('amount').textContent = get('count').textContent = n
      get('unit').textContent = quantity()
      get('empty').hidden = n > 0
      get('clear').hidden = get('list').hidden = n === 0
      get('sample').disabled = n > 0 || given() || plan.size < 100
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
      status.hidden = !person.badge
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
    function insert(batch, distribute=true) {
      clearError()
      const error=plan.add(batch,active,distribute)
      if(error){
        fail(error, !distribute && batch.length===1 && error.startsWith('Powtórzony') ? get('email') : null)
        return false
      }
      const fragment=document.createDocumentFragment()
      for(const person of batch) if(people.has(person.email)) fragment.append(row(person))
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
      if (!insert(batch,false)) return false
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
    get('sample').onclick = () => insert(samplePeople(100,active*plan.size),false)
    function samplePeople(length, offset) {
      const first = ['Anna', 'Jan', 'Zofia', 'Igor', 'Agata', 'Oskar', 'Helena', 'Adam', 'Nina', 'Hubert']
      const last = ['Nowak', 'Lis', 'Wójcik', 'Wilk', 'Zając', 'Kot', 'Kruk', 'Maj', 'Krawiec', 'Kowal']
      return Array.from({ length }, (_, i) => ({
        name: first[i % 10] + ' ' + last[Math.floor(i / 10)%10],
        email: 'osoba' + (offset+i+1) + '@example.test'
      }))
    }
    // Drafts never enter the group before review. Switching groups or discarding a
    // draft also invalidates any outstanding File.text() / recognition callback.
    const panel = get('attachment-panel')
    const draft = get('attachment-text')
    const status = get('attachment-status')
    const emailFix = get('attachment-email')
    const progress = get('attachment-progress')
    let readId = 0
    function lockImport(busy) {
      for (const id of ['attach', 'upload', 'prepare']) get(id).disabled = busy
    }
    function closeAttachment() {
      readId++
      lockImport(false)
      panel.hidden = true
      get('attach').setAttribute('aria-expanded','false')
      draft.value = emailFix.value = status.textContent = ''
      emailFix.setCustomValidity('')
    }
    get('attachment-cancel').onclick = () => {
      closeAttachment()
      get('attach').focus()
    }
    function checkAttachment() {
      const result = reviewContacts(draft.value, new Map(plan.groups.flatMap(g=>[...g.people])))
      const { batch, line, complete, message } = result
      status.textContent = message ? (line ? 'Wiersz ' + line + '. ' : '') + message : 'Osoby gotowe do dodania · ' + batch.length
      status.classList.toggle('warning', !!message)
      get('attachment-add').disabled = !!message
      get('attachment-fix').hidden = !complete
      get('attachment-jump').hidden = !line
      return result
    }
    function preview(text) {
      panel.hidden = progress.hidden = false
      get('attach').setAttribute('aria-expanded','true')
      get('attachment-editor').hidden = get('attachment-add').hidden = true
      get('attachment-fix').hidden = get('attachment-jump').hidden = true
      const title = get('attachment-title')
      title.textContent = text === undefined ? 'Odczyt pliku' : 'Sprawdź listę'
      if (text === undefined) {
        progress.removeAttribute('value')
        status.classList.remove('warning')
        status.textContent = 'Trwa odczyt na tym urządzeniu…'
      } else {
        progress.hidden = true
        get('attachment-editor').hidden = get('attachment-add').hidden = false
        draft.value = text
        checkAttachment()
      }
      title.focus({preventScroll:true})
      panel.scrollIntoView({block:'nearest'})
    }
    get('attachment-jump').onclick = () => {
      const { line } = checkAttachment()
      if (!line) return
      const lines = draft.value.split('\n')
      const start = lines.slice(0, line-1).reduce((n, row) => n + row.length + 1, 0)
      draft.focus()
      draft.setSelectionRange(start, start + lines[line-1].length)
    }
    draft.oninput = () => {
      emailFix.value = ''
      emailFix.setCustomValidity('')
      checkAttachment()
    }
    emailFix.oninput = () => emailFix.setCustomValidity('')
    get('attachment-fix').onsubmit = event => {
      event.preventDefault()
      const { line, complete } = checkAttachment()
      if (!complete) return
      const email = emailFix.value.trim().toLowerCase()
      if (!validEmail(email)) {
        emailFix.setCustomValidity('Sprawdź adres e-mail.')
        return emailFix.reportValidity()
      }
      const lines = draft.value.split('\n')
      lines[line-1] = complete(email)
      draft.value = lines.join('\n')
      emailFix.value = ''
      const result = checkAttachment()
      if (result.complete) emailFix.focus()
      else if (result.line) get('attachment-jump').click()
      else if (!result.message) get('attachment-add').focus()
    }
    get('attachment-add').onclick = () => {
      const { batch, message } = checkAttachment()
      if (message || !insert(batch)) return
      closeAttachment()
      get('list').scrollTop = get('list').scrollHeight
      get('attach').focus({preventScroll:true})
      get('list').scrollIntoView({block:'nearest'})
    }
    get('attach').onclick = () => get('attachment').click()
    get('upload').onclick = () => get('file').click()
    get('file').onchange = get('attachment').onchange = async e => {
      const file = e.target.files[0]
      const csv = e.target === get('file')
      e.target.value = ''
      if (!file) return
      clearError()
      const photo = !csv && (/^image\//.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name))
      if (!photo && !csv && !/\.(txt|csv)$/i.test(file.name) && !['text/plain','text/csv'].includes(file.type))
        return fail('Wybierz zdjęcie JPG, PNG lub WebP albo listę TXT lub CSV.')
      if (!photo && file.size > maxBytes) return fail('Wybierz plik TXT lub CSV do 2 MB.')
      const id = ++readId
      lockImport(true)
      if (photo) preview()
      try {
        const text = photo ? await scanList(file, asset, fraction => {
          if (id === readId) progress.value = fraction
        }) : await file.text()
        if (id !== readId) return
        if (csv) {
          // Preserve one-click import for validated CSV. Headerless or incomplete
          // lists go through the editable draft instead of being partially added.
          try {
            const batch = records(text)
            lockImport(false)
            if (!batch[0].firstname) return fail('Użyj osobnych kolumn imię, nazwisko, email i opcjonalnie telefon.')
            insert(batch)
            return
          } catch (error) {
            if (!(error instanceof InputError)) throw error
          }
        }
        preview(text)
      } catch (error) {
        if (id !== readId) return
        if (photo) {
          preview('')
          status.textContent = error.message
        } else {
          closeAttachment()
          fail('Nie udało się odczytać pliku.')
        }
      }
    }
    get('clear').onclick = () => {
      if (!window.confirm('Usunąć listę i potwierdzenia tylko z wybranej grupy?')) return
      closeAttachment()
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
      for (const g of plan.groups) for (const person of g.people.values()) delete person.badge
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
      get('summary').textContent = (plan.groups.length>1 ? plan.groups[active].name+' · ' : '') + context() + ' · ' + n + ' ' + quantity() +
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
      if(plan.groups.length>1)get('body').textContent+=' Grupa „'+plan.groups[active].name+'”.'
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
      if (!get('trailer-panel').hidden) {
        event.preventDefault()
        get('trailer-back').click()
      } else if (!get('archive').hidden) {
        event.preventDefault()
        history(false)
      }
    }
    dialog.onclose = () => { if (!get('archive').hidden) history(false); syncPlayer() }
    count()
    if (this.hasAttribute('autostart') || location.hash === '#plususers') this.open()
    if (this.hasAttribute('autostart') && location.hash==='#detale') {
      history(true)
      get('macro').open=true
      get('macro').hidden=false
      get('macro').scrollIntoView({block:'center'})
    }
  }
  disconnectedCallback() {
    this.syncPlayer?.()
  }
  open() {
    const root = this.shadowRoot
    root.querySelector('dialog').showModal()
    root.getElementById('title').focus({preventScroll:true})
    this.syncPlayer()
  }
}
customElements.define('plus-users', PlusUsers)
