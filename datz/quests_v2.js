/* ==========================================================================
   NowDatz QUESTS + ITEMS  ·  datz/quests_v2.js  ·  v2 (NDSave-backed)
   One shared module any area can include. No requests, no audio, no dependencies.
   Daily quests, achievements, inventory items with rarity, XP hooks, localStorage.

   v2: same API as quests_v1. If window.NDSave (shared/nd_save_v2.js) is loaded FIRST, all quest
   state lives in the unified save (profile.quests.engine), items are mirrored into
   NDSave inventory, claims pay coins (daily +25, achievement +100, chest +50) and
   completions are mirrored into NDSave.questComplete / NDSave.unlock. Without NDSave it
   falls back to the old localStorage keys exactly like v1.

   INCLUDE:   <script src="../../shared/nd_save_v2.js"></script>
              <script src="../../datz/quests_v2.js"></script>

   CALL FROM ANY AREA (the whole integration is one line):
     NowDatzQuests.progress('fish_caught');            // +1
     NowDatzQuests.progress('game_played', 1);         // +n
     NowDatzQuests.progress('area_visited', 1, {unique:'tavern'});  // counts each key once
     // no import? fire an event instead:
     window.dispatchEvent(new CustomEvent('nd:quest',{detail:{event:'fish_caught', n:1}}));

   KNOWN EVENTS (any other string also works and is simply counted):
     fish_caught  area_visited(unique)  campfire_checkin  game_played  house_built
     sparkle      note_saved            ai_asked          reset_added  item_used
     nap_taken    marshmallow_roasted   file_stored       emote_used
   Auto-wired: nd:sparkle -> 'sparkle', nd:levelup -> 'level_reached'(max), nd:quest.

   READ:    daily(), achievements(), inventory(), level(), msUntilReset(), state()
   CLAIM:   claimDaily(id), claimAchievement(id), claimChest(), useItem(id)
   GRANT:   grantItem(id, n)        ITEMS: item(id), items(), icon(id, px)
   EVENTS (window): nd:quest-progress {event,total,day}   nd:quest-complete {id,kind}
                    nd:quest-claim {id,kind,xp,items}     nd:item {id,n,item}
                    nd:quest-change {}  (anything changed: re-render)
   TOASTS:  small built-in toast stack (aria-live). NowDatzQuests.toasts(false) to turn off.

   XP HOOK (compatible with the hub level system, shared/nd_progress_v1):
     Claims call window.NDProgress.addXP(xp,'play',{force:true}) when the hub is present.
     Standalone pages write straight into the same save key 'nowdatz.progress.v1' (xp field),
     so the hub picks it up on its next load. Same level curve + titles are mirrored here
     for display (level(), xpInto, xpNeeded, title).

   SERVER-READY: whole save is one JSON object. NowDatzQuests.setAdapter({load(),save(obj)}).
   ========================================================================== */
