/* ==========================================================================
   NowDatz SAVE SYSTEM  ·  shared/nd_save_v2.js  ·  schemaVersion 2
   One save for the whole site. No requests, no audio, no dependencies.

   INCLUDE (path depends on where the page lives):
     <script src="../shared/nd_save_v2.js"></script>        campfire/, onboarding/, datz/
     <script src="../../shared/nd_save_v2.js"></script>     areas/<name>/

   STORAGE: one localStorage key, 'nowdatz.save.v2':
     { kind:'nowdatz-save', schemaVersion:2, active:1, rev, updatedAt, slots:{ '1':profile, '2':profile|null, '3':profile|null } }
   Old keys (nowdatz.character.v1, nowdatz.fishdat.v1, nd_ow_*, ...) are READ once to
   build slot 1 and are never deleted. See docs/save_audit_v1.md.

   PROFILE (per slot):
     character  { avatar, name, gender, cosmetics{hat,top,color,weapon,shirt}, legacy{} }
     inventory  { items{ id:count }, meta{ id:{name,r,icon} } }
     currency   { coins, earned, spent }
     quests     { active{ id:{title,goal,progress,startedAt} }, completed{ id:ts }, progress{ event:n }, engine{} }
     progression{ xp, state{} }                      (hub level system, via NDProgress adapter)
     areas      { hub, fishing, openworld, platformer, campsite, resets, basement, bargain, ... }
     scores     { area:{ best, last, plays, lastAt, history[] } }
     unlocks    { achievements{ id:{at} }, rewards{}, equipped{} }
     settings   { sound, music, reducedMotion, quality, smokeBreaks }
     flags      { ... }   meta { createdAt, updatedAt, lastPlayedAt, legacyImported, visits{} }

   API  window.NDSave
     load() save(opts) flush() get(path,def) set(path,val) update(path,fn) on(event,cb)->off
     addItem(id,n,meta) removeItem(id,n) hasItem(id,n) itemCount(id) items()
     addCoins(n,why) spendCoins(n,why) coins()
     questStart(id,info) questProgress(id,n) questComplete(id,reward) questStatus(id)
     recordScore(area,score,opts) unlock(id,info) visit(area)
     exportCode() importCode(str,opts) resetSlot(slot)
     slots() useSlot(n,opts) copySlot(from,to) activeSlot()
     setCharacter(obj) character() avatars AVATARS avatarFor(id) owFor(id)
     adapter(path) -> {load,save}  (for NDProgress / NowDatzQuests setAdapter)
     mountHud(opts) openPanel(opts) importLegacy()
   Paths are dot strings ('currency.coins') or arrays (['unlocks','rewards','title.scout']).
   Events: 'change' (any), plus 'character' 'inventory' 'coins' 'quests' 'scores' 'settings'
           'unlocks' 'areas' 'progression' 'item' 'score' 'quest' 'slot' 'import' 'load' 'external'.
   ========================================================================== */
