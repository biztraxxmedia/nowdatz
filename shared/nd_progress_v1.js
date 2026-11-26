/* ==========================================================================
   NowDatz PROGRESS  ·  shared/nd_progress_v1.js  ·  v1  (internal name: leveling)
   One shared module every area plugs into. No requests, no dependencies.

   PLUG IN FROM ANY AREA (no import needed, just fire an event):
     window.dispatchEvent(new CustomEvent('nd:xp',      {detail:{amount:25, source:'play'}}));
     window.dispatchEvent(new CustomEvent('nd:sparkle', {detail:{area:'myarea'}}));
   Sources: 'visit' (detail.area), 'build', 'play', 'sparkle', 'checkin', 'other'.

   Dis module emits:  nd:progress {xp,level,...}  ·  nd:levelup {level,title,rewards}
                      nd:reward {reward}          ·  nd:equip {slot,id}

   API (window.NDProgress): getState, level, xpInto, xpNeeded, title, addXP,
     checkin, canCheckin, rewards, owns, equip, equipped, isUnlocked, setAdapter

   SERVER-READY: the whole save is one plain JSON object. Swap storage with
     NDProgress.setAdapter({ load(){ return obj|null }, save(obj){ ... } })
   (sync or a Promise; a promised load() is merged in when it resolves).
   ========================================================================== */