(function () {
  'use strict';
  if (window.NowDatzQuests) return;

  var KEY = 'nowdatz.quests.v1', HUBKEY = 'nowdatz.progress.v1', MAXLV = 30;

  /* ---------- level curve + titles: mirror of the hub progress module ---------- */
  var TITLES = ['Ember Squire','Campfire Initiate','Kindling Scout','Lantern Bearer','Trailhead Wanderer','Ash-Road Adept','Hearth Knight','Cinder Ranger','Moss-Gate Warden','Forge Apprentice','Starfall Courier','Ironbark Guard','Tavern Hero','Rune-Wick Mage','Emberblade Duelist','Cavern Delver','Skyfire Pilot','Ward of the Wicks','Keeper of Cinders','Dawnforge Captain','Hollow-Moon Sage','Phoenix Initiate','Blazewright','Sunken-Star Seeker','Warden of Dat Vault','Cinderlord','Archon of Embers','Ember Paragon','Eternal Wick','Legend of the Long Fire'];
  function xpAt(n) { return n <= 1 ? 0 : Math.round(55 * Math.pow(n - 1, 1.55) + 25 * (n - 1)); }
  function levelFor(xp) { var l = 1; while (l < MAXLV && xp >= xpAt(l + 1)) l++; return l; }

  /* ---------- rarity (stone > copper > steel > ember > gold; no rainbow) ---------- */
  var RARITY = {
    common:    { name: 'Common',    color: '#bfae92', glow: 'rgba(191,174,146,.35)', w: 60, rank: 0 },
    uncommon:  { name: 'Uncommon',  color: '#d99a5b', glow: 'rgba(217,154,91,.45)',  w: 26, rank: 1 },
    rare:      { name: 'Rare',      color: '#7fb0c9', glow: 'rgba(127,176,201,.5)',  w: 10, rank: 2 },
    epic:      { name: 'Epic',      color: '#ff7a2f', glow: 'rgba(255,122,47,.6)',   w: 3.2, rank: 3 },
    legendary: { name: 'Legendary', color: '#ffd45e', glow: 'rgba(255,212,94,.75)',  w: 0.8, rank: 4 }
  };

  /* ---------- pixel icon shapes (10x10). o=outline a=main b=light c=dark d=accent ---------- */
  var SH = {
    potion: ['....oo....','...odo....','...oaao...','...oaao...','..obaaao..','.obaaaaco.','.oaaaaaco.','.oaaaaaco.','..occccoo.','...oooo...'],
    fish:   ['..........','....oooo..','..ooabbao.','.oaabbaaoo','oaaakaaaao','oaaaaaaaao','.occaaaoo.','..ooccao..','....ooo...','..........'],
    log:    ['..........','..oooooo..','.oddddddo.','oddbbbbddo','odbaaaabdo','odbaaaabdo','oddbbbbddo','.oddddddo.','..oooooo..','..........'],
    mushroom:['...oooo...','..obbaao..','.obbaabao.','oaabbaaaao','oaaaaaaaco','.occcccco.','...obbo...','...obbo...','...occo...','...oooo...'],
    key:    ['..oooo....','.obbaao...','.oa..co...','.oaccco...','..oao.....','..oao.....','..oaooo...','..oaco....','..oaoo....','..ooo.....'],
    scroll: ['.oooooooo.','oabbbbbbao','.obbbbbbo.','.obdddbbo.','.obbbbbbo.','.obdddbbo.','.obbbbbbo.','.obbbbbbo.','oabbbbbbao','.oooooooo.'],
    shield: ['.oooooooo.','oabbbbbbao','oabddddbao','oabddddbao','oabbddbbao','.oabddbao.','.oabddbao.','..oabbao..','...oaao...','....oo....'],
    ring:   ['....oo....','...obbo...','...oddo...','..oaooao..','.oao..oao.','.oa....ao.','.oa....co.','.oac..cco.','..occcco..','...oooo...'],
    coin:   ['...oooo...','..obbbbo..','.obbaaabo.','.obaddabo.','.obadaabo.','.obaddabo.','.obaaaaco.','.occaaaco.','..occcco..','...oooo...'],
    lantern:['...oooo...','..oaaaao..','...oooo...','..obddbo..','.obdddbao.','.obdddbao.','.obdddbao.','..obddbo..','.oaaaaaao.','..oooooo..'],
    boots:  ['..........','..oooo....','..obao....','..obao....','..obao....','..obaoooo.','.obaaaaabo','.obbbbbbbo','.occcccccc','..oooooooo'],
    feather:['.......oo.','......obbo','.....obbao','....obbao.','...obbao..','..obbao...','.obbao....','obbao.....','oao.......','oo........'],
    hammer: ['..oooooo..','.obbbbbao.','.obbbbbao.','.occccccO.','...oddo...','...oddo...','...oddo...','...oddo...','...oddo...','...oooo...'],
    orb:    ['...oooo...','..obbbao..','.obbbbaao.','.obbaaaao.','.obaaaaco.','.oaaaaaco.','.oaaaacco.','..occcco..','...oooo...','..oddddo..'],
    book:   ['.oooooooo.','obbbbbbbao','obdddddbao','obd...dbao','obdddddbao','obbbbbbbao','obbbbbbbao','occcccccco','.oooooooo.','..........'],
    sword:  ['........oo','.......obo','......obao','.....obao.','....obao..','.o.obao...','.odobao...','..odao....','.odooo....','oo........'],
    helm:   ['...oooo...','..obbbao..','.obbbbbao.','.obbbbbbao','.oaaaaaaao','.oakkaakao','.oaakkaaao','.oa....cao','.oc....cco','.oo....oo.'],
    crystal:['....oo....','...obbo...','..obbbao..','..obbaao..','.obbbaaco.','.obbaaaco.','.obaaaaco.','..obaaco..','...obco...','....oo....'],
    flame:  ['....o.....','...obo....','...obbo...','..obbao.o.','.obbdaaobo','.obdddaabo','obbdddddao','obadddddao','.oaadddaco','..occcco..']
  };
  SH.hammer[3] = '.occccccco';

  /* ---------- items: original, FF-flavoured, ember-themed ----------
     p = palette [main, light, dark, accent]. use = {xp} for consumables. */
  var ITEMS = [
    /* common */
    { id: 'ember_tonic',   name: 'Ember Tonic',        r: 'common',    s: 'potion',  p: ['#d8552b','#ff9a6a','#8a2c12','#ffd27a'], type: 'Consumable', use: { xp: 8 },  desc: 'Tastes like a campfire hug. Restores a pinch of spark.', flavor: 'Shake before sipping.' },
    { id: 'kindling',      name: 'Kindling Bundle',    r: 'common',    s: 'log',     p: ['#9a6a3c','#c28d55','#5c3b1f','#e9c48d'], type: 'Material',   desc: 'Dry twigs, tied neat. Every great fire starts here.', flavor: 'Datz counts them twice.' },
    { id: 'river_trout',   name: 'River Trout',        r: 'common',    s: 'fish',    p: ['#8fa3a8','#c9d6d8','#56676c','#e8e0cc'], type: 'Catch',      desc: 'A plain, honest trout. Fries up nicely.', flavor: 'It looks as surprised as you.' },
    { id: 'toasty_shroom', name: 'Toasty Shroom',      r: 'common',    s: 'mushroom',p: ['#b5702f','#e2a45f','#6e4018','#f3e6cd'], type: 'Forage',     use: { xp: 5 }, desc: 'Warm cap, earthy bite. Found near logs.', flavor: 'Do not tell Datz it is not a marshmallow.' },
    { id: 'copper_coin',   name: 'Copper Wick Coin',   r: 'common',    s: 'coin',    p: ['#b8693a','#e39a66','#74401f','#f2c39c'], type: 'Trinket',    desc: 'A wick stamped on one side, a fish on the other.', flavor: 'Heads you camp, tails you also camp.' },
    { id: 'trail_boots',   name: 'Trail Boots',        r: 'common',    s: 'boots',   p: ['#7a5230','#a8743f','#46301c','#d9b27c'], type: 'Gear',       desc: 'Scuffed, loved, still waterproof-ish.', flavor: '+1 comfort. -1 puddle regret.' },
    /* uncommon */
    { id: 'bright_tonic',  name: 'Bright Tonic',       r: 'uncommon',  s: 'potion',  p: ['#f0a23a','#ffd88a','#9a5f12','#fff1c2'], type: 'Consumable', use: { xp: 20 }, desc: 'Glows a little when you shake it. Restores a good spark.', flavor: 'Bottled sunrise, mostly.' },
    { id: 'golden_carp',   name: 'Golden Carp',        r: 'uncommon',  s: 'fish',    p: ['#e6b23a','#ffe08a','#a2761a','#fff4cf'], type: 'Catch',      desc: 'Scales like pressed coins. Datz wants to pose with it.', flavor: 'Shades on for dis one.' },
    { id: 'fluff_feather', name: 'Fluffbird Feather',  r: 'uncommon',  s: 'feather', p: ['#e8d6a8','#fff2cf','#a8956a','#f0b25a'], type: 'Material',   desc: 'Soft as a nap. Tickles on purpose.', flavor: 'Shed, not stolen. Probably.' },
    { id: 'tin_lantern',   name: 'Tin Lantern',        r: 'uncommon',  s: 'lantern', p: ['#8d8579','#d9d0bf','#4e4941','#ffb23e'], type: 'Gear',       desc: 'Rattles a bit. Lights the path anyway.', flavor: 'Brave little light.' },
    { id: 'old_map',       name: 'Old Trail Map',      r: 'uncommon',  s: 'scroll',  p: ['#c9a66b','#ecd6a4','#7c5e30','#a8452a'], type: 'Trinket',    desc: 'Half the trails are doodles. The doodles are better.', flavor: 'X marks the snack.' },
    { id: 'wick_ring',     name: 'Wick Ring',          r: 'uncommon',  s: 'ring',    p: ['#d99a5b','#f4c58f','#8a5524','#ff7a2f'], type: 'Charm',      desc: 'A band of braided copper with a tiny ember stone.', flavor: 'Warm to the touch, always.' },
    { id: 'stone_hammer',  name: 'Stonecutter Hammer', r: 'uncommon',  s: 'hammer',  p: ['#8f8a84','#cfc9c0','#4f4b46','#9a6a3c'], type: 'Tool',       desc: 'Heavy head, honest handle. Good for building.', flavor: 'Measure once, whack twice.' },
    /* rare */
    { id: 'cinder_plume',  name: 'Cinder Plume',       r: 'rare',      s: 'feather', p: ['#d8552b','#ffb069','#7a2410','#ffe0a0'], type: 'Relic',      use: { xp: 45 }, desc: 'A feather that remembers being a flame. Revives a flagging spirit.', flavor: 'Rises from the ashes. Late, but dramatic.' },
    { id: 'glow_orb',      name: 'Glowstone Orb',      r: 'rare',      s: 'orb',     p: ['#e5b84a','#fff0a8','#8c6a14','#6aa3b8'], type: 'Relic',      desc: 'Hums softly in the dark. Lights a whole cave.', flavor: 'Do not lick.' },
    { id: 'hearth_shield', name: 'Hearth Shield',      r: 'rare',      s: 'shield',  p: ['#8aa5b5','#c4d6df','#4a6272','#ff7a2f'], type: 'Gear',       desc: 'Steel-rimmed, flame-crested. Blocks chills and bad puns.', flavor: 'Mostly chills.' },
    { id: 'iron_key',      name: 'Ironbark Key',       r: 'rare',      s: 'key',     p: ['#7f8d96','#c5d0d6','#444f56','#ffb23e'], type: 'Key',        desc: 'Opens something. Nobody remembers what.', flavor: 'Keep it. It knows.' },
    { id: 'small_fires',   name: 'Tome of Small Fires',r: 'rare',      s: 'book',    p: ['#7c4a2a','#b0764a','#3f2312','#ffb23e'], type: 'Tome',       desc: 'Twelve recipes for sparks. Page nine is just a drawing of Datz.', flavor: 'Singed at the corners.' },
    { id: 'sun_shard',     name: 'Sunstone Shard',     r: 'rare',      s: 'crystal', p: ['#e89a3a','#ffd48a','#8f4f12','#fff1c2'], type: 'Material',   desc: 'A sliver of captured afternoon.', flavor: 'Warm on the shady side too.' },
    { id: 'ranger_helm',   name: 'Ranger Helm',        r: 'rare',      s: 'helm',    p: ['#8a8f94','#cdd3d6','#4a4f54','#ffb23e'], type: 'Gear',       desc: 'Dented from three adventures. Fits Datz with shades.', flavor: 'Visor sold separately.' },
    /* epic */
    { id: 'emberblade',    name: 'Emberblade',         r: 'epic',      s: 'sword',   p: ['#d9d4cc','#ffffff','#7b7670','#ff7a2f'], type: 'Weapon',     desc: 'Steel that glows orange at the edge. Cuts firewood and drama.', flavor: 'Not for marshmallows. Okay, a little.' },
    { id: 'long_night_lamp',name:'Lantern of Long Night',r:'epic',      s: 'lantern', p: ['#c9873c','#f2c27c','#6e4518','#ffe9a0'], type: 'Relic',      desc: 'Never goes out. Has tried. Cannot.', flavor: 'Burns brighter near friends.' },
    { id: 'moon_koi',      name: 'Moonlit Koi',        r: 'epic',      s: 'fish',    p: ['#cfd8e6','#ffffff','#7b8aa3','#ff7a2f'], type: 'Catch',      desc: 'Only rises when the moon is on the pond. Silver with an ember spot.', flavor: 'Datz has questions for it.' },
    { id: 'hollow_key',    name: 'Hollow-Moon Key',    r: 'epic',      s: 'key',     p: ['#d9a446','#ffe08a','#8a6414','#6aa3b8'], type: 'Key',        desc: 'Fits no lock in this world. Perhaps the next one.', flavor: 'Keep it near the fire.' },
    { id: 'heart_ember',   name: 'Heart Ember',        r: 'epic',      s: 'flame',   p: ['#ff7a2f','#ffc27a','#a2300e','#ffe9a0'], type: 'Relic',      use: { xp: 120 }, desc: 'A living coal that beats once a minute. Use it for a big spark.', flavor: 'Feels like a handshake.' },
    { id: 'ash_crown',     name: 'Ashen Crown',        r: 'epic',      s: 'helm',    p: ['#b8b0a4','#efe7d8','#6a645a','#ff7a2f'], type: 'Gear',       desc: 'Grey as old embers, hot as new ones.', flavor: 'Humble. Mostly.' },
    /* legendary */
    { id: 'long_fire',     name: 'Heart of the Long Fire', r: 'legendary', s: 'flame', p: ['#ffb03a','#fff0b0','#c4421a','#ffffff'], type: 'Legend',  use: { xp: 400 }, desc: 'The first flame, kept for everyone. Warms the whole world a little.', flavor: 'Stay toasty.' },
    { id: 'dawn_blade',    name: 'Dawnforged Blade',   r: 'legendary', s: 'sword',   p: ['#ffe08a','#ffffff','#c4881a','#ff7a2f'], type: 'Weapon',     desc: 'Hammered at sunrise by a very patient smith.', flavor: 'Sharper than a cold morning.' },
    { id: 'wick_ages',     name: 'Wick of Ages',       r: 'legendary', s: 'orb',     p: ['#ffd45e','#fff6cc','#a8761a','#ff7a2f'], type: 'Legend',     desc: 'A wick that has never burned down. Legends differ on why.', flavor: 'Datz asked. It said "hm".' },
    { id: 'gilded_crown',  name: 'Gilded Wick Crown',  r: 'legendary', s: 'helm',    p: ['#ffd45e','#fff1b0','#a8761a','#ff7a2f'], type: 'Gear',    desc: 'Only fits those who keep the fire lit.', flavor: 'Datz tried it on. It fit his shades better.' }
  ];
  var IBY = {}; ITEMS.forEach(function (i) { IBY[i.id] = i; });

  /* ---------- daily quest pool (3 picked per day) ---------- */
  var POOL = [
    { id: 'q_fish',    title: 'Cast a Line Dat',      desc: 'Catch 3 fish.',                       ev: 'fish_caught',      goal: 3, xp: 30, drop: 'common' },
    { id: 'q_fish2',   title: 'Big Fish Day',         desc: 'Catch 6 fish.',                       ev: 'fish_caught',      goal: 6, xp: 55, drop: 'uncommon' },
    { id: 'q_visit',   title: 'Wander Dat Way',       desc: 'Visit 3 different areas.',            ev: 'area_visited',     goal: 3, xp: 40, drop: 'common', unique: true },
    { id: 'q_checkin', title: 'Warm Dat Welcome',     desc: 'Check in at the campfire.',           ev: 'campfire_checkin', goal: 1, xp: 25, drop: 'common' },
    { id: 'q_play',    title: 'Play Dat Game',        desc: 'Play 2 games.',                       ev: 'game_played',      goal: 2, xp: 40, drop: 'uncommon' },
    { id: 'q_build',   title: 'Stack Dat Blocks',     desc: 'Build or decorate 5 times.',          ev: 'house_built',      goal: 5, xp: 45, drop: 'uncommon' },
    { id: 'q_spark',   title: 'Chase Dat Sparkle',    desc: 'Catch 5 sparkles.',                   ev: 'sparkle',          goal: 5, xp: 30, drop: 'common' },
    { id: 'q_roast',   title: 'Roast Dat Mallow',     desc: 'Roast 2 marshmallows.',               ev: 'marshmallow_roasted', goal: 2, xp: 30, drop: 'common' },
    { id: 'q_nap',     title: 'Nap Dat Hard',         desc: 'Take a nap with Datz.',               ev: 'nap_taken',        goal: 1, xp: 25, drop: 'common' },
    { id: 'q_note',    title: 'Stash Dat Thought',    desc: 'Save 2 notes or files in the Vault.', ev: 'file_stored',      goal: 2, xp: 35, drop: 'common' },
    { id: 'q_ask',     title: 'Ask Dem Something',    desc: 'Ask the AIs 1 question.',             ev: 'ai_asked',         goal: 1, xp: 30, drop: 'common' },
    { id: 'q_emote',   title: 'Fist Pump Dat',        desc: 'Use 3 emotes.',                       ev: 'emote_used',       goal: 3, xp: 25, drop: 'common' }
  ];
  var QBY = {}; POOL.forEach(function (q) { QBY[q.id] = q; });
  var CHEST_XP = 60;

  /* ---------- achievements (lifetime counters) ---------- */
  var ACH = [
    { id: 'a_fish1',   title: 'First Bite',            desc: 'Catch your first fish.',                ev: 'fish_caught',   goal: 1,   xp: 20,  item: 'river_trout' },
    { id: 'a_fish25',  title: 'Pond Whisperer',        desc: 'Catch 25 fish.',                        ev: 'fish_caught',   goal: 25,  xp: 80,  item: 'golden_carp' },
    { id: 'a_fish100', title: 'Lord of the Lake',      desc: 'Catch 100 fish.',                       ev: 'fish_caught',   goal: 100, xp: 250, item: 'moon_koi' },
    { id: 'a_visit6',  title: 'Trailblazer',           desc: 'Visit 6 different areas.',              ev: 'area_visited',  goal: 6,   xp: 120, item: 'old_map' },
    { id: 'a_visit10', title: 'Map Filler',            desc: 'Visit 10 different areas.',             ev: 'area_visited',  goal: 10,  xp: 220, item: 'iron_key' },
    { id: 'a_check3',  title: 'Regular at the Fire',   desc: 'Check in at the campfire 3 times.',     ev: 'campfire_checkin', goal: 3, xp: 60, item: 'kindling' },
    { id: 'a_check14', title: 'Keeper of the Flame',   desc: 'Check in 14 times.',                    ev: 'campfire_checkin', goal: 14, xp: 200, item: 'long_night_lamp' },
    { id: 'a_play10',  title: 'Player One',            desc: 'Play 10 games.',                        ev: 'game_played',   goal: 10,  xp: 90,  item: 'stone_hammer' },
    { id: 'a_build25', title: 'Blockhead',             desc: 'Build 25 times.',                       ev: 'house_built',   goal: 25,  xp: 110, item: 'hearth_shield' },
    { id: 'a_spark50', title: 'Sparkle Magnet',        desc: 'Catch 50 sparkles.',                    ev: 'sparkle',       goal: 50,  xp: 100, item: 'glow_orb' },
    { id: 'a_roast10', title: 'Golden Brown Hero',     desc: 'Roast 10 marshmallows.',                ev: 'marshmallow_roasted', goal: 10, xp: 70, item: 'toasty_shroom' },
    { id: 'a_nap5',    title: 'Professional Napper',   desc: 'Take 5 naps.',                          ev: 'nap_taken',     goal: 5,   xp: 60,  item: 'fluff_feather' },
    { id: 'a_vault10', title: 'Tidy Cellar',           desc: 'Store 10 files or notes.',              ev: 'file_stored',   goal: 10,  xp: 90,  item: 'small_fires' },
    { id: 'a_ask5',    title: 'Curious Cat',           desc: 'Ask the AIs 5 questions.',              ev: 'ai_asked',      goal: 5,   xp: 80,  item: 'sun_shard' },
    { id: 'a_item10',  title: 'Pack Rat',              desc: 'Find 10 items.',                        ev: 'items_found',   goal: 10,  xp: 100, item: 'ranger_helm' },
    { id: 'a_item40',  title: 'Hoard Dat Loot',        desc: 'Find 40 items.',                        ev: 'items_found',   goal: 40,  xp: 250, item: 'ash_crown' },
    { id: 'a_claim7',  title: 'Dutiful Camper',        desc: 'Claim 7 daily quests.',                 ev: 'quests_claimed',goal: 7,   xp: 120, item: 'bright_tonic' },
    { id: 'a_claim30', title: 'Quest Dat Veteran',     desc: 'Claim 30 daily quests.',                ev: 'quests_claimed',goal: 30,  xp: 350, item: 'dawn_blade' },
    { id: 'a_lv10',    title: 'Hearth Knight',         desc: 'Reach player level 10.',                ev: 'level_reached', goal: 10,  xp: 200, item: 'heart_ember', max: true },
    { id: 'a_lv20',    title: 'Dawnforge Captain',     desc: 'Reach player level 20.',                ev: 'level_reached', goal: 20,  xp: 400, item: 'gilded_crown', max: true },
    { id: 'a_chest5',  title: 'Chest Chaser',          desc: 'Open 5 daily chests.',                  ev: 'chests_opened', goal: 5,   xp: 150, item: 'hollow_key' },
    { id: 'a_legend',  title: 'Long Fire Lit',         desc: 'Find any Legendary item.',              ev: 'legendary_found', goal: 1, xp: 300, item: 'wick_ages' }
  ];
  var ABY = {}; ACH.forEach(function (a) { ABY[a.id] = a; });

  /* ---------- state + storage ---------- */
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fresh() { return { v: 1, c: {}, u: {}, day: '', dc: {}, du: {}, dq: [], dclaim: {}, chest: false, aclaim: {}, inv: {}, seen: {}, xpGiven: 0, created: Date.now() }; }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function num(x, max) { x = +x; return isFinite(x) && x > 0 ? Math.min(x, max || 1e9) : 0; }
  function sane(o) {
    var s = fresh(); if (!o || typeof o !== 'object') return s;
    Object.keys(obj(o.c)).forEach(function (k) { s.c[k] = num(o.c[k]); });
    Object.keys(obj(o.u)).forEach(function (k) { s.u[k] = obj(o.u[k]); });
    s.day = String(o.day || '');
    Object.keys(obj(o.dc)).forEach(function (k) { s.dc[k] = num(o.dc[k]); });
    Object.keys(obj(o.du)).forEach(function (k) { s.du[k] = obj(o.du[k]); });
    s.dq = Array.isArray(o.dq) ? o.dq.filter(function (id) { return QBY[id]; }).slice(0, 3) : [];
    s.dclaim = obj(o.dclaim); s.chest = !!o.chest; s.aclaim = obj(o.aclaim);
    Object.keys(obj(o.inv)).forEach(function (k) { if (IBY[k]) s.inv[k] = Math.floor(num(o.inv[k], 9999)); });
    s.seen = obj(o.seen); s.xpGiven = num(o.xpGiven); s.created = +o.created || Date.now();
    return s;
  }
  var lsAdapter = {
    load: function () { try { var t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } },
    save: function (o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  };
  var NS = window.NDSave || null;
  var adapter = NS ? NS.adapter('quests.engine') : lsAdapter, S = sane(adapter.load()), timer = 0;
  function flush() { try { var r = adapter.save(JSON.parse(JSON.stringify(S))); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  function persist() { clearTimeout(timer); timer = setTimeout(flush, 100); }
  addEventListener('pagehide', flush);

  function emit(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {} }
  function changed() { persist(); emit('nd:quest-change', {}); }

  /* ---------- daily rollover: seeded pick so everyone sees a stable set ---------- */
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pickDaily(day) {
    var r = rng(hash('nowdatz-' + day)), pool = POOL.slice(), out = [], evs = {};
    while (out.length < 3 && pool.length) {
      var i = Math.floor(r() * pool.length), q = pool.splice(i, 1)[0];
      if (evs[q.ev]) continue; evs[q.ev] = 1; out.push(q.id);
    }
    return out;
  }
  function roll() {
    var t = today(); if (S.day === t && S.dq.length) return;
    S.day = t; S.dc = {}; S.du = {}; S.dclaim = {}; S.chest = false; S.dq = pickDaily(t); persist();
  }
  function msUntilReset() { var n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); return m - n; }

  /* ---------- counters ---------- */
  function total(ev) { return S.u[ev] ? Object.keys(S.u[ev]).length : (S.c[ev] || 0); }
  function dayCount(ev) { return S.du[ev] ? Object.keys(S.du[ev]).length : (S.dc[ev] || 0); }

  function bump(ev, n, unique) {
    if (unique != null) {
      var k = String(unique).slice(0, 60);
      S.u[ev] = S.u[ev] || {}; S.du[ev] = S.du[ev] || {};
      var a = !S.u[ev][k], b = !S.du[ev][k];
      if (a) S.u[ev][k] = 1; if (b) S.du[ev][k] = 1;
      return a || b;
    }
    S.c[ev] = (S.c[ev] || 0) + n; S.dc[ev] = (S.dc[ev] || 0) + n; return true;
  }

  function progress(ev, n, meta) {
    ev = String(ev || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40); if (!ev) return 0;
    n = Math.floor(+n); if (!isFinite(n) || n < 1) n = 1; n = Math.min(n, 1000);
    roll();
    meta = meta || {};
    var before = completions();
    var did = bump(ev, n, meta.unique != null ? meta.unique : (ev === 'area_visited' && meta.area ? meta.area : null));
    if (!did) return total(ev);
    afterChange(ev, before);
    return total(ev);
  }
  function setMax(ev, v) {
    v = Math.floor(+v); if (!isFinite(v) || v < 1) return;
    roll(); if ((S.c[ev] || 0) >= v) return;
    var before = completions(); S.c[ev] = v; afterChange(ev, before);
  }
  function afterChange(ev, before) {
    emit('nd:quest-progress', { event: ev, total: total(ev), day: dayCount(ev) });
    if (NS) NS.set(['quests', 'progress', ev], total(ev));
    var after = completions();
    Object.keys(after).forEach(function (id) {
      if (after[id] && !before[id]) { var kind = id.charAt(0) === 'q' ? 'daily' : 'achievement'; mirrorDone(id, kind); emit('nd:quest-complete', { id: id, kind: kind }); toast(kind === 'daily' ? 'Quest done: ' + (QBY[id] || {}).title : 'Achievement: ' + (ABY[id] || {}).title, 'done'); }
    });
    changed();
  }
  function mirrorDone(id, kind) {
    if (!NS) return;
    if (kind === 'daily') NS.questComplete(S.day + ':' + id); else NS.unlock(id, { title: (ABY[id] || {}).title });
  }
  var COINS = { daily: 25, achievement: 100, chest: 50 };
  function pay(kind) { if (NS) NS.addCoins(COINS[kind] || 0, 'claim:' + kind); }
  function completions() {
    var o = {};
    S.dq.forEach(function (id) { var q = QBY[id]; if (q) o[id] = dayCount(q.ev) >= q.goal; });
    ACH.forEach(function (a) { o[a.id] = total(a.ev) >= a.goal; });
    return o;
  }

  /* ---------- reads ---------- */
  function daily() {
    roll();
    var list = S.dq.map(function (id) {
      var q = QBY[id], p = Math.min(dayCount(q.ev), q.goal);
      return { id: q.id, title: q.title, desc: q.desc, event: q.ev, goal: q.goal, progress: p, xp: q.xp, drop: q.drop, done: p >= q.goal, claimed: !!S.dclaim[id] };
    });
    var all = list.length && list.every(function (q) { return q.claimed; });
    return { day: S.day, quests: list, chestReady: all && !S.chest, chestOpened: S.chest, chestXp: CHEST_XP, msUntilReset: msUntilReset() };
  }
  function achievements() {
    return ACH.map(function (a) {
      var p = Math.min(total(a.ev), a.goal);
      return { id: a.id, title: a.title, desc: a.desc, event: a.ev, goal: a.goal, progress: p, xp: a.xp, item: a.item, done: p >= a.goal, claimed: !!S.aclaim[a.id] };
    });
  }
  function inventory() {
    return ITEMS.map(function (i) { return { id: i.id, count: S.inv[i.id] || 0, seen: !!S.seen[i.id], item: i }; });
  }
  function item(id) { return IBY[id] || null; }
  function count(id) { return S.inv[id] || 0; }

  /* ---------- items ---------- */
  function grantItem(id, n) {
    var it = IBY[id]; if (!it) return 0; n = Math.max(1, Math.min(99, Math.floor(+n) || 1));
    S.inv[id] = Math.min(9999, (S.inv[id] || 0) + n); S.seen[id] = 1;
    if (NS) NS.addItem(id, n, { name: it.name, r: it.r });
    S.c.items_found = (S.c.items_found || 0) + n;
    if (it.r === 'legendary') S.c.legendary_found = (S.c.legendary_found || 0) + 1;
    emit('nd:item', { id: id, n: n, item: it }); return S.inv[id];
  }
  function rollDrop(min, boost) {
    var r = rng(hash(String(Math.random()) + Date.now()))(), pool = [];
    var floor = RARITY[min || 'common'].rank, tot = 0;
    Object.keys(RARITY).forEach(function (k) {
      if (RARITY[k].rank < floor) return;
      var w = RARITY[k].w * (boost && RARITY[k].rank >= 2 ? boost : 1); pool.push([k, w]); tot += w;
    });
    var x = r * tot, pick = pool[0][0];
    for (var i = 0; i < pool.length; i++) { x -= pool[i][1]; if (x <= 0) { pick = pool[i][0]; break; } }
    var cand = ITEMS.filter(function (i) { return i.r === pick; });
    return cand[Math.floor(Math.random() * cand.length)];
  }
  function useItem(id) {
    var it = IBY[id]; if (!it || !it.use || !(S.inv[id] > 0)) return { ok: false };
    S.inv[id]--; if (NS) NS.removeItem(id, 1); var xp = it.use.xp ? giveXP(it.use.xp) : 0;
    S.c.item_used = (S.c.item_used || 0) + 1; S.dc.item_used = (S.dc.item_used || 0) + 1;
    changed(); toast('Used ' + it.name + (xp ? ' (+' + xp + ' XP)' : ''), 'xp');
    return { ok: true, xp: xp, item: it };
  }

  /* ---------- XP hook ---------- */
  function readHub() {
    if (NS) { var st = NS.get('progression.state', null); return st && typeof st === 'object' ? st : null; }
    try { var o = JSON.parse(localStorage.getItem(HUBKEY) || 'null'); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
  }
  function writeHub(h) { if (NS) { NS.set('progression.state', h); NS.set('progression.xp', h.xp); } else localStorage.setItem(HUBKEY, JSON.stringify(h)); }
  function hubXP() { if (window.NDProgress && window.NDProgress.getState) { try { return +window.NDProgress.getState().xp || 0; } catch (e) {} } var h = readHub(); return h ? Math.max(0, +h.xp || 0) : 0; }
  function giveXP(amount) {
    amount = Math.floor(+amount); if (!isFinite(amount) || amount < 1) return 0;
    S.xpGiven += amount;
    try {
      if (window.NDProgress && window.NDProgress.addXP) { window.NDProgress.addXP(amount, 'play', { force: true }); }
      else {
        var h = readHub() || { v: 1, xp: 0, owned: {}, equipped: {}, visited: {}, day: '', today: {}, lastCheckin: '', streak: 0, firstSeen: Date.now() };
        var b = levelFor(+h.xp || 0); h.xp = Math.min(1e7, (+h.xp || 0) + amount);
        writeHub(h);
        var a = levelFor(h.xp); emit('nd:progress', { xp: h.xp, level: a, gained: amount, source: 'quests' });
        if (a > b) emit('nd:levelup', { level: a, from: b, title: TITLES[a - 1], rewards: [] });
      }
    } catch (e) {}
    return amount;
  }
  function level() {
    var xp = hubXP(), l = levelFor(xp), lo = xpAt(l), hi = l >= MAXLV ? lo : xpAt(l + 1);
    return { xp: xp, level: l, title: TITLES[l - 1], xpInto: xp - lo, xpNeeded: hi - lo, pct: l >= MAXLV ? 1 : (xp - lo) / (hi - lo), max: l >= MAXLV };
  }

  /* ---------- claims ---------- */
  function finishClaim(id, kind, xp, items) {
    var lv0 = level().level; giveXP(xp);
    emit('nd:quest-claim', { id: id, kind: kind, xp: xp, items: items });
    var lv1 = level().level; if (lv1 > lv0) setMax('level_reached', lv1); else setMax('level_reached', lv1);
    changed();
  }
  function claimDaily(id) {
    roll(); var q = QBY[id]; if (!q || S.dq.indexOf(id) < 0 || S.dclaim[id] || dayCount(q.ev) < q.goal) return { ok: false };
    S.dclaim[id] = 1; S.c.quests_claimed = (S.c.quests_claimed || 0) + 1;
    var it = rollDrop(q.drop); grantItem(it.id, 1);
    pay('daily'); finishClaim(id, 'daily', q.xp, [it.id]);
    afterAchCheck();
    toast('+' + q.xp + ' XP · ' + it.name, 'xp');
    return { ok: true, xp: q.xp, coins: NS ? COINS.daily : 0, items: [it] };
  }
  function claimAchievement(id) {
    var a = ABY[id]; if (!a || S.aclaim[id] || total(a.ev) < a.goal) return { ok: false };
    S.aclaim[id] = 1; var it = IBY[a.item]; grantItem(a.item, 1);
    pay('achievement'); finishClaim(id, 'achievement', a.xp, [a.item]);
    afterAchCheck();
    toast('+' + a.xp + ' XP · ' + (it ? it.name : ''), 'xp');
    return { ok: true, xp: a.xp, coins: NS ? COINS.achievement : 0, items: it ? [it] : [] };
  }
  function claimChest() {
    var d = daily(); if (!d.chestReady) return { ok: false };
    S.chest = true; S.c.chests_opened = (S.c.chests_opened || 0) + 1;
    var a = rollDrop('uncommon', 1.6), b = rollDrop('common'); grantItem(a.id, 1); grantItem(b.id, 1);
    pay('chest'); finishClaim('chest', 'chest', CHEST_XP, [a.id, b.id]);
    afterAchCheck();
    toast('Dat Chest: ' + a.name + ' + ' + b.name, 'xp');
    return { ok: true, xp: CHEST_XP, coins: NS ? COINS.chest : 0, items: [a, b] };
  }
  function afterAchCheck() { var b = {}; var c = completions(); /* emit completes for achievements unlocked by claim-side counters */
    ACH.forEach(function (a) { var k = 'seen_c_' + a.id; if (c[a.id] && !S.seen[k]) { S.seen[k] = 1; if (a.ev === 'quests_claimed' || a.ev === 'items_found' || a.ev === 'chests_opened' || a.ev === 'legendary_found' || a.ev === 'level_reached') { emit('nd:quest-complete', { id: a.id, kind: 'achievement' }); toast('Achievement: ' + a.title, 'done'); } } });
    persist(); }

  /* ---------- icons (inline SVG, crisp pixels) ---------- */
  function icon(id, px) {
    var it = IBY[id]; if (!it) return '';
    var pal = { a: it.p[0], b: it.p[1], c: it.p[2], d: it.p[3], o: '#1b120b', k: '#15100c', O: '#1b120b' }, g = SH[it.s], out = '';
    for (var y = 0; y < g.length; y++) for (var x = 0; x < g[y].length; x++) {
      var ch = g[y].charAt(x); if (ch === '.') continue;
      out += '<rect x="' + x + '" y="' + y + '" width="1.04" height="1.04" fill="' + (pal[ch] || '#000') + '"/>';
    }
    px = px || 40;
    return '<svg class="ndq-ico" viewBox="0 0 10 10" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' + out + '</svg>';
  }

  /* ---------- tiny toast stack ---------- */
  var toastOn = true, tbox = null;
  function toast(msg, kind) {
    if (!toastOn || !msg || typeof document === 'undefined' || !document.body) return;
    if (!tbox) {
      var st = document.createElement('style');
      st.textContent = '.ndq-toasts{position:fixed;right:12px;bottom:12px;z-index:99990;display:flex;flex-direction:column;gap:8px;pointer-events:none;max-width:calc(100vw - 24px)}' +
        '.ndq-toast{background:#2a1c11;color:#f3e6cd;border:2px solid #1b120b;border-left:5px solid #ff7a2f;border-radius:8px;padding:9px 13px;font:600 14px/1.3 "Trebuchet MS",system-ui,sans-serif;box-shadow:0 4px 0 #120b06;animation:ndqin .25s ease-out}' +
        '.ndq-toast.done{border-left-color:#ffd45e}@keyframes ndqin{from{transform:translateY(10px);opacity:0}}@media (prefers-reduced-motion:reduce){.ndq-toast{animation:none}}';
      document.head.appendChild(st);
      tbox = document.createElement('div'); tbox.className = 'ndq-toasts'; tbox.setAttribute('role', 'status'); tbox.setAttribute('aria-live', 'polite'); document.body.appendChild(tbox);
    }
    var t = document.createElement('div'); t.className = 'ndq-toast ' + (kind || ''); t.textContent = msg; tbox.appendChild(t);
    while (tbox.children.length > 3) tbox.removeChild(tbox.firstChild);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3200);
  }

  /* ---------- auto-wiring ---------- */
  addEventListener('nd:quest', function (e) { var d = (e && e.detail) || {}; progress(d.event, d.n, d); });
  addEventListener('nd:sparkle', function () { progress('sparkle', 1); });
  addEventListener('nd:levelup', function (e) { var d = (e && e.detail) || {}; if (d.level) setMax('level_reached', d.level); });
  if (NS) NS.on('external', function () { S = sane(adapter.load()); roll(); emit('nd:quest-change', {}); });
  addEventListener('storage', function (e) { if (!NS && e.key === KEY) { S = sane(adapter.load()); roll(); emit('nd:quest-change', {}); } });

  roll(); setMax('level_reached', levelFor(hubXP()));
  if (NS) { Object.keys(S.inv).forEach(function (id) { var it = IBY[id], have = NS.itemCount(id); if (it && S.inv[id] > have) NS.addItem(id, S.inv[id] - have, { name: it.name, r: it.r }); }); }

  window.NowDatzQuests = {
    version: 2, saveBacked: !!NS,
    progress: progress, track: progress, daily: daily, achievements: achievements, inventory: inventory,
    item: item, items: function () { return ITEMS.slice(); }, count: count, has: function (id) { return count(id) > 0; },
    claimDaily: claimDaily, claimAchievement: claimAchievement, claimChest: claimChest, useItem: useItem,
    grantItem: function (id, n) { var r = grantItem(id, n); changed(); return r; },
    level: level, msUntilReset: msUntilReset, rarity: RARITY, icon: icon,
    toasts: function (on) { toastOn = on !== false; },
    state: function () { return JSON.parse(JSON.stringify(S)); },
    total: total, setAdapter: function (a) {
      if (!a || typeof a.load !== 'function' || typeof a.save !== 'function') return; adapter = a;
      var r; try { r = a.load(); } catch (e) {}
      function take(o) { if (o) { S = sane(o); roll(); emit('nd:quest-change', {}); } }
      if (r && typeof r.then === 'function') r.then(take).catch(function () {}); else take(r);
    },
    reset: function () { S = fresh(); roll(); flush(); emit('nd:quest-change', {}); }
  };
})();
