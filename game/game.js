'use strict';
/* The Clockmaker's Vault — a one-room escape game.
   Three locks in a chain, every clue inside the room:
     1. Book compartment  — press the coloured books in the painting's stripe order.
     2. Keypad safe       — the code glows under ultraviolet light on the painting.
     3. Dial cabinet      — the stopped clock's time, 4:17.
   Then: fuse -> power, ornate key -> door. Pure state machine below the UI so the
   whole solution can be play-tested headlessly (tests/solve.test.mjs). */

const BOOK_ORDER = ['crimson', 'azure', 'amber', 'verdant']; // painting stripes, left to right
const SAFE_CODE = '3814';                                    // revealed by UV on the painting
const DIAL_CODE = [4, 1, 7];                                 // the stopped clock: 4:17
const TIME_LIMIT = 600;                                      // seconds
const HINT_COST = 30;

const ITEMS = {
  screwdriver: { icon: '🪛', name: 'Screwdriver', desc: 'Flat-head, well used.' },
  battery:     { icon: '🔋', name: '9V battery', desc: 'Still warm. Still charged.' },
  torch:       { icon: '🔦', name: 'UV torch', desc: 'Ultraviolet. Needs a battery.' },
  key:         { icon: '🗝️', name: 'Ornate key', desc: 'Brass, gear-toothed bow.' },
  fuse:        { icon: '🧨', name: 'Glass fuse', desc: 'Intact filament. Handle gently.' },
};

function freshState() {
  return {
    started: false, won: false, lost: false,
    timeLeft: TIME_LIMIT, hintsLeft: 3, hintsUsed: 0, moves: 0,
    inventory: [], selected: null,
    bookProgress: [], compartmentOpen: false, screwdriverTaken: false,
    ventOpen: false, batteryTaken: false,
    torchTaken: false, torchPowered: false, uvSeen: false,
    safeOpen: false, keyTaken: false,
    dials: [0, 0, 0], cabinetOpen: false, fuseTaken: false,
    powerOn: false, doorOpen: false,
    journal: [],
  };
}

function locksOpen(s) {
  return (s.compartmentOpen ? 1 : 0) + (s.safeOpen ? 1 : 0) + (s.cabinetOpen ? 1 : 0);
}

function objectiveIndex(s) {
  if (s.doorOpen) return 6;
  if (s.powerOn) return 5;
  if (s.cabinetOpen) return 4;
  if (s.safeOpen) return 3;
  if (s.uvSeen) return 2;
  if (s.compartmentOpen) return 1;
  return 0;
}

const OBJECTIVES = [
  'Open the sealed compartment in the bookshelf',
  'Find a light that reveals what eyes cannot see',
  'Crack the keypad safe under the desk',
  'Open the dial cabinet',
  'Restore power to the vault door',
  'Turn the ornate key and escape',
];

const HINTS = [
  'The painting is titled “The Four Seasons” — but look at its four stripes. The bookshelf keeps the same colours.',
  'A screwdriver loves a vent. A battery loves a torch. A torch loves a painting.',
  'Shine the powered UV torch on the painting. Four numbers are hiding there in plain sight.',
  'The clock stopped at a very deliberate time. Three digits, three dials.',
  'The fuse box by the door is hungry. Feed it the glass fuse from the cabinet.',
  'Power on, ornate key in hand — the vault door is waiting.',
];

/* One action = one player intent. Returns {ok, message, event} and mutates state.
   The browser UI and the headless solver both drive the game through here. */