(function () {
  'use strict';
  if (window.NDProgress) return;

  var PREFIX = 'nowdatz.progress';
  var KEY = PREFIX + '.v1';
  var MAXLV = 30;

  /* ---------- levels: original FF-flavoured titles ---------- */
  var TITLES = [
    'Ember Squire', 'Campfire Initiate', 'Kindling Scout', 'Lantern Bearer', 'Trailhead Wanderer',
    'Ash-Road Adept', 'Hearth Knight', 'Cinder Ranger', 'Moss-Gate Warden', 'Forge Apprentice',
    'Starfall Courier', 'Ironbark Guard', 'Tavern Hero', 'Rune-Wick Mage', 'Emberblade Duelist',
    'Cavern Delver', 'Skyfire Pilot', 'Ward of the Wicks', 'Keeper of Cinders', 'Dawnforge Captain',
    'Hollow-Moon Sage', 'Phoenix Initiate', 'Blazewright', 'Sunken-Star Seeker', 'Warden of Dat Vault',
    'Cinderlord', 'Archon of Embers', 'Ember Paragon', 'Eternal Wick', 'Legend of the Long Fire'
  ];
  // total XP needed to REACH level n (n>=1). Gentle curve: L2=80, L5=~560, L10=~2200, L30=~20k
  function xpAt(n) { return n <= 1 ? 0 : Math.round(55 * Math.pow(n - 1, 1.55) + 25 * (n - 1)); }
  function levelFor(xp) { var l = 1; while (l < MAXLV && xp >= xpAt(l + 1)) l++; return l; }

  /* ---------- rewards ----------
     slot: house | outfit | effect | emote | title | area.  track: free | premium.
     Free track is generous: a reward at nearly every level. */
  var R = [
    { id: 'title.scout',     lv: 2,  slot: 'title',  name: 'Title: Kindling Scout', desc: 'Shows beside your level.', val: 'Kindling Scout' },
    { id: 'emote.cheers',    lv: 2,  slot: 'emote',  name: 'Emote: Cheers Dat', desc: 'Datz raises a marshmallow stick.', anim: 'bounce', line: 'Cheers! To warm toes and bad puns.' },
    { id: 'house.logchair',  lv: 3,  slot: 'house',  name: 'Log Chair', desc: 'A stump seat for your house.' },
    { id: 'outfit.bandana',  lv: 3,  slot: 'outfit', name: 'Ember Bandana', desc: 'A red headband over the shades.', val: 'bandana' },
    { id: 'effect.sparks',   lv: 4,  slot: 'effect', name: 'Spark Shower', desc: 'Extra sparks drift up from the campfire.', val: 'sparks' },
    { id: 'house.rug',       lv: 5,  slot: 'house',  name: 'Woven Hearth Rug', desc: 'Warm rug for the floor.' },
    { id: 'emote.think',     lv: 5,  slot: 'emote',  name: 'Emote: Big Think Dat', desc: 'Datz ponders, shades tilted.', anim: 'think', line: 'Hmm. Yep. Still toasty.' },
    { id: 'title.lantern',   lv: 5,  slot: 'title',  name: 'Title: Lantern Bearer', desc: 'A title for the brave.', val: 'Lantern Bearer' },
    { id: 'outfit.scarf',    lv: 6,  slot: 'outfit', name: 'Trail Scarf', desc: 'A chunky wool scarf.', val: 'scarf' },
    { id: 'house.shelf',     lv: 7,  slot: 'house',  name: 'Stone Bookshelf', desc: 'Holds your finds.' },
    { id: 'effect.fireflies',lv: 8,  slot: 'effect', name: 'Firefly Swarm', desc: 'Warm gold fireflies float around camp.', val: 'fireflies' },
    { id: 'area.vault',      lv: 8,  slot: 'area',   name: 'Key: Dat Vault', desc: 'Opens the basement when it ships.' },
    { id: 'emote.rave',      lv: 9,  slot: 'emote',  name: 'Emote: Rave Hands Dat', desc: 'Extra-long Fist Pump session.', anim: 'fistpump', line: 'Hands up! Both of them! (I only have one.)' },
    { id: 'house.lantern',   lv: 10, slot: 'house',  name: 'Iron Lantern', desc: 'Hangs in your house.' },
    { id: 'outfit.cap',      lv: 10, slot: 'outfit', name: 'Ranger Cap', desc: 'Brown felt cap with a feather.', val: 'cap' },
    { id: 'title.hearth',    lv: 10, slot: 'title',  name: 'Title: Hearth Knight', desc: 'Earned the hard way.', val: 'Hearth Knight' },
    { id: 'effect.cinders',  lv: 12, slot: 'effect', name: 'Cinder Rain', desc: 'Slow glowing cinders fall past Datz.', val: 'cinders' },
    { id: 'house.anvil',     lv: 13, slot: 'house',  name: 'Pocket Anvil', desc: 'Decor with a good clang.' },
    { id: 'area.platformer', lv: 14, slot: 'area',   name: 'Key: Make Dat Game', desc: 'Early access to the platformer when it ships.' },
    { id: 'outfit.crown',    lv: 15, slot: 'outfit', name: 'Bronze Wick Crown', desc: 'A modest crown. Datz is humble. Mostly.', val: 'crown' },
    { id: 'emote.flex',      lv: 16, slot: 'emote',  name: 'Emote: Flex Dat', desc: 'A proud little bounce.', anim: 'bounce', line: 'Look at dem sparks. Natural.' },
    { id: 'house.banner',    lv: 18, slot: 'house',  name: 'Hearth Banner', desc: 'A wall banner with the flame.' },
    { id: 'title.cinderlord',lv: 20, slot: 'title',  name: 'Title: Cinderlord', desc: 'Dat sounds important.', val: 'Cinderlord' },
    { id: 'effect.embers',   lv: 22, slot: 'effect', name: 'Ember Halo', desc: 'A slow ring of embers circles the fire.', val: 'halo' },
    { id: 'area.bazaar',     lv: 25, slot: 'area',   name: 'Key: The Bazaar', desc: 'First look at the creator market when it opens.' },
    { id: 'house.trophy',    lv: 30, slot: 'house',  name: 'Long Fire Trophy', desc: 'For the legend of the long fire.' },

    /* over-the-top, optional. Everything above is free forever. */
    { id: 'p.outfit.gilded',   lv: 1, slot: 'outfit', premium: true, name: 'Gilded Sunburst Crown', desc: 'A huge animated gold crown that throws light on the whole camp.', val: 'gilded', price: '$4.99' },
    { id: 'p.effect.goldfire', lv: 1, slot: 'effect', premium: true, name: 'Molten Gold Bonfire', desc: 'The campfire burns liquid gold with a pulsing aura.', val: 'goldfire', price: '$3.99' },
    { id: 'p.house.throne',    lv: 1, slot: 'house',  premium: true, name: 'Throne of a Thousand Logs', desc: 'A towering log throne for your house. Absurd. Perfect.', price: '$6.99' },
    { id: 'p.emote.fireworks', lv: 1, slot: 'emote',  premium: true, name: 'Emote: Finale Fireworks', desc: 'Datz fist-pumps while the sky erupts in gold sparks.', anim: 'fistpump', line: 'FINALE TIME!', fx: 'fireworks', price: '$2.99' }
  ];
  var BYID = {}; R.forEach(function (r) { BYID[r.id] = r; });

  /* ---------- XP sources, with gentle anti-farm limits ---------- */
  var SRC = {
    visit:   { first: 40, repeat: 4, cool: 45000, day: 100 },
    sparkle: { each: 3, cool: 3500, day: 90 },
    build:   { each: 20, cool: 4000, day: 400 },
    play:    { each: 25, cool: 4000, day: 400 },
    checkin: { each: 40, cool: 0, day: 400 },
    other:   { each: 10, cool: 1500, day: 150 }
  };

  /* ---------- save adapter (localStorage now, server later) ---------- */
  var lsAdapter = {
    load: function () { try { var s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
    save: function (o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  };
  var adapter = lsAdapter;

  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fresh() { return { v: 1, xp: 0, owned: {}, equipped: {}, visited: {}, day: '', today: {}, lastCheckin: '', streak: 0, firstSeen: Date.now() }; }
  function sane(o) {
    var s = fresh(); if (!o || typeof o !== 'object') return s;
    s.xp = Math.max(0, Math.min(1e7, +o.xp || 0)); s.owned = o.owned && typeof o.owned === 'object' ? o.owned : {};
    s.equipped = o.equipped && typeof o.equipped === 'object' ? o.equipped : {}; s.visited = o.visited && typeof o.visited === 'object' ? o.visited : {};
    s.day = String(o.day || ''); s.today = o.today && typeof o.today === 'object' ? o.today : {};
    s.lastCheckin = String(o.lastCheckin || ''); s.streak = Math.max(0, +o.streak || 0); s.firstSeen = +o.firstSeen || Date.now();
    return s;
  }

  var S = sane(adapter.load && adapter.load());
  var last = {};            // per-source cooldown stamps (memory only)
  var sched = 0;
  function persist() { clearTimeout(sched); sched = setTimeout(flush, 120); }
  function flush() { try { var r = adapter.save && adapter.save(JSON.parse(JSON.stringify(S))); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  addEventListener('pagehide', flush);

  function emit(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {} }
  function rollDay() { var d = today(); if (S.day !== d) { S.day = d; S.today = {}; } }

  function level() { return levelFor(S.xp); }
  function title(l) { return TITLES[(l || level()) - 1]; }
  function xpInto() { var l = level(); return l >= MAXLV ? 1 : S.xp - xpAt(l); }
  function xpNeeded() { var l = level(); return l >= MAXLV ? 1 : xpAt(l + 1) - xpAt(l); }
  function snapshot(extra) {
    var l = level(), o = { xp: S.xp, level: l, title: title(l), into: xpInto(), need: xpNeeded(), max: l >= MAXLV, pct: l >= MAXLV ? 1 : xpInto() / xpNeeded() };
    if (extra) for (var k in extra) o[k] = extra[k]; return o;
  }

  function grantLevelRewards(from, to) {
    var got = [];
    for (var l = from + 1; l <= to; l++) R.forEach(function (r) { if (!r.premium && r.lv === l && !S.owned[r.id]) { S.owned[r.id] = Date.now(); got.push(r); } });
    return got;
  }
  // first-run: give everything for level 1 (nothing today, kept for future content)

  /* addXP(amount, source, opts) -> XP actually granted. opts.force skips limits (debug). */
  function addXP(amount, source, opts) {
    opts = opts || {}; amount = Math.floor(+amount); if (!isFinite(amount) || amount <= 0) return 0;
    amount = Math.min(amount, opts.force ? 100000 : 250);
    var src = SRC[source] ? source : 'other'; rollDay();
    if (!opts.force) {
      var cfg = SRC[src], nowMs = Date.now(), key = src + (opts.area ? ':' + opts.area : '');
      if (cfg.cool && last[key] && nowMs - last[key] < cfg.cool) return 0;
      var used = S.today[src] || 0; if (used >= cfg.day) return 0;
      amount = Math.min(amount, cfg.day - used); last[key] = nowMs; S.today[src] = used + amount;
    }
    var before = level(); S.xp = Math.min(S.xp + amount, xpAt(MAXLV) + 5000);
    var after = level(), rewards = after > before ? grantLevelRewards(before, after) : [];
    persist();
    emit('nd:progress', snapshot({ gained: amount, source: src }));
    if (rewards.length) rewards.forEach(function (r) { emit('nd:reward', { reward: r }); });
    if (after > before) emit('nd:levelup', { level: after, from: before, title: title(after), rewards: rewards });
    return amount;
  }

  function canCheckin() { return S.lastCheckin !== today(); }
  function checkin() {
    if (!canCheckin()) return { ok: false, streak: S.streak };
    var d = new Date(); d.setDate(d.getDate() - 1);
    var y = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    S.streak = S.lastCheckin === y ? S.streak + 1 : 1; S.lastCheckin = today();
    var bonus = Math.min(S.streak - 1, 6) * 8, amt = SRC.checkin.each + bonus;
    var got = addXP(amt, 'checkin', { force: true }); persist();
    return { ok: true, streak: S.streak, xp: got };
  }

  /* ---------- rewards / equipping ---------- */
  function owns(id) { var r = BYID[id]; return !!r && !r.premium && !!S.owned[id]; }
  function isUnlocked(id) { return owns(id) || owns('area.' + id); }
  function equip(id) {
    var r = BYID[id]; if (!r || !owns(id)) return false;
    if (r.slot !== 'outfit' && r.slot !== 'effect' && r.slot !== 'title') return false;
    S.equipped[r.slot] = S.equipped[r.slot] === id ? '' : id;           // tap again to unequip
    persist(); emit('nd:equip', { slot: r.slot, id: S.equipped[r.slot] || '' }); emit('nd:progress', snapshot()); return true;
  }
  function equipped(slot) { var id = S.equipped[slot]; return id && owns(id) ? BYID[id] : null; }

  /* ---------- event wiring ---------- */
  addEventListener('nd:xp', function (e) {
    var d = e.detail || {}; addXP(d.amount, String(d.source || 'other'), { area: d.area });
  });
  addEventListener('nd:sparkle', function (e) {
    var d = e.detail || {}; addXP(SRC.sparkle.each, 'sparkle', { area: d.area || 'x' });
  });
  function visit(area) {
    area = String(area || ''); if (!area) return 0; rollDay();
    if (!S.visited[area]) { S.visited[area] = Date.now(); return addXP(SRC.visit.first, 'visit', { force: false, area: area }); }
    return addXP(SRC.visit.repeat, 'visit', { area: area });
  }
  addEventListener('nd:visit', function (e) { visit(e.detail && e.detail.area); });

  window.NDProgress = {
    version: 1, KEY: KEY, PREFIX: PREFIX, MAXLV: MAXLV,
    getState: function () { return snapshot({ streak: S.streak, canCheckin: canCheckin(), owned: Object.keys(S.owned), equipped: JSON.parse(JSON.stringify(S.equipped)), visited: Object.keys(S.visited) }); },
    level: level, title: title, xpInto: xpInto, xpNeeded: xpNeeded, xpAt: xpAt, titles: TITLES.slice(),
    addXP: addXP, visit: visit, checkin: checkin, canCheckin: canCheckin,
    rewards: function () { return R.slice(); }, reward: function (id) { return BYID[id] || null; },
    owns: owns, equip: equip, equipped: equipped, isUnlocked: isUnlocked,
    setAdapter: function (a) {
      if (!a || typeof a.load !== 'function' || typeof a.save !== 'function') return false;
      adapter = a;
      function take(o) { if (!o) return; var inc = sane(o); if (inc.xp >= S.xp) { S = inc; } else { for (var k in inc.owned) S.owned[k] = S.owned[k] || inc.owned[k]; }
        emit('nd:progress', snapshot()); flush(); }
      try { var r = a.load(); if (r && typeof r.then === 'function') r.then(take, function () {}); else take(r); } catch (e) {}
      return true;
    },
    reset: function () { S = fresh(); last = {}; flush(); emit('nd:progress', snapshot()); }
  };
  emit('nd:progress', snapshot());
})();