(function () {
  'use strict';
  if (window.NDSave) return;

  var SCHEMA = 2, KEY = 'nowdatz.save.v2', MAXSLOTS = 3, MAX_CODE = 1500000, MAX_COINS = 999999999, MAX_STACK = 9999;
  var DANGER = { '__proto__': 1, 'constructor': 1, 'prototype': 1 };

  /* ---------- avatars: one catalogue for hub picker, onboarding and open world ---------- */
  var AVATARS = [
    { id: 'blonde',   name: 'Blonde Dat',       gender: 'boy',  skin: '#f1c9a0', hair: '#f0cf5a', style: 'short', ow: 'blonde',   from: 'onboarding+openworld (Blonde Bold)' },
    { id: 'dark',     name: 'Dark Dat',         gender: 'boy',  skin: '#8a5a3a', hair: '#1c120c', style: 'short', ow: 'hood',     from: 'onboarding' },
    { id: 'ginger',   name: 'Ginger Dat',       gender: 'girl', skin: '#f4d2b2', hair: '#c4501c', style: 'long',  ow: 'red',      from: 'onboarding' },
    { id: 'hat',      name: 'Hat Dat',          gender: 'boy',  skin: '#d9a273', hair: '#3a2316', style: 'hat',   ow: 'knight',   from: 'onboarding' },
    { id: 'long',     name: 'Long Dat',         gender: 'girl', skin: '#c68b5f', hair: '#241713', style: 'long',  ow: 'brunette', from: 'onboarding' },
    { id: 'shiny',    name: 'Shiny Dat',        gender: 'boy',  skin: '#5c3a26', hair: '#5c3a26', style: 'bald',  ow: 'knight',   from: 'onboarding' },
    { id: 'rowan',    name: 'Rowan',            gender: 'boy',  skin: '#e2b08a', hair: '#644022', style: 'short', ow: 'knight',   from: 'hub picker' },
    { id: 'jax',      name: 'Jax',              gender: 'boy',  skin: '#7a5036', hair: '#1a1614', style: 'short', ow: 'hood',     from: 'hub picker' },
    { id: 'ivy',      name: 'Ivy',              gender: 'girl', skin: '#eec6a6', hair: '#9a4020', style: 'long',  ow: 'brunette', from: 'hub picker' },
    { id: 'nova',     name: 'Nova',             gender: 'girl', skin: '#aa704c', hair: '#201a1a', style: 'long',  ow: 'red',      from: 'hub picker' },
    { id: 'brunette', name: 'Chestnut Scout',   gender: 'girl', skin: '#e3b48c', hair: '#4a2a16', style: 'long',  ow: 'brunette', from: 'openworld' },
    { id: 'red',      name: 'Copper Ranger',    gender: 'girl', skin: '#f2cfae', hair: '#c4561c', style: 'long',  ow: 'red',      from: 'openworld' },
    { id: 'hood',     name: 'Hooded Wanderer',  gender: 'boy',  skin: '#1a1210', hair: '#4b4038', style: 'hood',  ow: 'hood',     from: 'openworld' },
    { id: 'knight',   name: 'Stone Knight',     gender: 'boy',  skin: '#d9a97c', hair: '#9a9aa0', style: 'helm',  ow: 'knight',   from: 'openworld' }
  ];
  var AVBY = {}; AVATARS.forEach(function (a) { AVBY[a.id] = a; });
  var ONB_IDS = ['blonde', 'dark', 'ginger', 'hat', 'long', 'shiny'];          // onboarding AVS order
  var OW_IDS = ['blonde', 'brunette', 'red', 'hood', 'knight'];                // open world CHARS order
  function avatarFor(id) { return AVBY[id] || null; }
  function owFor(id) { var a = AVBY[id]; return a ? a.ow : 'blonde'; }

  /* ---------- small helpers ---------- */
  function now() { return Date.now(); }
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function num(x, max, min) { x = +x; if (!isFinite(x)) x = 0; return Math.max(min || 0, Math.min(max == null ? 1e12 : max, x)); }
  function int(x, max) { return Math.floor(num(x, max)); }
  function str(x, n) { return String(x == null ? '' : x).slice(0, n || 80); }
  function cleanId(id) { return String(id == null ? '' : id).replace(/[^A-Za-z0-9_.:\-]/g, '').slice(0, 64); }
  function parts(path) {
    if (Array.isArray(path)) return path.map(String);
    if (path == null || path === '') return [];
    return String(path).split('.');
  }
  function safeParts(p) { for (var i = 0; i < p.length; i++) if (DANGER[p[i]]) return false; return true; }
  // strip prototype-pollution keys anywhere in imported data
  function scrub(x, depth) {
    depth = depth || 0; if (depth > 12) return null;
    if (Array.isArray(x)) return x.map(function (v) { return scrub(v, depth + 1); });
    if (isObj(x)) { var o = {}; Object.keys(x).forEach(function (k) { if (!DANGER[k]) o[k] = scrub(x[k], depth + 1); }); return o; }
    return x;
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function hash8(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ('00000000' + (h >>> 0).toString(16)).slice(-8); }
  function b64enc(s) { return btoa(unescape(encodeURIComponent(s))); }
  function b64dec(s) { return decodeURIComponent(escape(atob(s))); }

  /* ---------- raw storage (memory fallback if localStorage is blocked) ---------- */
  var mem = {}, persistent = true;
  function rawGet(k) { try { return localStorage.getItem(k); } catch (e) { persistent = false; return mem[k] == null ? null : mem[k]; } }
  function rawSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { persistent = false; mem[k] = v; return false; } }
  function rd(k) { var t = rawGet(k); if (t == null) return undefined; try { return JSON.parse(t); } catch (e) { return t; } }

  /* ---------- profile shape ---------- */
  function reduceDefault() { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function freshProfile(slot) {
    var t = now();
    return {
      schemaVersion: SCHEMA, slot: slot || 1,
      character: { avatar: '', name: '', gender: '', cosmetics: {}, legacy: {} },
      inventory: { items: {}, meta: {} },
      currency: { coins: 0, earned: 0, spent: 0 },
      quests: { active: {}, completed: {}, progress: {}, engine: null },
      progression: { xp: 0, state: null },
      areas: { hub: {}, fishing: { caught: {}, casts: 0, total: 0 }, openworld: { pos: null, spots: [], edits: [], hotbar: 0 }, platformer: {}, campsite: {}, resets: {}, basement: {}, bargain: {} },
      scores: {},
      unlocks: { achievements: {}, rewards: {}, equipped: {} },
      settings: { sound: true, music: true, reducedMotion: reduceDefault(), quality: 'auto', smokeBreaks: true },
      flags: {},
      meta: { createdAt: t, updatedAt: t, lastPlayedAt: t, legacyImported: 0, visits: {} }
    };
  }
  // force every section to the right type, keep unknown extras, clamp numbers
  function sanitize(p, slot) {
    var f = freshProfile(slot || (p && p.slot) || 1);
    if (!isObj(p)) return f;
    p = scrub(p);
    var s = Object.assign({}, p);
    ['character', 'inventory', 'currency', 'quests', 'progression', 'areas', 'scores', 'unlocks', 'settings', 'flags', 'meta'].forEach(function (k) {
      s[k] = isObj(p[k]) ? Object.assign({}, f[k], p[k]) : f[k];
    });
    s.schemaVersion = SCHEMA; s.slot = slot || +p.slot || 1;
    var c = s.character; c.avatar = AVBY[c.avatar] ? c.avatar : (c.avatar ? str(c.avatar, 24) : ''); c.name = str(c.name, 16); c.gender = str(c.gender, 8);
    c.cosmetics = isObj(c.cosmetics) ? c.cosmetics : {}; c.legacy = isObj(c.legacy) ? c.legacy : {};
    var inv = s.inventory; inv.items = isObj(inv.items) ? inv.items : {}; inv.meta = isObj(inv.meta) ? inv.meta : {};
    Object.keys(inv.items).forEach(function (k) { var n = int(inv.items[k], MAX_STACK); if (n > 0) inv.items[k] = n; else delete inv.items[k]; });
    var cu = s.currency; cu.coins = int(cu.coins, MAX_COINS); cu.earned = int(cu.earned, 1e12); cu.spent = int(cu.spent, 1e12);
    var q = s.quests; q.active = isObj(q.active) ? q.active : {}; q.completed = isObj(q.completed) ? q.completed : {}; q.progress = isObj(q.progress) ? q.progress : {}; if (!isObj(q.engine)) q.engine = null;
    s.progression.xp = int(s.progression.xp, 1e7); if (!isObj(s.progression.state)) s.progression.state = null;
    ['hub', 'fishing', 'openworld', 'platformer', 'campsite', 'resets', 'basement', 'bargain'].forEach(function (k) { if (!isObj(s.areas[k])) s.areas[k] = clone(f.areas[k]); });
    var u = s.unlocks; u.achievements = isObj(u.achievements) ? u.achievements : {}; u.rewards = isObj(u.rewards) ? u.rewards : {}; u.equipped = isObj(u.equipped) ? u.equipped : {};
    var st = s.settings; st.sound = st.sound !== false; st.music = st.music !== false; st.reducedMotion = !!st.reducedMotion; st.smokeBreaks = st.smokeBreaks !== false; st.quality = str(st.quality || 'auto', 8);
    var m = s.meta; m.createdAt = +m.createdAt || now(); m.updatedAt = +m.updatedAt || m.createdAt; m.lastPlayedAt = +m.lastPlayedAt || m.updatedAt; m.visits = isObj(m.visits) ? m.visits : {};
    return s;
  }

  /* ---------- container (3 slots + active) ---------- */
  var C = null, dirty = false, timer = 0, listeners = {}, hud = null;

  function emptyContainer() { return { kind: 'nowdatz-save', schemaVersion: SCHEMA, active: 1, rev: 0, updatedAt: now(), slots: { '1': null, '2': null, '3': null } }; }
  function readContainer() {
    var raw = rawGet(KEY), c = null;
    if (raw) { try { c = JSON.parse(raw); } catch (e) { c = null; } }
    if (!isObj(c) || !isObj(c.slots)) return null;
    // future schema migrations hook in here: if (c.schemaVersion < 3) {...}
    var out = emptyContainer(); out.rev = +c.rev || 0; out.updatedAt = +c.updatedAt || now();
    out.active = Math.min(MAXSLOTS, Math.max(1, int(c.active) || 1));
    for (var i = 1; i <= MAXSLOTS; i++) out.slots[i] = isObj(c.slots[i]) ? sanitize(c.slots[i], i) : null;
    return out;
  }
  function P() { var p = C.slots[C.active]; if (!p) p = C.slots[C.active] = freshProfile(C.active); return p; }

  function emit(name, detail) {
    var arr = listeners[name]; if (!arr) return;
    arr.slice().forEach(function (cb) { try { cb(detail, name); } catch (e) { if (window.console) console.warn('NDSave listener', e); } });
  }
  var ALIAS = { currency: 'coins' };
  function changed(path, value, extra) {
    var top = parts(path)[0] || '';
    markDirty();
    var d = { path: Array.isArray(path) ? path.join('.') : String(path || ''), value: value, top: top };
    if (extra) for (var k in extra) d[k] = extra[k];
    emit('change', d);
    if (top) { emit(top, d); if (ALIAS[top]) emit(ALIAS[top], d); }
    try { window.dispatchEvent(new CustomEvent('nd:save-change', { detail: d })); } catch (e) {}
  }
  function markDirty() {
    var p = P(); p.meta.updatedAt = now(); dirty = true;
    clearTimeout(timer); timer = setTimeout(flush, 300);
  }

  /* ---------- load / save ---------- */
  function load() {
    var c = readContainer(), fresh = false;
    if (!c) { c = emptyContainer(); fresh = true; }
    C = c;
    var p = P();
    if (fresh || !p.meta.legacyImported) { importLegacy(true); }
    dirty = fresh || dirty; if (fresh) { markDirty(); flush(); }
    emit('load', { slot: C.active }); emit('change', { path: '', top: '', load: true });
    return clone(p);
  }
  function flush() {
    clearTimeout(timer); timer = 0;
    if (!C) return false;
    if (!dirty) return true;
    C.rev++; C.updatedAt = now();
    var ok = rawSet(KEY, JSON.stringify(C));
    dirty = false; emit('saved', { rev: C.rev, ok: ok });
    return ok;
  }
  // save() = debounced autosave; save({now:true}) = write immediately
  function save(opts) { if (!C) load(); dirty = true; if (opts && opts.now) return flush(); clearTimeout(timer); timer = setTimeout(flush, 300); return true; }

  /* ---------- get / set / update / on ---------- */
  function walk(root, p) { var o = root; for (var i = 0; i < p.length; i++) { if (o == null || typeof o !== 'object') return undefined; o = o[p[i]]; } return o; }
  function get(path, def) {
    if (!C) load();
    var v = walk(P(), parts(path)); return v === undefined ? def : clone(v);
  }
  function set(path, val) {
    if (!C) load();
    var p = parts(path); if (!p.length || !safeParts(p)) return false;
    if (p[0] === 'schemaVersion' || p[0] === 'slot') return false;
    var o = P();
    for (var i = 0; i < p.length - 1; i++) { if (!isObj(o[p[i]]) && !Array.isArray(o[p[i]])) o[p[i]] = {}; o = o[p[i]]; }
    var last = p[p.length - 1], v = clone(val);
    if (JSON.stringify(o[last]) === JSON.stringify(v)) return true;      // no-op writes don't churn
    if (v === undefined) delete o[last]; else o[last] = v;
    changed(path, v); return true;
  }
  function update(path, fn) {
    var cur = get(path), r = fn(cur);
    return set(path, r === undefined ? cur : r);
  }
  function on(name, cb) {
    if (typeof cb !== 'function') return function () {};
    (listeners[name] = listeners[name] || []).push(cb);
    return function () { var a = listeners[name] || []; var i = a.indexOf(cb); if (i >= 0) a.splice(i, 1); };
  }

  /* ---------- inventory ---------- */
  function itemCount(id) { id = cleanId(id); return int(walk(P(), ['inventory', 'items', id]) || 0); }
  function addItem(id, n, meta) {
    if (!C) load(); id = cleanId(id); if (!id) return 0;
    n = int(n == null ? 1 : n, MAX_STACK); if (n < 1) return itemCount(id);
    var p = P(), cur = int(p.inventory.items[id] || 0), next = Math.min(MAX_STACK, cur + n);
    p.inventory.items[id] = next;
    if (isObj(meta)) { var m = p.inventory.meta[id] = Object.assign({}, p.inventory.meta[id], { name: str(meta.name || id, 40), r: str(meta.r || '', 12), icon: str(meta.icon || '', 24) }); if (!m.name) m.name = id; }
    changed(['inventory', 'items', id], next, { id: id, delta: next - cur });
    emit('item', { id: id, count: next, delta: next - cur, name: (p.inventory.meta[id] || {}).name || id });
    return next;
  }
  function removeItem(id, n) {
    if (!C) load(); id = cleanId(id); n = int(n == null ? 1 : n, MAX_STACK); if (n < 1) return true;
    var p = P(), cur = int(p.inventory.items[id] || 0); if (cur < n) return false;
    var next = cur - n; if (next > 0) p.inventory.items[id] = next; else delete p.inventory.items[id];
    changed(['inventory', 'items', id], next, { id: id, delta: -n }); emit('item', { id: id, count: next, delta: -n });
    return true;
  }
  function hasItem(id, n) { return itemCount(id) >= int(n == null ? 1 : n, MAX_STACK); }
  function items() {
    if (!C) load(); var p = P();
    return Object.keys(p.inventory.items).map(function (id) { var m = p.inventory.meta[id] || {}; return { id: id, count: p.inventory.items[id], name: m.name || humanize(id), r: m.r || '', icon: m.icon || '' }; })
      .sort(function (a, b) { return b.count - a.count || (a.name < b.name ? -1 : 1); });
  }
  function humanize(id) { return String(id).replace(/^(fish|q)[_:]/, '').replace(/[_\-.:]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }

  /* ---------- coins ---------- */
  function coins() { if (!C) load(); return int(P().currency.coins, MAX_COINS); }
  function addCoins(n, why) {
    if (!C) load(); n = int(n, 1e9); if (n < 1) return coins();
    var c = P().currency, next = Math.min(MAX_COINS, int(c.coins) + n);
    c.earned = int(c.earned) + (next - int(c.coins)); c.coins = next;
    changed('currency.coins', next, { delta: n, why: why || '' }); return next;
  }
  function spendCoins(n, why) {
    if (!C) load(); n = int(n, 1e9); if (n < 1) return true;
    var c = P().currency; if (int(c.coins) < n) return false;
    c.coins = int(c.coins) - n; c.spent = int(c.spent) + n;
    changed('currency.coins', c.coins, { delta: -n, why: why || '' }); return true;
  }

  /* ---------- quests ---------- */
  function applyReward(r) {
    if (!isObj(r)) return;
    if (r.coins) addCoins(r.coins, 'quest');
    if (isObj(r.items)) Object.keys(r.items).forEach(function (id) { addItem(id, r.items[id], r.meta && r.meta[id]); });
    if (r.xp) { var st = walk(P(), ['progression', 'xp']) || 0; set('progression.xp', st + int(r.xp, 1e6)); }
  }
  function questStart(id, info) {
    if (!C) load(); id = cleanId(id); if (!id) return false;
    var q = P().quests; if (q.completed[id] || q.active[id]) return false;
    info = isObj(info) ? info : {};
    q.active[id] = { title: str(info.title || id, 60), goal: Math.max(1, int(info.goal || 1, 1e6)), progress: 0, startedAt: now(), reward: isObj(info.reward) ? clone(info.reward) : null, auto: info.auto !== false };
    changed(['quests', 'active', id], q.active[id]); emit('quest', { id: id, state: 'started' }); return true;
  }
  function questProgress(id, n) {
    if (!C) load(); id = cleanId(id); var a = P().quests.active[id]; if (!a) return null;
    n = int(n == null ? 1 : n, 1e6); if (n < 1) return a.progress;
    a.progress = Math.min(a.goal, a.progress + n);
    changed(['quests', 'active', id, 'progress'], a.progress); emit('quest', { id: id, state: 'progress', progress: a.progress, goal: a.goal });
    if (a.progress >= a.goal && a.auto !== false) questComplete(id);
    return a.progress;
  }
  function questComplete(id, reward) {
    if (!C) load(); id = cleanId(id); if (!id) return false;
    var q = P().quests; if (q.completed[id]) return false;
    var a = q.active[id], r = reward || (a && a.reward);
    delete q.active[id]; q.completed[id] = now();
    changed(['quests', 'completed', id], q.completed[id]); applyReward(r); emit('quest', { id: id, state: 'completed', reward: r || null });
    return true;
  }
  function questStatus(id) {
    if (!C) load(); id = cleanId(id); var q = P().quests;
    if (q.completed[id]) return { state: 'completed', at: q.completed[id] };
    if (q.active[id]) return { state: 'active', progress: q.active[id].progress, goal: q.active[id].goal };
    return { state: 'none' };
  }

  /* ---------- scores / unlocks / visits ---------- */
  // recordScore('platformer', 1200) ; recordScore('fishing-time', 41, {lowerIsBetter:true})
  function recordScore(area, score, opts) {
    if (!C) load(); area = cleanId(area); score = +score; if (!area || !isFinite(score)) return null;
    opts = opts || {}; var sc = P().scores, r = sc[area] = isObj(sc[area]) ? sc[area] : { best: null, last: null, plays: 0, lastAt: 0, history: [] };
    var better = r.best == null || (opts.lowerIsBetter ? score < r.best : score > r.best);
    r.last = score; r.plays = int(r.plays) + 1; r.lastAt = now();
    if (better) r.best = score;
    r.history = (Array.isArray(r.history) ? r.history : []).concat([[r.lastAt, score]]).slice(-10);
    changed(['scores', area], r); emit('score', { area: area, score: score, best: r.best, isBest: better });
    return { area: area, score: score, best: r.best, isBest: better, plays: r.plays };
  }
  function unlock(id, info) {
    if (!C) load(); id = cleanId(id); if (!id) return false; var u = P().unlocks.achievements; if (u[id]) return false;
    u[id] = Object.assign({ at: now() }, isObj(info) ? { title: str(info.title, 60) } : {});
    changed(['unlocks', 'achievements', id], u[id]); emit('unlock', { id: id }); return true;
  }
  function visit(area) {
    if (!C) load(); area = cleanId(area); if (!area) return 0;
    var v = P().meta.visits; v[area] = int(v[area]) + 1; P().meta.lastPlayedAt = now();
    changed(['meta', 'visits', area], v[area]); return v[area];
  }

  /* ---------- character ---------- */
  function character() { if (!C) load(); return clone(P().character); }
  function setCharacter(o) {
    if (!C) load(); if (!isObj(o)) return false;
    var c = P().character, a = o.avatar != null ? str(o.avatar, 24) : c.avatar;
    var next = { avatar: a, name: o.name != null ? str(o.name, 16) : c.name, gender: o.gender != null ? str(o.gender, 8) : (AVBY[a] ? AVBY[a].gender : c.gender),
      cosmetics: Object.assign({}, c.cosmetics, isObj(o.cosmetics) ? o.cosmetics : {}), legacy: c.legacy };
    return set('character', next);
  }

  /* ---------- slots ---------- */
  function activeSlot() { if (!C) load(); return C.active; }
  function summary(p) {
    if (!p) return null; var a = AVBY[p.character.avatar];
    return { avatar: p.character.avatar, avatarName: a ? a.name : '', name: p.character.name, coins: p.currency.coins, items: Object.keys(p.inventory.items).reduce(function (n, k) { return n + p.inventory.items[k]; }, 0),
      fishFound: Object.keys((p.areas.fishing || {}).caught || {}).length, quests: Object.keys(p.quests.completed).length, updatedAt: p.meta.updatedAt, createdAt: p.meta.createdAt };
  }
  function slots() { if (!C) load(); var out = []; for (var i = 1; i <= MAXSLOTS; i++) out.push({ slot: i, active: i === C.active, empty: !C.slots[i], summary: summary(C.slots[i]) }); return out; }
  function useSlot(n, opts) {
    if (!C) load(); n = int(n); if (n < 1 || n > MAXSLOTS) return false;
    flush();
    if (!C.slots[n]) { if (opts && opts.create === false) return false; C.slots[n] = freshProfile(n); C.slots[n].meta.legacyImported = now(); }
    C.active = n; dirty = true; flush();
    emit('slot', { slot: n }); emit('change', { path: '', top: '', slot: n }); return true;
  }
  function copySlot(from, to) {
    if (!C) load(); from = int(from); to = int(to);
    if (from < 1 || from > MAXSLOTS || to < 1 || to > MAXSLOTS || from === to || !C.slots[from]) return false;
    C.slots[to] = sanitize(clone(C.slots[from]), to); dirty = true; flush(); emit('slot', { slot: C.active }); return true;
  }
  // wipe a slot back to a brand-new profile (old localStorage keys are untouched and NOT re-imported)
  function resetSlot(n) {
    if (!C) load(); n = n == null ? C.active : int(n); if (n < 1 || n > MAXSLOTS) return false;
    var f = freshProfile(n); f.meta.legacyImported = now(); C.slots[n] = f; dirty = true; flush();
    emit('slot', { slot: n, reset: true }); emit('change', { path: '', top: '', reset: true }); return true;
  }

  /* ---------- export / import code ---------- */
  function exportCode(slot) {
    if (!C) load(); slot = slot ? int(slot) : C.active; var p = C.slots[slot]; if (!p) return '';
    flush();
    var json = JSON.stringify({ kind: 'nowdatz-save-export', schemaVersion: SCHEMA, exportedAt: now(), profile: p });
    return 'NDS2.' + b64enc(json) + '.' + hash8(json);
  }
  function importCode(code, opts) {
    if (!C) load(); opts = opts || {};
    try {
      var s = String(code == null ? '' : code).replace(/\s+/g, '');
      if (!s) return { ok: false, error: 'Paste a save code first.' };
      if (s.length > MAX_CODE) return { ok: false, error: 'That code is too big to be a NowDatz save.' };
      var sum = null;
      if (s.indexOf('NDS2.') === 0) { var seg = s.split('.'); s = seg[1] || ''; sum = seg[2] || null; }
      var json; try { json = b64dec(s); } catch (e) { return { ok: false, error: 'That does not look like a save code.' }; }
      if (sum && hash8(json) !== sum) return { ok: false, error: 'Code looks damaged (checksum mismatch). Copy it again.' };
      var o; try { o = JSON.parse(json); } catch (e) { return { ok: false, error: 'That does not look like a save code.' }; }
      var prof = o && o.kind === 'nowdatz-save-export' ? o.profile : (o && o.schemaVersion ? o : null);
      if (!isObj(prof)) return { ok: false, error: 'No save found inside that code.' };
      if ((+prof.schemaVersion || 0) > SCHEMA) return { ok: false, error: 'That save is from a newer version of NowDatz.' };
      var slot = opts.slot ? int(opts.slot) : C.active; if (slot < 1 || slot > MAXSLOTS) slot = C.active;
      var clean = sanitize(prof, slot); clean.meta.legacyImported = clean.meta.legacyImported || now(); clean.meta.updatedAt = now();
      C.slots[slot] = clean; dirty = true; flush();
      emit('import', { slot: slot }); emit('slot', { slot: C.active, imported: true }); emit('change', { path: '', top: '', imported: true });
      return { ok: true, slot: slot, summary: summary(clean) };
    } catch (e) { return { ok: false, error: 'Could not read that code.' }; }
  }

  /* ---------- adapters for NDProgress / NowDatzQuests ---------- */
  function adapter(path) {
    return { load: function () { return get(path, null); }, save: function (o) { set(path, o); } };
  }

  /* ---------- legacy migration (reads old keys, never deletes) ---------- */
  function importLegacy(auto) {
    if (!C) { load(); return; }
    var p = P(), got = [];
    function fill(path, val) { var cur = walk(p, parts(path)); if (val === undefined || val === null) return; var empty = cur == null || cur === '' || (isObj(cur) && !Object.keys(cur).length) || (Array.isArray(cur) && !cur.length) || cur === false; if (empty) { setRaw(path, val); } }
    function setRaw(path, val) { var pp = parts(path), o = p; for (var i = 0; i < pp.length - 1; i++) { if (!isObj(o[pp[i]])) o[pp[i]] = {}; o = o[pp[i]]; } o[pp[pp.length - 1]] = clone(val); }
    function maxAt(path, val) { val = +val; if (!isFinite(val)) return; var cur = +walk(p, parts(path)) || 0; if (val > cur) setRaw(path, val); }

    // character: newest of hub picker / onboarding / open world
    var pk = rd('nowdatz.character.v1'), ob = rd('nowdatz.onboarding.v1'), owc = rd('nd_ow_char');
    var cands = [];
    if (isObj(pk) && AVBY[pk.base]) cands.push({ t: +pk.savedAt || 2, id: pk.base, name: pk.name, gender: pk.gender, cos: { hat: pk.hat, top: pk.top, color: pk.color, weapon: pk.weapon }, src: 'picker' });
    if (isObj(ob) && ob.done !== false && (ob.avatarIndex != null || ob.name)) cands.push({ t: +ob.at || 1, id: ONB_IDS[ob.avatarIndex | 0] || 'blonde', name: ob.name, cos: { shirt: ob.shirt }, src: 'onboarding' });
    if (typeof owc === 'number' && OW_IDS[owc]) cands.push({ t: 0, id: OW_IDS[owc], src: 'openworld' });
    cands.sort(function (a, b) { return b.t - a.t; });
    if (cands.length && !p.character.avatar) {
      var w = cands[0]; p.character.avatar = w.id; p.character.gender = w.gender || AVBY[w.id].gender;
      p.character.cosmetics = Object.assign({}, p.character.cosmetics, JSON.parse(JSON.stringify(w.cos || {}))); got.push('character:' + w.src);
    }
    if (!p.character.name) { var nm = (pk && pk.name) || (ob && ob.name); if (nm) p.character.name = str(nm, 16); }
    if (isObj(pk)) p.character.legacy.picker = { base: pk.base, savedAt: pk.savedAt };
    if (isObj(ob)) p.character.legacy.onboarding = { avatar: ob.avatar, avatarIndex: ob.avatarIndex, shirt: ob.shirt, at: ob.at };
    if (isObj(ob) && ob.done) p.flags.onboarded = true;
    if (rd('nowdatz.picker.seen.v1')) p.flags.pickerSeen = true;

    // hub level system + quest engine
    var pr = rd('nowdatz.progress.v1');
    if (isObj(pr) && !p.progression.state) { p.progression.state = clone(pr); p.progression.xp = int(pr.xp, 1e7); if (isObj(pr.owned)) fill('unlocks.rewards', pr.owned); if (isObj(pr.equipped)) fill('unlocks.equipped', pr.equipped); got.push('progress'); }
    var qe = rd('nowdatz.quests.v1');
    if (isObj(qe) && !p.quests.engine) {
      p.quests.engine = clone(qe); if (isObj(qe.c)) Object.keys(qe.c).forEach(function (k) { maxAt(['quests', 'progress', k], qe.c[k]); });
      if (isObj(qe.inv)) Object.keys(qe.inv).forEach(function (id) { var n = int(qe.inv[id], MAX_STACK); if (n > 0 && !p.inventory.items[id]) p.inventory.items[id] = n; });
      if (isObj(qe.aclaim)) Object.keys(qe.aclaim).forEach(function (id) { if (!p.unlocks.achievements[id]) p.unlocks.achievements[id] = { at: +qe.created || now() }; });
      got.push('quests');
    }

    // settings
    var se = rd('nowdatz.settings.v7');
    if (isObj(se)) {
      if (se.calm) p.settings.reducedMotion = true; if (se.music === false) p.settings.music = false;
      if (se.quality) p.settings.quality = str(se.quality, 8); p.areas.hub.mode = se.mode || p.areas.hub.mode; if (se.dial === false) p.areas.hub.dial = false;
      got.push('settings');
    }
    if (isObj(ob) && isObj(ob.prefs)) { if (ob.prefs.calm) p.settings.reducedMotion = true; if (ob.prefs.smoke === false) p.settings.smokeBreaks = false; }
    if (rd('nowdatz.smokebreaks') === 0) p.settings.smokeBreaks = false;
    if (rd('nowdatz.fishdat.v1.snd') === 0) p.settings.sound = false;
    var owq = rd('nd_ow_q'); if (typeof owq === 'string' && p.settings.quality === 'auto' && !se) p.settings.quality = str(owq, 8);

    // hub world
    var hv = rd('nowdatz.house.v11'); if (typeof hv === 'number') fill('areas.hub.house', hv);
    var hs = rd('nowdatz.save.v11'); if (isObj(hs)) fill('areas.hub.world', hs);
    var gl = rd('nowdatz.glowlaga.best'); if (+gl > 0) { var s = p.scores.glowlaga = isObj(p.scores.glowlaga) ? p.scores.glowlaga : { best: null, last: null, plays: 0, lastAt: 0, history: [] }; if (s.best == null || +gl > s.best) s.best = +gl; }

    // fishing
    var fd = rd('nowdatz.fishdat.v1');
    if (isObj(fd) && isObj(fd.caught)) {
      var fc = p.areas.fishing; fc.caught = isObj(fc.caught) ? fc.caught : {};
      Object.keys(fd.caught).forEach(function (id) { var r = fd.caught[id], m = fc.caught[id]; if (!isObj(r)) return; if (!m) fc.caught[id] = { n: int(r.n, 1e6), best: num(r.best, 1e6), first: +r.first || now() }; else { m.n = Math.max(int(m.n), int(r.n, 1e6)); m.best = Math.max(num(m.best), num(r.best, 1e6)); } });
      fc.casts = Math.max(int(fc.casts), int(fd.casts, 1e7)); fc.total = Math.max(int(fc.total), int(fd.total, 1e7)); got.push('fishing');
    }

    // open world
    var oe = rd('nd_ow_edits'); if (Array.isArray(oe) && oe.length) fill('areas.openworld.edits', oe);
    var os = rd('nd_ow_spk2'); if (Array.isArray(os) && os.length) { var set_ = {}; (p.areas.openworld.spots || []).concat(os).forEach(function (k) { set_[String(k).slice(0, 16)] = 1; }); p.areas.openworld.spots = Object.keys(set_); got.push('openworld'); }
    var oh = rd('nd_ow_sel'); if (typeof oh === 'number') p.areas.openworld.hotbar = int(oh, 64);

    // other areas
    var pl = rd('nowdatz.platformer.v1'); if (isObj(pl) && Array.isArray(pl.rows)) fill('areas.platformer.level', pl);
    var cs = rd('nowdatz.campsite.v1'); if (isObj(cs)) fill('areas.campsite', cs);
    var rs = rd('nowdatz.resets.v1'); if (isObj(rs)) fill('areas.resets', rs);
    var bv = rd('nowdatz.vault.prefs.v1'); if (isObj(bv)) fill('areas.basement.prefs', bv);

    p.meta.legacyImported = now(); p.meta.legacyFrom = got;
    dirty = true; if (!auto) { changed('', null, { legacy: got }); flush(); emit('import', { legacy: got }); }
    return got;
  }

  /* ======================================================================
     UI: HUD chip + Save & Load panel. Scoped .ndsv-* styles, no audio, no rainbow.
     ====================================================================== */
  var cssDone = false;
  function css() {
    if (cssDone || !document.head) return; cssDone = true;
    var st = document.createElement('style'); st.id = 'ndsv-css';
    st.textContent =
      '.ndsv-chip{position:fixed;z-index:99980;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 16px);min-height:36px;padding:4px 10px 4px 5px;background:#2a1c11;color:#f3e6cd;border:2px solid #1b120b;border-radius:999px;box-shadow:0 3px 0 #120b06;font:700 14px/1 "Trebuchet MS",system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '.ndsv-chip:hover{border-color:#ff7a2f}.ndsv-chip:focus-visible,.ndsv-btn:focus-visible,.ndsv-av:focus-visible,.ndsv-x:focus-visible,.ndsv-in:focus-visible,.ndsv-tg:focus-visible{outline:3px solid #ffd45e;outline-offset:2px}' +
      '.ndsv-face{display:block;width:26px;height:26px;border-radius:50%;background:#3b2819;flex:none;overflow:hidden}.ndsv-chip .ndsv-n{white-space:nowrap}' +
      '.ndsv-coin{display:inline-block;width:12px;height:12px;border-radius:50%;background:#ffd45e;border:2px solid #b8861f;box-sizing:border-box;margin-right:4px;vertical-align:-1px}' +
      '.ndsv-bag{opacity:.85;font-weight:600;font-size:12px;color:#d9bf98}' +
      '.ndsv-pop{position:fixed;z-index:99981;width:min(280px,calc(100vw - 16px));max-height:60vh;overflow:auto;background:#2a1c11;color:#f3e6cd;border:2px solid #1b120b;border-radius:12px;box-shadow:0 6px 0 #120b06;padding:12px;font:600 14px/1.35 "Trebuchet MS",system-ui,sans-serif}' +
      '.ndsv-pop h3{margin:0 0 6px;font-size:15px;color:#ffd45e}.ndsv-pop ul{list-style:none;margin:6px 0 10px;padding:0}.ndsv-pop li{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed #4a3321}.ndsv-pop .mut{color:#bfae92;font-weight:600}' +
      '.ndsv-btn{font:700 14px/1 "Trebuchet MS",system-ui,sans-serif;color:#2a1c11;background:#ff9a3c;border:2px solid #1b120b;border-radius:8px;padding:9px 12px;min-height:40px;cursor:pointer;box-shadow:0 3px 0 #120b06}.ndsv-btn:hover{background:#ffb05f}.ndsv-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #120b06}' +
      '.ndsv-btn.alt{background:transparent;color:#f3e6cd;border-color:#6b4a2e}.ndsv-btn.alt:hover{border-color:#ff7a2f}.ndsv-btn.warn{background:#a8402a;color:#fff3e0}' +
      '.ndsv-ov{position:fixed;inset:0;z-index:99985;background:rgba(14,9,5,.72);display:flex;align-items:center;justify-content:center;padding:10px}' +
      '.ndsv-panel{width:min(640px,100%);max-height:calc(100vh - 20px);overflow:auto;background:#2a1c11;color:#f3e6cd;border:3px solid #1b120b;border-radius:14px;box-shadow:0 8px 0 #120b06;padding:16px;font:600 14px/1.4 "Trebuchet MS",system-ui,sans-serif}' +
      '.ndsv-panel h2{margin:0;font-size:20px;color:#ffd45e}.ndsv-panel h3{margin:16px 0 8px;font-size:15px;color:#ff9a3c;text-transform:uppercase;letter-spacing:.06em}' +
      '.ndsv-hd{display:flex;align-items:center;justify-content:space-between;gap:8px}.ndsv-x{background:transparent;color:#f3e6cd;border:2px solid #6b4a2e;border-radius:8px;width:40px;height:40px;font:700 18px/1 system-ui;cursor:pointer}' +
      '.ndsv-slots{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.ndsv-slot{background:#3b2819;border:2px solid #1b120b;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px;min-width:0}.ndsv-slot.on{border-color:#ff7a2f;box-shadow:0 0 0 2px rgba(255,122,47,.35)}' +
      '.ndsv-slot b{font-size:13px;color:#ffd45e}.ndsv-slot .mut{color:#bfae92;font-weight:600;font-size:12px;overflow-wrap:anywhere}.ndsv-slot .row{display:flex;gap:6px;flex-wrap:wrap}.ndsv-slot .ndsv-btn{padding:7px 8px;min-height:36px;font-size:13px}' +
      '.ndsv-avs{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}.ndsv-av{background:#3b2819;color:#f3e6cd;border:2px solid #1b120b;border-radius:10px;padding:6px 2px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;font:600 11px/1.1 "Trebuchet MS",system-ui,sans-serif;min-height:64px}' +
      '.ndsv-av[aria-pressed="true"]{border-color:#ff7a2f;background:#4a3020}.ndsv-av .ndsv-face{width:32px;height:32px}' +
      '.ndsv-in{width:100%;box-sizing:border-box;background:#1b120b;color:#f3e6cd;border:2px solid #4a3321;border-radius:8px;padding:9px 10px;font:600 14px/1.3 ui-monospace,Menlo,Consolas,monospace}' +
      'textarea.ndsv-in{min-height:84px;resize:vertical;word-break:break-all}.ndsv-lbl{display:block;margin:0 0 4px;color:#d9bf98;font-size:13px}.ndsv-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center}' +
      '.ndsv-tg{display:flex;align-items:center;gap:8px;min-height:40px}.ndsv-tg input{width:20px;height:20px;accent-color:#ff7a2f}' +
      '.ndsv-msg{min-height:20px;margin-top:8px;color:#ffd45e}.ndsv-msg.bad{color:#ff9a7a}' +
      '@media (max-width:560px){.ndsv-slots{grid-template-columns:1fr}.ndsv-avs{grid-template-columns:repeat(4,1fr)}.ndsv-slot{flex-direction:row;flex-wrap:wrap;align-items:center}}' +
      '@media (prefers-reduced-motion:reduce){.ndsv-btn:active{transform:none}}';
    document.head.appendChild(st);
  }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // tiny blocky face (16x16 SVG) from the catalogue
  function faceSvg(id) {
    var a = AVBY[id], skin = a ? a.skin : '#6b4a2e', hair = a ? a.hair : '#3b2819', st = a ? a.style : 'none', o = '';
    o += '<rect width="16" height="16" fill="#3b2819"/>';
    if (!a) return '<svg class="ndsv-face" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + o + '<rect x="4" y="3" width="8" height="9" fill="#6b4a2e"/><rect x="2" y="12" width="12" height="4" fill="#6b4a2e"/><rect x="7" y="6" width="2" height="3" fill="#2a1c11"/></svg>';
    o += '<rect x="2" y="12" width="12" height="4" fill="#b5532a"/>';
    if (st === 'long') o += '<rect x="3" y="3" width="2" height="10" fill="' + hair + '"/><rect x="11" y="3" width="2" height="10" fill="' + hair + '"/>';
    if (st === 'hood') o += '<rect x="3" y="2" width="10" height="11" fill="' + hair + '"/>';
    o += '<rect x="4" y="3" width="8" height="9" fill="' + skin + '"/>';
    if (st === 'hood') o += '<rect x="4" y="3" width="8" height="9" fill="' + skin + '"/><rect x="5" y="3" width="6" height="2" fill="' + hair + '"/>';
    else if (st === 'bald') o += '';
    else if (st === 'helm') o += '<rect x="3" y="2" width="10" height="5" fill="' + hair + '"/><rect x="7" y="0" width="2" height="3" fill="#c4501c"/>';
    else if (st === 'hat') o += '<rect x="3" y="1" width="10" height="4" fill="' + hair + '"/><rect x="1" y="4" width="14" height="2" fill="' + hair + '"/>';
    else o += '<rect x="3" y="2" width="10" height="3" fill="' + hair + '"/><rect x="3" y="2" width="2" height="5" fill="' + hair + '"/>';
    o += '<rect x="5.5" y="7" width="1.6" height="2" fill="#1b120b"/><rect x="9" y="7" width="1.6" height="2" fill="#1b120b"/>';
    return '<svg class="ndsv-face" viewBox="0 0 16 16" aria-hidden="true" focusable="false" shape-rendering="crispEdges">' + o + '</svg>';
  }

  function totalItems() { var it = P().inventory.items, n = 0; for (var k in it) n += it[k]; return n; }
  function chipLabel() {
    var c = P().character, a = AVBY[c.avatar];
    return (c.name || (a && a.name) || 'No character yet') + ', ' + coins() + ' coins, ' + totalItems() + ' items';
  }

  // mountHud({area, corner:'tr'|'tl'|'br'|'bl', top, side, onPanel, hubHref})
  function mountHud(opts) {
    if (!C) load(); opts = opts || {};
    if (hud) return hud.chip;
    var go = function () {
      css();
      var chip = el('button', 'ndsv-chip'); chip.type = 'button'; chip.id = 'ndsv-chip'; chip.setAttribute('aria-haspopup', 'dialog'); chip.setAttribute('aria-expanded', 'false');
      var corner = opts.corner || 'tr', top = opts.top != null ? opts.top : 10, side = opts.side != null ? opts.side : 10;
      var v = corner.charAt(0) === 't' ? 'top' : 'bottom', h = corner.charAt(1) === 'r' ? 'right' : 'left';
      chip.style[v] = 'calc(' + top + 'px + env(safe-area-inset-' + v + ',0px))'; chip.style[h] = 'calc(' + side + 'px + env(safe-area-inset-' + h + ',0px))';
      var pop = null;
      function paint() {
        var c = P().character, a = AVBY[c.avatar];
        chip.innerHTML = faceSvg(c.avatar) + '<span class="ndsv-n" id="ndsv-name">' + esc(c.name || (a ? a.name : 'Pick your Dude')) + '</span><span><i class="ndsv-coin"></i><span id="ndsv-coins">' + coins() + '</span></span><span class="ndsv-bag" id="ndsv-bag">' + totalItems() + ' items</span>';
        chip.setAttribute('aria-label', chipLabel() + (opts.area ? ' · ' + opts.area : ''));
        if (pop) fillPop();
      }
      function fillPop() {
        var list = items(), c = P().character, a = AVBY[c.avatar];
        pop.innerHTML = '<h3>' + esc(c.name || (a ? a.name : 'No character yet')) + '</h3><div class="mut">' + (a ? esc(a.name) + ' · ' : '') + coins() + ' coins · slot ' + C.active + '</div>' +
          '<ul>' + (list.length ? list.slice(0, 12).map(function (i) { return '<li><span>' + esc(i.name) + '</span><span>×' + i.count + '</span></li>'; }).join('') : '<li class="mut">Bag is empty. Go fish something.</li>') + '</ul>' +
          (list.length > 12 ? '<div class="mut">+' + (list.length - 12) + ' more</div>' : '');
        var b = el('button', 'ndsv-btn', 'Save &amp; Load'); b.type = 'button';
        b.addEventListener('click', function () { closePop(); if (opts.onPanel) opts.onPanel(); else if (opts.hubHref) location.href = opts.hubHref; else openPanel(); });
        pop.appendChild(b);
      }
      function closePop() { if (pop) { pop.remove(); pop = null; chip.setAttribute('aria-expanded', 'false'); } }
      function togglePop() {
        if (pop) { closePop(); return; }
        pop = el('div', 'ndsv-pop'); pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Your Dude and bag');
        var r = chip.getBoundingClientRect();
        pop.style.top = Math.min(innerHeight - 80, r.bottom + 8) + 'px';
        if (h === 'right') pop.style.right = Math.max(8, innerWidth - r.right) + 'px'; else pop.style.left = Math.max(8, r.left) + 'px';
        document.body.appendChild(pop); fillPop(); chip.setAttribute('aria-expanded', 'true');
      }
      chip.addEventListener('click', function (e) { e.stopPropagation(); togglePop(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pop) { closePop(); chip.focus(); } });
      document.addEventListener('pointerdown', function (e) { if (pop && !pop.contains(e.target) && !chip.contains(e.target)) closePop(); });
      document.body.appendChild(chip); paint();
      ['change', 'slot', 'import'].forEach(function (ev) { on(ev, paint); });
      hud = { chip: chip, paint: paint };
      if (opts.area) visit(opts.area);
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    return null;
  }

  // openPanel({reloadOnSwitch:true})  — slots, character, backup code, settings
  var panelEl = null;
  function openPanel(opts) {
    if (!C) load(); opts = opts || {}; css(); if (panelEl) return panelEl;
    var opener = document.activeElement, msgT = 0;
    var ov = el('div', 'ndsv-ov'), pn = el('div', 'ndsv-panel'); pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-modal', 'true'); pn.setAttribute('aria-labelledby', 'ndsv-title');
    ov.appendChild(pn); panelEl = ov;
    function msg(t, bad) { var m = pn.querySelector('.ndsv-msg'); if (!m) return; m.textContent = t; m.className = 'ndsv-msg' + (bad ? ' bad' : ''); clearTimeout(msgT); msgT = setTimeout(function () { m.textContent = ''; }, 6000); }
    function reloadSoon() { if (opts.reloadOnSwitch !== false) setTimeout(function () { location.reload(); }, 450); }
    function fmt(t) { try { return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
    var armed = 0;
    function draw() {
      var sl = slots(), c = P().character, st = P().settings;
      pn.innerHTML = '<div class="ndsv-hd"><h2 id="ndsv-title">Save &amp; Load</h2><button class="ndsv-x" type="button" data-a="close" aria-label="Close save panel">×</button></div>' +
        '<h3>Save slots</h3><div class="ndsv-slots">' + sl.map(function (s) {
          var m = s.summary, av = m && AVBY[m.avatar];
          return '<div class="ndsv-slot' + (s.active ? ' on' : '') + '" data-slot="' + s.slot + '"><b>Slot ' + s.slot + (s.active ? ' · playing' : '') + '</b>' +
            (s.empty ? '<span class="mut">Empty</span>' : '<span class="mut">' + esc((m.name || (av ? av.name : 'No name')) + ' · ' + m.coins + ' coins · ' + m.items + ' items') + '<br>Saved ' + esc(fmt(m.updatedAt)) + '</span>') +
            '<div class="row">' + (s.active ? '' : '<button class="ndsv-btn" type="button" data-a="use" data-n="' + s.slot + '">' + (s.empty ? 'Start new' : 'Load') + '</button>') +
            (s.empty ? '' : '<button class="ndsv-btn alt' + (armed === s.slot ? ' warn' : '') + '" type="button" data-a="erase" data-n="' + s.slot + '">' + (armed === s.slot ? 'Really erase?' : 'Erase') + '</button>') + '</div></div>';
        }).join('') + '</div>' +
        '<h3>Your Dat</h3><div class="ndsv-avs" role="group" aria-label="Choose your character">' + AVATARS.map(function (a) {
          return '<button class="ndsv-av" type="button" data-a="avatar" data-id="' + a.id + '" aria-pressed="' + (c.avatar === a.id) + '">' + faceSvg(a.id) + '<span>' + esc(a.name) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="ndsv-row"><div style="flex:1;min-width:160px"><label class="ndsv-lbl" for="ndsv-nm">Name</label><input id="ndsv-nm" class="ndsv-in" maxlength="16" value="' + esc(c.name) + '" autocomplete="off"></div></div>' +
        '<h3>Backup code</h3><label class="ndsv-lbl" for="ndsv-out">Copy this to back up or move your save</label><textarea id="ndsv-out" class="ndsv-in" readonly rows="3" placeholder="Press Export to make a code"></textarea>' +
        '<div class="ndsv-row"><button class="ndsv-btn" type="button" data-a="export">Export code</button><button class="ndsv-btn alt" type="button" data-a="copy">Copy</button></div>' +
        '<label class="ndsv-lbl" for="ndsv-in" style="margin-top:12px">Paste a code to restore it into slot ' + C.active + '</label><textarea id="ndsv-in" class="ndsv-in" rows="3" placeholder="NDS2...."></textarea>' +
        '<div class="ndsv-row"><button class="ndsv-btn" type="button" data-a="import">Import code</button></div>' +
        '<h3>Settings</h3><label class="ndsv-tg"><input type="checkbox" data-s="sound"' + (st.sound ? ' checked' : '') + '> Sound effects</label><label class="ndsv-tg"><input type="checkbox" data-s="music"' + (st.music ? ' checked' : '') + '> Music</label><label class="ndsv-tg"><input type="checkbox" data-s="reducedMotion"' + (st.reducedMotion ? ' checked' : '') + '> Reduced motion</label>' +
        '<div class="ndsv-msg" role="status" aria-live="polite"></div>';
    }
    function close() { if (!panelEl) return; document.removeEventListener('keydown', onKey, true); offs.forEach(function (f) { f(); }); ov.remove(); panelEl = null; try { if (opener && opener.focus) opener.focus(); } catch (e) {} if (opts.onClose) opts.onClose(); }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      if (e.key === 'Tab') { var f = pn.querySelectorAll('button,input,textarea'), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    }
    pn.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a;
      if (a === 'close') close();
      else if (a === 'use') { useSlot(+b.dataset.n); msg('Loading slot ' + b.dataset.n + '…'); reloadSoon(); draw(); }
      else if (a === 'erase') { var n = +b.dataset.n; if (armed === n) { armed = 0; if (n === C.active) { resetSlot(n); msg('Slot ' + n + ' erased.'); reloadSoon(); } else { C.slots[n] = null; dirty = true; flush(); msg('Slot ' + n + ' erased.'); } } else { armed = n; setTimeout(function () { if (armed === n) { armed = 0; if (panelEl) draw(); } }, 4000); } draw(); }
      else if (a === 'avatar') { var av = AVBY[b.dataset.id]; setCharacter({ avatar: av.id, gender: av.gender, name: pn.querySelector('#ndsv-nm').value }); draw(); msg(av.name + ' it is.'); var again = pn.querySelector('[data-id="' + av.id + '"]'); if (again) again.focus(); }
      else if (a === 'export') { var code = exportCode(); pn.querySelector('#ndsv-out').value = code; msg(code ? 'Code ready. ' + code.length + ' characters.' : 'Nothing to export yet.', !code); }
      else if (a === 'copy') { var t = pn.querySelector('#ndsv-out'); if (!t.value) t.value = exportCode(); t.select(); var done = false; try { done = document.execCommand('copy'); } catch (er) {} if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t.value).then(function () { msg('Copied.'); }, function () { msg(done ? 'Copied.' : 'Select the code and copy it by hand.', !done); }); } else msg(done ? 'Copied.' : 'Select the code and copy it by hand.', !done); }
      else if (a === 'import') { var r = importCode(pn.querySelector('#ndsv-in').value); if (r.ok) { msg('Imported into slot ' + r.slot + '.'); draw(); reloadSoon(); } else msg(r.error, true); }
    });
    pn.addEventListener('change', function (e) {
      if (e.target.dataset && e.target.dataset.s) set('settings.' + e.target.dataset.s, e.target.checked);
    });
    pn.addEventListener('input', function (e) { if (e.target.id === 'ndsv-nm') setCharacter({ name: e.target.value }); });
    ov.addEventListener('pointerdown', function (e) { if (e.target === ov) close(); });
    document.addEventListener('keydown', onKey, true);
    var offs = [on('external', function () { if (panelEl) draw(); })];
    draw(); document.body.appendChild(ov);
    setTimeout(function () { var x = pn.querySelector('.ndsv-x'); if (x) x.focus(); }, 20);
    return ov;
  }

  /* ---------- bridges: old events keep working and feed the save ---------- */
  addEventListener('nd:character', function (e) {
    var d = (e && e.detail) || {}; if (!d.base || !AVBY[d.base]) return;
    setCharacter({ avatar: d.base, name: d.name, gender: d.gender, cosmetics: { hat: d.hat, top: d.top, color: d.color, weapon: d.weapon } });
  });
  addEventListener('nd:progress', function (e) { var d = (e && e.detail) || {}; if (d.xp != null && C && P().progression.xp !== int(d.xp, 1e7)) set('progression.xp', int(d.xp, 1e7)); });
  addEventListener('pagehide', function () { flush(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
  addEventListener('storage', function (e) {
    if (e.key !== KEY || dirty) return;
    var c = readContainer(); if (!c) return; C = c; emit('external', {}); emit('change', { path: '', top: '', external: true });
  });

  window.NDSave = {
    schemaVersion: SCHEMA, KEY: KEY, MAXSLOTS: MAXSLOTS, AVATARS: AVATARS, avatars: AVATARS,
    load: load, save: save, flush: flush, get: get, set: set, update: update, on: on,
    addItem: addItem, removeItem: removeItem, hasItem: hasItem, itemCount: itemCount, items: items,
    addCoins: addCoins, spendCoins: spendCoins, coins: coins,
    questStart: questStart, questProgress: questProgress, questComplete: questComplete, questStatus: questStatus,
    recordScore: recordScore, unlock: unlock, visit: visit,
    exportCode: exportCode, importCode: importCode, resetSlot: resetSlot,
    slots: slots, useSlot: useSlot, copySlot: copySlot, activeSlot: activeSlot,
    character: character, setCharacter: setCharacter, avatarFor: avatarFor, owFor: owFor, faceSvg: faceSvg,
    adapter: adapter, importLegacy: function () { return importLegacy(false); },
    mountHud: mountHud, openPanel: openPanel,
    get persistent() { return persistent; },
    get ready() { return !!C; }
  };
  load();
})();
