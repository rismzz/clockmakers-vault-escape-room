// Headless playtest: drives the exact act() state machine the browser uses.
// Run: node tests/solve.test.mjs   (exit 0 = every assertion passed)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { freshState, act, locksOpen, objectiveIndex } = require('../game/game.js');

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name); }
}

// --- the full solution, start to escape ---
const s = freshState(); s.started = true;
check('painting clue recorded', act(s, 'painting').ok && s.journal.length === 1);
check('clock clue recorded', act(s, 'clock').ok);
check('note clue recorded', act(s, 'note').ok);
check('wrong book resets progress', !act(s, 'book', 'azure').ok && s.bookProgress.length === 0);
check('book 1 crimson', act(s, 'book', 'crimson').ok);
check('book 2 azure', act(s, 'book', 'azure').ok);
check('book 3 amber', act(s, 'book', 'amber').ok);
const lock1 = act(s, 'book', 'verdant');
check('lock 1 compartment opens', lock1.ok && s.compartmentOpen && locksOpen(s) === 1);
check('take screwdriver', act(s, 'compartment').ok && s.inventory.includes('screwdriver'));
check('vent needs second click for battery', act(s, 'vent').ok && s.ventOpen && !s.batteryTaken);
check('take battery', act(s, 'vent').ok && s.inventory.includes('battery'));
check('take UV torch', act(s, 'torch').ok && s.inventory.includes('torch'));
s.selected = 'torch';
check('dead torch reveals nothing', !act(s, 'painting').ok && !s.uvSeen);
s.selected = 'battery';
check('battery + torch combine', act(s, 'combine', 'torch').ok && s.torchPowered && !s.inventory.includes('battery'));
check('UV reveals safe code', act(s, 'painting').ok && s.uvSeen);
check('wrong safe code rejected', !act(s, 'safeCode', '0000').ok && !s.safeOpen);
check('lock 2 safe opens with 3814', act(s, 'safeCode', '3814').ok && s.safeOpen && locksOpen(s) === 2);
check('take ornate key', act(s, 'safe').ok && s.inventory.includes('key'));
check('door refuses without power', !act(s, 'door').ok && !s.won);
act(s, 'dial', [0, 4]); act(s, 'dial', [1, 1]);
check('dial 4-1-0 stays shut', !s.cabinetOpen);
check('lock 3 cabinet opens at 4-1-7', act(s, 'dial', [2, 7]).ok && s.cabinetOpen && locksOpen(s) === 3);
check('take fuse', act(s, 'cabinet').ok && s.inventory.includes('fuse'));
s.selected = 'fuse';
check('fuse restores power', act(s, 'fusebox').ok && s.powerOn && !s.inventory.includes('fuse'));
s.selected = 'key';
check('ornate key opens door — escaped', act(s, 'door').ok && s.won && s.doorOpen);
check('objective complete', objectiveIndex(s) === 6);

// --- guard rails ---
const t = freshState(); t.started = true;
check('vent shut without screwdriver', !act(t, 'vent').ok);
check('safe code cannot be brute-forced by luck', !act(t, 'safeCode', '1234').ok);
check('fusebox empty-handed refused', !act(t, 'fusebox').ok);
check('hint costs time and count', (() => { const before = t.timeLeft; const r = act(t, 'hint'); return r.ok && t.hintsLeft === 2 && t.timeLeft === before - 30; })());
t.hintsLeft = 0;
check('hints exhaust', !act(t, 'hint').ok);
check('dial wraps 9->0', (() => { act(t, 'dial', [0, 10]); return t.dials[0] === 0; })());

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
