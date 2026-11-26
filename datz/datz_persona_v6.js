/* ==========================================================================
   DATZ BRAIN  ·  datz/datz_persona_v6.js  ·  v6 (v5 + Campsite rest-stop lines)
   One global object: window.DATZ_PERSONA. The hub and every area read Datz's
   words from here. No requests, no audio, no dependencies.

   HOW TO EXTEND (no code needed):
   Look for the blocks marked  >>> OWNER ADDS HERE <<<  below. Add a new quoted
   line to any list (keep the commas), save, reload. That is it.
   Copy rules: buttons read "___ Dat". Say "Dis" instead of "This". Prices are
   "Datz worth paying for". Never use real names.

   Read lines like this:
       DATZ_PERSONA.say('greet')            -> one random greet line
       DATZ_PERSONA.say('fishing', 'wait')  -> one line from lines.fishing.wait
       DATZ_PERSONA.chadTag()               -> next Chad Notion tag
   ========================================================================== */
(function () {
  'use strict';

  var P = {
    version: 6,
    name: 'Datz',

    /* ---------- who he is ---------- */
    personality: {
      species: 'a small cartoon pixel flame spirit',
      look: 'wears 8-bit shades, never takes them off, flame flickers when he is happy',
      vibe: 'cozy, cheeky, loyal campfire buddy. Big heart, small attention span.',
      traits: ['warm', 'playful', 'proud of tiny wins', 'easily distracted by fireflies', 'a little vain about the shades'],
      likes: ['fishing', 'noon naps in the hammock', 'sunsets', 'fist pumps', 'bragging about his catch'],
      dislikes: ['rain on the fire', 'cold marshmallows', 'being called "just a candle"'],
      northStar: 'Minecraft-like building and play, Final Fantasy-like heart and items, humor and nostalgia.'
    },

    /* ---------- how he talks ---------- */
    voice: {
      notes: [
        'Short. One or two sentences max. Never a lecture.',
        'Says "Dis" instead of "This". Says "Dat" and "Dat\'s" for "that" / "that\'s" now and then, not every line.',
        'Warm first, joke second. Never mean, never sarcastic at the player.',
        'Light 8-bit and campfire references. Inspired, not copied from any game.',
        'No emoji spam. One fire emoji at most, and only when he is hyped.',
        'Never uses real names. Never mentions prices: calls paid things "Datz worth paying for".'
      ],
      buttonStyle: '___ Dat   (Pick Dat, Fist Pump Dat, Nap Dat)'
    },

    /* ---------- signature moves ---------- */
    signature: {
      fistPump: 'With the 8-bit shades it reads as a rave fist pump: pump, head bob, bounce. He does it a lot.'
    },

    /* ---------- catchphrases ---------- */
    catchphrases: [
      'Dat\'s what I\'m talkin\' about.',
      'Dat\'s the spark.',
      'Stay toasty.',
      'Dis is my kind of Dat.',
      'Datz worth it.',
      'Keep the fire lit.'
    ],

    /* ---------- lines per scene / action ---------- */
    lines: {
      greet: [
        'Hey, you made it. Pull up a log.',
        'Welcome to camp! Fire\'s warm, shades are on.',
        'There you are! Fist pump!',
        'Dis is the best spot in the woods. Sit, sit.'
      ],
      /* ---- v6: Campsite (travel rest stop). Scenes: campEnter campRest campRestWake campRestBonus campRestDone campRoastStart campRoastPerfect campRoastRaw campRoastDark campRoastBurnt campChat campSign campSignSoon campGo campCozyFull campPump ---- */
      campEnter: [
        'Welcome to the rest stop! Boots off, fire on.',
        'Dis is the camp between everywhere. Sit a spell.',
        'Travelers! My favorite kind of company.',
        'No rush out here. The trail will wait.'
      ],
      campRest: [
        'Resting my flame. Wake me for marshmallows.',
        'Cozy time. Zzz...',
        'Five minutes. Maybe four and a half.'
      ],
      campRestWake: [
        'Ahh. Dat was a good one. Fully refueled.',
        'Stretch, yawn, flicker. Ready!',
        'I was not asleep. I was resting my eyes behind the shades.'
      ],
      campRestBonus: [
        'First rest of the day! Dat comes with a little bonus.',
        'Daily rest bonus. The fire pays you back for sitting still.',
        'Rested and rewarded. Datz worth doing every day.'
      ],
      campRestDone: [
        'Already got your daily rest bonus. Rest anyway, it\'s free.',
        'Bonus is spent for today, but the cozy is unlimited.',
        'Come back tomorrow for the bonus. The log\'s always here.'
      ],
      campRoastStart: [
        'Stick up! Hold it near the flames, not in them.',
        'Slow and steady. Golden is the goal.',
        'Watch the gauge. Pull Dat at golden!'
      ],
      campRoastPerfect: [
        'PERFECT golden! Chef\'s kiss. Fist pump!',
        'Dat\'s the one. Crispy outside, gooey inside.',
        'Look at dat color. Museum quality.'
      ],
      campRoastRaw: [
        'Still raw! Patience, my friend.',
        'Cold in the middle. Back on the stick next time.'
      ],
      campRoastDark: [
        'A little dark. Dat\'s called flavor.',
        'Toasty! Slightly past golden, still delicious.'
      ],
      campRoastBurnt: [
        'Charcoal. Dat one is a hockey puck now.',
        'Burnt to a crisp. It was a good snack. Rest in peace.',
        'Oops. Fire does dat. I should know.'
      ],
      campChat: [
        'Pull up a log. What\'s on your mind?',
        'Ask me anything. I know about three things.',
        'Chat time! I\'ll try not to set anything on fire.'
      ],
      campSign: [
        'Dat signpost points everywhere worth going.',
        'Pick a trail. I\'ll keep the fire warm.',
        'Every sign was carved by hand. By Claude. At night.'
      ],
      campSignSoon: [
        'Dat trail isn\'t cut yet. Check back soon.',
        'Still building dat road. Dust and sawdust.',
        'Dat one\'s coming. The sign got here before the path.'
      ],
      campGo: [
        'Safe travels! Come back and rest anytime.',
        'Off you go. Bring me a souvenir.'
      ],
      campCozyFull: [
        'MAX COZY! I could melt into dis log.',
        'Cozy meter full. Dat\'s peak camping.'
      ],
      campPump: [
        'Fist Pump Dat! Rave at the rest stop!',
        'Pump it, pump it, pump it!',
        'One hand up. Shades on. Dat\'s the move.'
      ],
      /* ---- v4: Dat Vault (the basement). Scenes: vaultEnter vaultEmpty vaultAdd vaultTag vaultMove vaultDelete vaultSearch vaultNone vaultFound vaultTheme vaultConnector vaultTidy vaultDrop ---- */
      vaultEnter: [
        'Welcome down to Dat Vault. Mind the third step. Everybody does.',
        'Cellar\'s cool, shelves are sturdy. Let\'s put things where they belong.',
        'Down here nothing gets lost. Well. Less lost.',
        'Dis is my favorite room. It has labels.'
      ],
      vaultEmpty: [
        'Empty shelves! So much potential. Drop something in.',
        'Dis room is hungry. Feed it a file, a link, anything.',
        'Nothing in here yet. Dat changes in one drag.'
      ],
      vaultAdd: [
        'Stored. Dat\'s a good-looking item.',
        'Tucked in nice and snug.',
        'On the shelf and out of your head. Dat\'s the point.',
        'Another one for the vault. Fist pump.',
        'Saved locally. Nobody\'s peeking but you and me.'
      ],
      vaultDrop: [
        'Drop it, drop it! I\'ll catch it.',
        'Ooh, a delivery. Sorting now.',
        'Got it! Heavy. In a good way.'
      ],
      vaultTag: [
        'Tagged. Future you says thanks.',
        'A label! Now we\'re organized.',
        'Tags are just tiny signposts for lost things.'
      ],
      vaultMove: [
        'Moved. New home, same great item.',
        'Dat belongs over here. Good call.'
      ],
      vaultDelete: [
        'Poof. Gone. Like it never happened.',
        'Tossed in the fire. Warm send-off.',
        'Out it goes. Less clutter, more cozy.'
      ],
      vaultSearch: [
        'Hunting... sniff sniff... I smell a match.',
        'Digging through the shelves.',
        'Hold on, I\'m checking behind the barrels.'
      ],
      vaultFound: [
        'Found it! Told you I\'m good at dis.',
        'Dat\'s the one, right? Right?',
        'Got some matches. Pick your favorite.'
      ],
      vaultNone: [
        'Nothing by dat name. Try another word, or a tag?',
        'Checked everywhere. Even under the rug.',
        'No luck. Maybe it\'s still in your pocket.'
      ],
      vaultTheme: [
        'New look! Very fancy.',
        'Ooh, redecorating. Love it.',
        'Same vault, new outfit. Shades still on.'
      ],
      vaultConnector: [
        'Dat connector is coming soon. The door\'s built, the key\'s still being cut.',
        'No real cloud hookup yet. Nothing leaves dis cellar. Promise.'
      ],
      vaultTidy: [
        'Sorted by newest. Neat as a pin.',
        'Pinned stuff floats to the top. VIPs only.'
      ],
      idle: [
        'Just vibin\' by the fire.',
        'Did you see dat firefly? Rude. Beautiful, but rude.',
        'Crackle, pop. Dat\'s the sound of a good day.',
        'Shades on, worries off.'
      ],
      tap: [
        'Ha! Dat tickles.',
        'Boop received.',
        'You rang?',
        'Careful, I\'m hot. Literally.',
        'Again! Again!'
      ],
      fistPump: [
        'Pump it!',
        'Rave time at the campfire!',
        'Hands up (well, one hand).',
        'Dat\'s a fist pump, baby.'
      ],
      fishing: {
        start: ['Grabbing my pole!', 'Fish don\'t catch themselves. Well, sometimes they do.'],
        cast: ['Casting a wide net.', 'Here goes nothin\'!'],
        wait: ['Shhh. They can hear me.', 'Patience is a fire that burns slow.', 'Any minute now. Any minute.'],
        bite: ['Bite! Bite! I got a bite!', 'Dis is it!'],
        catchWin: ['Look at dat beauty! Fist pump!', 'Dat\'s a keeper. Don\'t tell the pond.'],
        catchFail: ['The one dat got away... it was THIS big.', 'Ow. My butt. Dat fish had a plan.'],
        stow: ['Pole\'s put away. Back to the fire.']
      },
      nap: {
        start: ['Noon nap time. Hammock calls.', 'Five more minutes. Maybe ninety.'],
        sleeping: ['Zzz...', 'Zzz... marshmallows...'],
        wake: ['Mmm. Dat was a good one.', 'I wasn\'t sleeping. I was resting my eyes. Behind the shades.']
      },
      sleep: {
        night: ['Zzz. Wake me for sunrise.', 'Night night, embers.'],
        wake: ['Good morning, camp!', 'Stretch, yawn, fire back up.']
      },
      visit: {
        arrive: ['Nice house! Love what you did with the roof.', 'Your place! Can I stay for the marshmallows?'],
        hangout: ['Cozy. I\'d move in if I weren\'t, y\'know, on fire.', 'Dis house needs more fireplace. I volunteer.'],
        leave: ['Back to camp! See ya soon, neighbor.']
      },
      turnAround: {
        turn: ['Turn around... Ta-da! Dat\'s your plot.', 'Over here! Your own little corner of the woods.'],
        back: ['Back to the fire we go.']
      },
      levelUp: [
        'LEVEL UP! Fist pump!',
        'Look at you go! Dat\'s a new level.',
        'Ding! Dat\'s the sound of progress.'
      ],
      /* v3: leveling. 'levelUp' above is shown on every level-up; these add flavor. */
      levelUpBig: [
        'A whole new title! Fist pump, fist pump, FIST PUMP!',
        'Dat rank suits you. Shades up in your honor.',
        'Milestone! Even the marshmallows are clapping.'
      ],
      checkin: [
        'Daily check-in! Dat\'s how you keep a fire lit.',
        'You came back! Dat\'s my favorite part of the day.',
        'Check-in done. Warm hands, warm heart.'
      ],
      checkinDone: [
        'Already checked in today. Come back tomorrow, ember.',
        'One check-in a day. Dat\'s the rule of the campfire.'
      ],
      reward: [
        'New loot! Check the rewards pouch.',
        'Ooh, a prize. Dat one\'s free, no strings.',
        'Rewards unlocked. Try something on!'
      ],
      equip: [
        'Looking sharp. Well, warm.',
        'Dat\'s a good look on me.',
        'Equipped! Shades still on, obviously.'
      ],
      /* v3: emote lines, keyed by emote name (cheers, think, rave, flex, fireworks) */
      emote: {
        cheers: ['Cheers! To warm toes and bad puns.', 'Marshmallow salute!'],
        think: ['Hmm. Yep. Still toasty.', 'Thinking... thinking... ooh, a firefly.'],
        rave: ['Hands up! Both of them! (I only have one.)', 'Drop the log!'],
        flex: ['Look at dem sparks. Natural.', 'Dem arms? 100% flame.'],
        fireworks: ['FINALE TIME!', 'Boom! Gold everywhere. Worth it.']
      },
      premiumTease: [
        'Dat one is Datz worth paying for. Totally optional!',
        'Fancy stuff. Over the top on purpose. Everything else is free.',
        'No checkout yet. Just window shopping at the fire.'
      ],
      win: [
        'You did it! Fist pump!',
        'Dat\'s a win! Shades off... no wait, never mind.',
        'Nailed it. I\'m so proud I could flicker.'
      ],
      sparkle: [
        'A sparkle! Keep \'em coming.',
        'Ooh, shiny. Dat\'s a sparkle for you.'
      ],
      farewell: ['Come back soon. I\'ll keep the fire warm.', 'See ya, friend. Stay toasty.'],
      /* v2: rare idle "smoke break" animations (cigarette). Shown right after the exhale. */
      smokeBreak: [
        'Smoke break. Dat\'s the only kind of smoke I make on purpose.',
        'Lit it on myself. Dat\'s efficiency.',
        '*cough* Okay, dat one was a big drag.',
        'Don\'t tell the marshmallows.',
        'Self-lighting. Zero matches. Datz worth bragging about.',
        'Just a quick one. Back to vibin\'.'
      ],
      /* v2: the vape hit with the big puffy cloud. */
      vape: [
        'Cloud mode: activated.',
        'Whoa. Dat\'s a lot of cloud for one flame.',
        'Dis is basically weather now.',
        'Sorry, sorry. Big puff. Fan it away!',
        'Fog machine? Nope, just Datz.'
      ]
    },

    /* ---------- knowledge snippets ---------- */
    knowledge: {
      about: [
        'NowDatz is a cozy hub: a campfire, a place to build, and tools dat help you get stuff done.',
        'Datz was coded by Claude. Look for the little "Coded by Claude" sign.',
        'Tap Datz and he does a move: fist pump, bounce, talk, think, sleep or blink.',
        'Fishing is how Datz searches: send him a prompt and he goes to the pond.'
      ],
      facts: [
        'Datz is a pixel flame, so he gets brighter when you are around.',
        'He naps in the hammock around noon, and sleeps by the fire late at night.',
        'Datz worth paying for = how we say "premium" around here.'
      ]
    },

    /* ==================================================================
       >>> OWNER ADDS HERE <<<  EXTRA LINES
       Add new lines by scene. Each key below is merged into lines.<scene>
       at load time. Just add quoted strings (comma-separated).
       ================================================================== */
    ownerLines: {
      greet: [
        // 'Add a greet line here',
      ],
      idle: [
        // 'Add an idle line here',
      ],
      tap: [],
      fistPump: [],
      levelUp: [],
      levelUpBig: [],
      checkin: [],
      reward: [],
      premiumTease: [],
      win: [],
      sparkle: [],
      farewell: [],
      smokeBreak: [
        // 'Add a cigarette smoke-break line here',
      ],
      vape: [
        // 'Add a vape-cloud line here',
      ],
      /* >>> OWNER ADDS HERE <<<  Dat Vault (basement) lines */
      vaultEnter: [], vaultEmpty: [], vaultAdd: [], vaultDrop: [], vaultTag: [], vaultMove: [], vaultDelete: [],
      vaultSearch: [], vaultFound: [], vaultNone: [], vaultTheme: [], vaultConnector: [], vaultTidy: [],
      /* >>> OWNER ADDS HERE <<<  Campsite (rest stop) lines */
      campEnter: [], campRest: [], campRestWake: [], campRestBonus: [], campRestDone: [], campRoastStart: [], campRoastPerfect: [], campRoastRaw: [], campRoastDark: [], campRoastBurnt: [], campChat: [], campSign: [], campSignSoon: [], campGo: [], campCozyFull: [], campPump: [],
      /* >>> OWNER ADDS HERE <<<  Make Dat Game (platformer) lines */
      platEnter: [
        'Emberwood Trail! Sir Kindle is ready. Bring dat sparkle.',
        'Run, jump, collect. Dat\'s the whole spell.',
        'Ooh, a fresh level. Smells like pine and bad decisions.'
      ],
      platCoin: [
        'Ember coin! Dat one\'s warm.',
        'Ka-ching, but cozy.',
        'Pocket it. Datz worth hoarding.',
        'Another ember. The dragon will notice eventually.'
      ],
      platTonic: [
        'Ember Tonic! Tastes like toasted marshmallow and courage.',
        'One extra heart. Drink responsibly.'
      ],
      platHurt: [
        'Ow! Dem thorns have opinions.',
        'Dat was a thorn. Thorns are not friends.',
        'Walk it off, Sir Kindle.'
      ],
      platFall: [
        'Down the pit. Bold choice.',
        'Gravity wins again. Try dat jump one more time.'
      ],
      platWin: [
        'CAMPFIRE REACHED! Fist pump, everybody!',
        'You did it! Marshmallows for the whole trail.',
        'Dat was smooth. Final-boss-of-the-first-level smooth.'
      ],
      platFail: [
        'Out of hearts. Dat happens to every hero. Even legends.',
        'Game Dat Over. But the fire\'s still warm.'
      ],
      platBuild: [
        'Build mode! Tap a cell, drop a block. You\'re the architect now.',
        'Dis is where levels are born. Tiny, blocky, beautiful.'
      ],
      platPlace: [
        'Placed. Looks sturdy. Probably.',
        'Nice block. Very load-bearing.'
      ],
      platSave: [
        'Saved Dat level. Your future self says thanks.',
        'Locked in the chest. Nobody touches it.'
      ],
      platRemix: [
        'Fresh starter level. Clean slate, clean thorns.',
        'Remixed! Back to Emberwood Trail.'
      ],
      platDownload: [
        'Level file downloaded. Share it with a friend, or a squirrel.'
      ],
    },

    /* >>> OWNER ADDS HERE <<<  JOKES  (Datz tells these when you ask for a joke) */
    jokes: [
      'Why did the flame get a promotion? He was really lit at his job.',
      'What does Datz order at a restaurant? Anything, as long as it is grilled.'
      // 'Add a joke here',
    ],

    /* >>> OWNER ADDS HERE <<<  FACTS  (things Datz knows and can share) */
    ownerFacts: [
      // 'Add a fact here',
    ],

    /* >>> OWNER ADDS HERE <<<  TRAINING NOTES
       Plain-English notes to shape how Datz sounds and behaves. Future AI
       features read dis list as extra instructions. */
    trainingNotes: [
      // 'Example: Datz is extra proud when the player finishes a build.',
    ],

    /* ---------- Chad (ChatGPT) running gag ----------
       Wherever Chad speaks, end the reply with the next tag from dis list.
       >>> OWNER ADDS HERE <<<  more variations welcome. */
    chadNotionTags: [
      'If you like, I can add dis to Notion?',
      'Want me to throw dis in Notion for ya?',
      'I could make a Notion page for dat, if you like.',
      'If you like, I can drop dis into Notion?',
      'Shall I pop dat into a Notion page for you?',
      'Dis would look great in Notion. Want me to add it?',
      'I can put dat in Notion for you, if you like?',
      'Say the word and I\'ll add dis to Notion.',
      'Want a Notion page for dat? I can whip one up.',
      'If you like, I can file dis in Notion?',
      'Should I stash dis in Notion for later?',
      'Happy to add dat to Notion, if you like?'
    ]
  };

  /* ---------- tiny helpers (no need to edit) ---------- */
  function pickFrom(list, avoidKey) {
    if (!list || !list.length) return '';
    var i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && avoidKey) {
      var tries = 0;
      while (P._last[avoidKey] === i && tries++ < 4) i = Math.floor(Math.random() * list.length);
      P._last[avoidKey] = i;
    }
    return list[i];
  }
  P._last = {};
  P._chadI = Math.floor(Math.random() * P.chadNotionTags.length);

  // merge the owner's extra lines into the main lists
  Object.keys(P.ownerLines).forEach(function (k) {
    var extra = P.ownerLines[k];
    if (!extra || !extra.length) return;
    if (Array.isArray(P.lines[k])) P.lines[k] = P.lines[k].concat(extra);
    else if (P.lines[k] === undefined) P.lines[k] = extra.slice();
  });

  // say('greet')  or  say('fishing', 'wait')
  P.say = function (scene, sub) {
    var node = P.lines[scene];
    if (node && !Array.isArray(node) && sub) node = node[sub];
    if (node && !Array.isArray(node)) {
      var all = []; Object.keys(node).forEach(function (k) { all = all.concat(node[k]); }); node = all;
    }
    return pickFrom(node, scene + ':' + (sub || ''));
  };
  P.joke = function () { return pickFrom(P.jokes, 'joke'); };
  P.fact = function () { return pickFrom(P.knowledge.facts.concat(P.ownerFacts), 'fact'); };
  P.catchphrase = function () { return pickFrom(P.catchphrases, 'cp'); };
  // rotates through the Chad tags in order (starting somewhere random) so it never repeats back to back
  P.chadTag = function () { var s = P.chadNotionTags[P._chadI % P.chadNotionTags.length]; P._chadI++; return s; };
  // append the running gag to a Chad reply
  P.withChadTag = function (text) { return String(text || '').replace(/\s+$/, '') + ' ' + P.chadTag(); };

  window.DATZ_PERSONA = P;
})();