function act(s, action, arg) {
  if (s.won || s.lost) return { ok: false, message: 'The game is over. Restart to play again.' };
  s.moves++;
  const has = (id) => s.inventory.includes(id);
  const give = (id) => { if (!has(id)) s.inventory.push(id); };
  const note = (text) => { if (!s.journal.includes(text)) s.journal.push(text); };

  switch (action) {
    case 'painting': {
      if (s.selected === 'torch' && s.torchPowered) {
        s.uvSeen = true; note('UV on the painting reveals: 3 · 8 · 1 · 4');
        return { ok: true, event: 'uv', message: 'Under ultraviolet light, four numbers bloom across the canvas: 3 · 8 · 1 · 4. They were hiding in plain sight all along.' };
      }
      if (s.selected === 'torch') return { ok: false, message: 'The UV torch is dead. It needs a battery before it can reveal anything.' };
      note('Painting stripes, left to right: crimson, azure, amber, verdant.');
      return { ok: true, message: '“The Four Seasons.” Four bold stripes down the left side — crimson, azure, amber, verdant. Oddly precise for a landscape…' };
    }
    case 'clock':
      note('The grandfather clock stopped at 4:17.');
      return { ok: true, message: 'The grandfather clock stopped at exactly 4:17. The pendulum hangs dead still, as if time itself were a combination.' };
    case 'note':
      note('Desk note: “What the eye cannot see, the violet light remembers.”');
      return { ok: true, message: 'A note in spidery ink: “What the eye cannot see, the violet light remembers. — E. Vane, clockmaker.”' };
    case 'book': {
      if (s.compartmentOpen) return { ok: false, message: 'The compartment already stands open. The books have given up their secret.' };
      const expected = BOOK_ORDER[s.bookProgress.length];
      if (arg === expected) {
        s.bookProgress.push(arg);
        if (s.bookProgress.length === BOOK_ORDER.length) {
          s.compartmentOpen = true; note('Book order solved: crimson, azure, amber, verdant.');
          return { ok: true, event: 'lock', message: 'Click — click — click — CLUNK. The sealed compartment in the bookshelf swings open. Inside: a screwdriver. Lock 1 of 3 open!' };
        }
        return { ok: true, event: 'click', message: `The ${arg} book sinks in with a soft click and stays there. (${s.bookProgress.length} of 4)` };
      }
      s.bookProgress = [];
      return { ok: false, event: 'buzz', message: `The ${arg} book springs back and the others pop out too. Wrong order — the mechanism resets.` };
    }
    case 'compartment': {
      if (!s.compartmentOpen) return { ok: false, message: 'A sealed compartment. No handle, no keyhole — just four coloured books above it, waiting.' };
      if (s.screwdriverTaken) return { ok: false, message: 'Empty, apart from dust shaped like a screwdriver.' };
      s.screwdriverTaken = true; give('screwdriver');
      return { ok: true, event: 'take', message: 'You take the screwdriver. Flat-head, well used, exactly vent-sized.' };
    }
    case 'vent': {
      if (s.ventOpen) {
        if (s.batteryTaken) return { ok: false, message: 'The vent is empty now. The dust remains, unbothered.' };
        s.batteryTaken = true; give('battery');
        return { ok: true, event: 'take', message: 'Behind the vent grille sits a 9V battery, still charged. The clockmaker hid his spares well.' };
      }
      if (s.selected === 'screwdriver' || has('screwdriver')) {
        s.ventOpen = true;
        return { ok: true, event: 'click', message: 'Four screws, four turns. The vent grille swings open — something green glints inside. Click the vent again to reach in.' };
      }
      return { ok: false, message: 'A wall vent, screwed shut with four flat-head screws. You need a tool.' };
    }
    case 'torch': {
      if (s.torchTaken) return { ok: false, message: 'The desk is bare where the torch lay.' };
      s.torchTaken = true; give('torch');
      return { ok: true, event: 'take', message: 'You take the UV torch. Its battery compartment is empty — of course it is.' };
    }
    case 'combine': {
      // arg = item to combine with the selected one (either order works)
      const pair = [s.selected, arg].sort().join('+');
      if (pair === 'battery+torch') {
        if (s.torchPowered) return { ok: false, message: 'The torch already hums with violet light.' };
        s.torchPowered = true;
        s.inventory = s.inventory.filter((i) => i !== 'battery');
        s.selected = 'torch';
        return { ok: true, event: 'click', message: 'The battery clicks in. The UV torch wakes with a violet hum. Now — where would a clockmaker hide writing?' };
      }
      return { ok: false, message: 'Those two do not belong together.' };
    }
    case 'safe': {
      if (s.safeOpen) {
        if (s.keyTaken) return { ok: false, message: 'The safe is empty. It did its one job beautifully.' };
        s.keyTaken = true; give('key');
        return { ok: true, event: 'take', message: 'Inside the safe, on green velvet: an ornate brass key with a gear-toothed bow.' };
      }
      return { ok: true, event: 'keypad', message: 'A keypad safe. Four digits. The clockmaker would not choose them at random…' };
    }
    case 'safeCode': {
      if (s.safeOpen) return { ok: false, message: 'Already open.' };
      if (arg === SAFE_CODE) {
        s.safeOpen = true; note('Safe code 3814 accepted.');
        return { ok: true, event: 'lock', message: 'Beep-beep-beep-BEEP. The safe door sighs open. Lock 2 of 3 open! Something brass gleams inside — click the safe.' };
      }
      return { ok: false, event: 'buzz', message: 'A flat, disappointed buzz. Wrong code.' };
    }
    case 'cabinet': {
      if (s.cabinetOpen) {
        if (s.fuseTaken) return { ok: false, message: 'The cabinet is empty. The dials sit at 4-1-7, smug.' };
        s.fuseTaken = true; give('fuse');
        return { ok: true, event: 'take', message: 'You lift out a glass fuse, filament intact. Handle gently.' };
      }
      return { ok: true, event: 'dial', message: 'A dial cabinet: three brass wheels, 0–9. Three digits the clockmaker would never forget…' };
    }
    case 'dial': {
      // arg = [index, value]
      if (s.cabinetOpen) return { ok: false, message: 'Already open.' };
      s.dials[arg[0]] = ((arg[1] % 10) + 10) % 10;
      if (s.dials.every((d, i) => d === DIAL_CODE[i])) {
        s.cabinetOpen = true; note('Dial cabinet opened at 4-1-7.');
        return { ok: true, event: 'lock', message: '4… 1… 7. The cabinet latch releases with a deep thunk. Lock 3 of 3 open! Inside rests a glass fuse — click the cabinet.' };
      }
      return { ok: true, event: 'click', message: `The dials read ${s.dials.join('-')}. The latch holds.` };
    }
    case 'fusebox': {
      if (s.powerOn) return { ok: false, message: 'The fuse box hums contentedly. Power flows to the door.' };
      if (s.selected === 'fuse' || has('fuse')) {
        s.powerOn = true;
        s.inventory = s.inventory.filter((i) => i !== 'fuse');
        if (s.selected === 'fuse') s.selected = null;
        return { ok: true, event: 'power', message: 'The fuse seats with a click. Lights brighten, relays clunk — the vault door’s lock light turns green.' };
      }
      return { ok: false, message: 'The fuse box is missing its glass fuse. No power, no door. The empty socket stares at you.' };
    }
    case 'door': {
      if (!s.powerOn) return { ok: false, event: 'buzz', message: 'The vault door is dead metal. Its lock light glows red — no power.' };
      if (!has('key')) return { ok: false, message: 'Power hums through the door, but the ornate keyhole still wants its key.' };
      s.doorOpen = true; s.won = true;
      return { ok: true, event: 'win', message: 'The ornate key turns like it was machined yesterday. Bolts retract, gears sing — and daylight pours in. You are out!' };
    }
    case 'hint': {
      if (s.hintsLeft <= 0) return { ok: false, message: 'No hints left. The room believes in you.' };
      s.hintsLeft--; s.hintsUsed++;
      s.timeLeft = Math.max(1, s.timeLeft - HINT_COST);
      return { ok: true, event: 'hint', message: 'Hint: ' + HINTS[objectiveIndex(s)] + ` (−${HINT_COST}s)` };
    }
    default:
      return { ok: false, message: 'Nothing happens.' };
  }
}

/* ---------------- browser UI (skipped when loaded headlessly) ---------------- */
if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  let state = freshState();
  let timerId = null;
  let soundOn = true;
  let audioCtx = null;

  const BOOKS = [
    ['crimson', '#b33a3a'], ['azure', '#2e6da4'], ['verdant', '#3f8f5f'], ['amber', '#d9a441'],
    ['plum', '#6d4a7a'], ['teal', '#2a7f7f'], ['rust', '#a85b2a'], ['slate', '#546e7a'],
  ];

  function buildBooks() {
    const row = $('bookRow');
    const ns = 'http://www.w3.org/2000/svg';
    BOOKS.forEach(([name, colour], i) => {
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'book');
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', `Press the ${name} book`);
      g.dataset.book = name;
      const x = 270 + i * 21;
      const h = 104 + ((i * 37) % 22);
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', x); rect.setAttribute('y', 286 - h);
      rect.setAttribute('width', 18); rect.setAttribute('height', h);
      rect.setAttribute('rx', 3); rect.setAttribute('fill', colour);
      rect.setAttribute('stroke', '#20140a'); rect.setAttribute('stroke-width', '2');
      const band = document.createElementNS(ns, 'rect');
      band.setAttribute('x', x + 2); band.setAttribute('y', 286 - h + 12);
      band.setAttribute('width', 14); band.setAttribute('height', 5);
      band.setAttribute('fill', '#d9b36c'); band.setAttribute('opacity', '.8');
      g.append(rect, band);
      row.appendChild(g);
    });
    // second shelf: plain spines for depth (not pressable)
    for (let i = 0; i < 8; i++) {
      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', 270 + i * 21); rect.setAttribute('y', 422 - (92 + ((i * 29) % 20)));
      rect.setAttribute('width', 18); rect.setAttribute('height', 92 + ((i * 29) % 20));
      rect.setAttribute('rx', 3);
      rect.setAttribute('fill', ['#5a4632', '#44584f', '#6d4a3a', '#3a4a63'][i % 4]);
      rect.setAttribute('stroke', '#20140a'); rect.setAttribute('stroke-width', '2');
      row.appendChild(rect);
    }
  }

  function beep(freq, dur, type, gain) {
    if (!soundOn) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* sound is a garnish, never a gate */ }
  }
  function playEvent(event) {
    if (event === 'click') beep(660, 0.09, 'triangle');
    else if (event === 'take') { beep(880, 0.1, 'sine'); setTimeout(() => beep(1320, 0.12, 'sine'), 80); }
    else if (event === 'lock') { [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle', 0.1), i * 110)); }
    else if (event === 'buzz') beep(140, 0.28, 'sawtooth', 0.06);
    else if (event === 'uv') beep(1180, 0.3, 'sine', 0.05);
    else if (event === 'power') { beep(90, 0.4, 'square', 0.05); setTimeout(() => beep(440, 0.2, 'triangle'), 160); }
    else if (event === 'win') { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => beep(f, 0.35, 'triangle', 0.11), i * 150)); }
    else if (event === 'hint') beep(990, 0.14, 'sine', 0.05);
  }

  function say(message) {
    $('message').textContent = message;
    $('srStatus').textContent = message;
  }

  function fmtTime(sec) {
    const m = Math.floor(sec / 60); const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function render() {
    const s = state;
    $('timer').textContent = fmtTime(Math.max(0, s.timeLeft));
    $('timer').classList.toggle('low', s.timeLeft <= 60 && s.started && !s.won);
    $('locks').textContent = `${locksOpen(s)} / 3`;
    $('hintCount').textContent = `(${s.hintsLeft})`;
    $('selectedName').textContent = s.selected ? ITEMS[s.selected].name : 'nothing';
    $('uvCode').setAttribute('opacity', s.uvSeen ? '1' : '0');
    $('screwdriverInShelf').setAttribute('opacity', s.compartmentOpen && !s.screwdriverTaken ? '1' : '0');
    $('compartmentLabel').textContent = s.compartmentOpen ? 'OPEN' : 'SEALED';
    $('batteryInVent').setAttribute('opacity', s.ventOpen && !s.batteryTaken ? '1' : '0');
    $('torchOnDesk').setAttribute('opacity', s.torchTaken ? '0' : '1');
    $('safeDisplay').textContent = s.safeOpen ? 'OPEN' : '• • • •';
    $('fuseInCabinet').setAttribute('opacity', s.cabinetOpen && !s.fuseTaken ? '1' : '0');
    $('fuseLight').setAttribute('fill', s.powerOn ? '#7fc98f' : '#b33a3a');
    $('doorLight').setAttribute('fill', s.powerOn ? '#7fc98f' : '#b33a3a');
    $('doorOpen').setAttribute('opacity', s.doorOpen ? '1' : '0');
    $('darkVeil').setAttribute('opacity', s.lost ? '0.55' : '0');
    const dialTexts = $('cabinetDials').querySelectorAll('text');
    s.dials.forEach((d, i) => { dialTexts[i].textContent = d; });
    document.querySelectorAll('.book').forEach((el) => {
      el.classList.toggle('pressed', s.bookProgress.includes(el.dataset.book));
    });
    const idx = objectiveIndex(s);
    $('objectives').innerHTML = OBJECTIVES.map((text, i) =>
      `<li class="${i < idx ? 'done' : i === idx ? 'current' : ''}">${text}</li>`).join('');
    const inv = $('inventory');
    if (s.inventory.length === 0) {
      inv.innerHTML = '<div class="inv-empty">Empty pockets. For now.</div>';
    } else {
      inv.innerHTML = '';
      s.inventory.forEach((id) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'inv-item' + (s.selected === id ? ' selected' : '');
        b.innerHTML = `<span class="icon">${ITEMS[id].icon}</span>${ITEMS[id].name}<br><small>${ITEMS[id].desc}</small>`;
        b.addEventListener('click', () => onInventory(id));
        inv.appendChild(b);
      });
    }
  }

  function onInventory(id) {
    if (!state.started || state.won || state.lost) return;
    if (state.selected && state.selected !== id) {
      const res = act(state, 'combine', id);
      say(res.message); playEvent(res.event); render();
      return;
    }
    state.selected = state.selected === id ? null : id;
    say(state.selected ? `${ITEMS[id].name} selected. Click where to use it.` : 'Put away.');
    render();
  }

  function doAction(action, arg) {
    if (!state.started) { say('Press “Start escaping” first — the clock is waiting.'); return; }
    if (state.won || state.lost) return;
    // compartment is part of the bookshelf visual; route shelf clicks after opening
    const res = act(state, action, arg);
    say(res.message); playEvent(res.event);
    if (res.event === 'keypad') openKeypad();
    if (res.event === 'dial') openDial();
    if (state.won) endGame(true);
    render();
  }

  /* ---- modals: keypad, dial, journal ---- */
  let modalCleanup = null;
  function openModal(title, bodyHtml) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHtml;
    $('modalBackdrop').hidden = false;
    $('modalClose').focus();
  }
  function closeModal() {
    $('modalBackdrop').hidden = true;
    if (modalCleanup) { modalCleanup(); modalCleanup = null; }
  }
  $('modalClose').addEventListener('click', closeModal);
  $('modalBackdrop').addEventListener('click', (e) => { if (e.target === $('modalBackdrop')) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
    if (!$('modalBackdrop').hidden && /^[0-9]$/.test(e.key)) {
      const btn = document.querySelector(`.keypad button[data-digit="${e.key}"]`);
      if (btn) btn.click();
    }
  });

  function openKeypad() {
    let entered = '';
    openModal('Keypad safe', `
      <p>Four digits. ${state.uvSeen ? 'The painting glowed with them: <strong>3 · 8 · 1 · 4</strong>.' : 'Somewhere in this room, four numbers are hiding.'}</p>
      <div class="code-display" id="codeDisplay">_ _ _ _</div>
      <div class="keypad">${[1,2,3,4,5,6,7,8,9,'C',0,'⌫'].map((d) =>
        `<button type="button" data-digit="${d}">${d}</button>`).join('')}</div>`);
    const display = () => {
      $('codeDisplay').textContent = (entered + '____').slice(0, 4).split('').join(' ');
    };
    document.querySelectorAll('.keypad button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = btn.dataset.digit;
        if (d === 'C') entered = '';
        else if (d === '⌫') entered = entered.slice(0, -1);
        else if (entered.length < 4) { entered += d; beep(700 + Number(d) * 40, 0.07, 'square', 0.04); }
        display();
        if (entered.length === 4) {
          const res = act(state, 'safeCode', entered);
          say(res.message); playEvent(res.event); render();
          if (res.ok) closeModal();
          else { $('modal').classList.remove('shake'); void $('modal').offsetWidth; $('modal').classList.add('shake'); entered = ''; display(); }
        }
      });
    });
    display();
  }

  function openDial() {
    openModal('Dial cabinet', `
      <p>Three brass wheels. ${state.journal.some((j) => j.includes('4:17')) ? 'The clock stopped at <strong>4:17</strong>…' : 'A time the clockmaker would never forget…'}</p>
      <div class="dials">${[0, 1, 2].map((i) => `
        <div class="dial">
          <button type="button" data-dial="${i}" data-dir="1" aria-label="Dial ${i + 1} up">▲</button>
          <div class="wheel" id="wheel${i}">${state.dials[i]}</div>
          <button type="button" data-dial="${i}" data-dir="-1" aria-label="Dial ${i + 1} down">▼</button>
        </div>`).join('')}</div>
      <p style="text-align:center" class="muted">The latch releases the moment the wheels align.</p>`);
    document.querySelectorAll('[data-dial]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.dial);
        const res = act(state, 'dial', [i, state.dials[i] + Number(btn.dataset.dir)]);
        document.querySelectorAll('.wheel').forEach((w, j) => { w.textContent = state.dials[j]; });
        say(res.message); playEvent(res.event); render();
        if (state.cabinetOpen) closeModal();
      });
    });
  }

  function openJournal() {
    const items = state.journal.length
      ? state.journal.map((j) => `<li>${j}</li>`).join('')
      : '<li>Nothing yet. Examine the room — click the painting, the clock, the note…</li>';
    openModal('Journal', `<ul class="journal-list">${items}</ul>`);
  }

  /* ---- game flow ---- */
  function endGame(wonGame) {
    clearInterval(timerId); timerId = null;
    const used = TIME_LIMIT - state.timeLeft;
    $('endKicker').textContent = wonGame ? 'You escaped' : 'The chime sounds';
    $('endTitle').textContent = wonGame ? 'The vault door swings open' : 'Locked in with the ticking';
    $('endText').textContent = wonGame
      ? 'Daylight, street noise, freedom. Behind you, three locks sit open and a stopped clock keeps its secret at 4:17.'
      : 'Ten minutes gone. The clockmaker will find you in the morning, still staring at four coloured stripes.';
    $('endStats').innerHTML = `
      <div><span>Time ${wonGame ? 'used' : 'survived'}</span><strong>${fmtTime(used)}</strong></div>
      <div><span>Locks open</span><strong>${locksOpen(state)} / 3</strong></div>
      <div><span>Hints used</span><strong>${state.hintsUsed}</strong></div>
      <div><span>Moves</span><strong>${state.moves}</strong></div>`;
    $('endCard').hidden = false;
    render();
  }

  function startGame() {
    state = freshState();
    state.started = true;
    $('titleCard').style.display = 'none';
    $('endCard').hidden = true;
    closeModal();
    say('The door clicks shut behind you. Somewhere, a clock that stopped long ago is still keeping a secret. Click objects to examine them.');
    clearInterval(timerId);
    timerId = setInterval(() => {
      if (!state.started || state.won || state.lost) return;
      state.timeLeft--;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0; state.lost = true;
        playEvent('buzz'); endGame(false);
      }
      render();
    }, 1000);
    render();
  }

  document.querySelectorAll('.hotspot').forEach((el) => {
    const fire = () => {
      const action = el.dataset.action;
      // after the compartment opens, clicking the bookshelf area takes the screwdriver:
      doAction(action);
    };
    el.addEventListener('click', fire);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); } });
  });
  // compartment + books live inside the shelf; delegate after build
  buildBooks();
  document.querySelectorAll('.book').forEach((el) => {
    const fire = () => {
      if (state.compartmentOpen && !state.screwdriverTaken) doAction('compartment');
      else doAction('book', el.dataset.book);
    };
    el.addEventListener('click', fire);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); } });
  });
  $('compartment').addEventListener('click', () => doAction('compartment'));

  $('startBtn').addEventListener('click', startGame);
  $('againBtn').addEventListener('click', startGame);
  $('restartBtn').addEventListener('click', startGame);
  $('hintBtn').addEventListener('click', () => doAction('hint'));
  $('journalBtn').addEventListener('click', openJournal);
  $('soundBtn').addEventListener('click', () => {
    soundOn = !soundOn;
    $('soundBtn').textContent = soundOn ? 'Sound on' : 'Sound off';
    $('soundBtn').setAttribute('aria-pressed', String(soundOn));
  });

  /* Screenshot staging: ?shot=cover|room|keypad|win renders a real mid-game state
     through the same act() path a player uses — no faked pixels. */
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot) {
    startGame();
    clearInterval(timerId); timerId = null;
    const seq = {
      cover: [],
      room: [['painting'], ['clock'], ['book', 'crimson'], ['book', 'azure'], ['book', 'amber'], ['book', 'verdant'], ['compartment'], ['vent'], ['vent']],
      keypad: [['painting'], ['book', 'crimson'], ['book', 'azure'], ['book', 'amber'], ['book', 'verdant'], ['compartment'], ['vent'], ['vent'], ['torch']],
      win: [['painting'], ['clock'], ['book', 'crimson'], ['book', 'azure'], ['book', 'amber'], ['book', 'verdant'],
            ['compartment'], ['vent'], ['vent'], ['torch']],
    }[shot] || [];
    seq.forEach(([a, arg]) => act(state, a, arg));
    if (shot === 'keypad' || shot === 'win') {
      state.selected = 'battery'; act(state, 'combine', 'torch');
      state.selected = 'torch'; act(state, 'painting');
    }
    if (shot === 'win') {
      act(state, 'safeCode', SAFE_CODE); act(state, 'safe');
      act(state, 'dial', [0, 4]); act(state, 'dial', [1, 1]); act(state, 'dial', [2, 7]);
      act(state, 'cabinet'); state.selected = 'fuse'; act(state, 'fusebox');
      state.selected = 'key'; act(state, 'door');
      state.timeLeft = 372;
      endGame(true);
      say('The ornate key turns like it was machined yesterday. You are out!');
    }
    if (shot === 'room') say('Click — click — click — CLUNK. The compartment is open and the vent hides something green.');
    if (shot === 'keypad') { say('Under ultraviolet light: 3 · 8 · 1 · 4. Now the keypad safe.'); openKeypad(); }
    if (shot === 'cover') { state.started = false; $('titleCard').style.display = 'flex'; }
    render();
  } else {
    render();
  }

  window.__vault = { get state() { return state; }, act, startGame, locksOpen, objectiveIndex };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { freshState, act, locksOpen, objectiveIndex, BOOK_ORDER, SAFE_CODE, DIAL_CODE, ITEMS, OBJECTIVES, HINTS };
}
