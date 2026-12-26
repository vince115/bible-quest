import { CARD_RARITY, type Rarity } from "@/components/cards/rarity";
import { withCopies } from "./copies";
import type { AideBase, AideId, BaseCharacterId, BaseEnemyId, CardDef, CardId, CharacterId, Element, EnemyId, GoliathActionId, SkillDef, SkillId, StageId } from "./types";

// Prototype v2 (energy-card version) numbers. Change only with the designer's approval.
export const RULES_V2 = {
  openingHand: 5,
  drawPerTurn: 3,
  maxHand: 7,
  // The starter cards' conditional extras.
  repairShielded: 10, // Craftsman: more Shield on an ally who already has some
  spearWithShield: 20, // Warrior: more damage behind a Shield
  gatherLowHand: 2, // Manna gatherer: draw one more with this many cards or fewer in hand
  serviceWithMoses: 1, // Levite: more Faith with Moses or Aaron
  hornsWithJoshua: 1, // Priest: more Attack with Joshua
  pitchersWithGideon: 20,
  savedAliveShield: 20, // Midwife: a Shield too for an ally at half HP or less
  guardsWithRahab: 10,

  /** Faith and Guard carry over between turns up to these caps; Attack resets each turn. */
  maxFaith: 6,
  maxGuard: 6,
  /** David's passive "Against the Giant": while Faith ≥ this, David's attacks +giantBonus. */
  giantFaith: 3,
  giantBonus: 20,

  /** Victory when Goliath falls; the others flee (1 Sam 17:51). */
  archerDamage: 30,
  /** What a reinforcement's strike on the front row does, and its HP against its base card's. */
  aideDamage: 40,
  aideHpMult: 2,
  /** Against a big party the boss hits harder: this much more for each ally past three (the v3 board). */
  bossBoostPerAlly: 0.2,
  /** ...and where no reinforcements come (no guard, or one the boss summons), it has this much more HP for each ally past three. */
  bossHpPerAlly: 0.25,
  spear: 30,
  crush: 90,
  swing: 50,
  defyTargets: 2,

  healAmount: 50,
  ariseHp: 70,
  covShield: 30,
  /** The Serpent of Eden. Coil hits every ally. */
  fang: 60,
  fangShed: 80,
  coil: 40,
  temptFaith: 1,
  /** The Flood: Rain and Deluge hit every ally (Deluge only after the waters Rise); from turn prevailTurn the waters prevail (+prevailBonus). */
  rain: 30,
  surge: 60,
  deluge: 60,
  prevailTurn: 4,
  prevailBonus: 20,
  /** Pharaoh's chariots: Pursuit hits two allies; at half HP the wheels come off (a lost action, and Charge weakens). */
  charge: 60,
  chargeWheelsOff: 40,
  pursue: 30,
  pursueTargets: 2,
  arrows: 20,
  /** The walls of Jericho: the defenders throw stones and shoot; Repair mends the wall until it cracks at half HP. */
  stones: 40,
  repair: 40,
  boulder: 70,
  /** The prophets of Baal: Cry does nothing (no voice); in a frenzy (half HP) it drains Faith and Cut hits harder. Cut also wounds them. */
  leap: 30,
  cut: 60,
  cutFrenzy: 80,
  cutSelf: 20,
  cryFaith: 1,
  /** The lions: Roar shakes allies; Pounce hits the front line; Maul hunts the weakest ally. */
  roarTargets: 2,
  pounce: 70,
  maul: 50,
  /** The presidents and princes who plot against Daniel (the first round of the lions' stage): Accuse shakes allies; the Decree hits the front line. */
  accuseTargets: 2,
  decree: 40,
  /** Satan in the wilderness: the lure of the man he seems to be; his fiery darts and his devouring once he is shown for what he is. */
  lure: 80,
  darts: 70,
  devour: 150,
  /** The pinnacle of the temple picks off the weakest ally; the kingdoms of the world dazzle two allies. At half HP the demon rages. */
  pinnacle: 100,
  /** A boss that calls minions to the front line: when one already stands, the host closes ranks and the boss heals this much. */
  hostHeal: 40,
  dartsRage: 100,
  devourRage: 200,
  /** Satan in his true form (the hell level): every blow of his this much harder than the same blow in round 2. */
  revealedBoost: 0.2,
  /** Legion: We Are Many hits two allies (every ally once unleashed at half HP); Break the Chains hits the front; Torment shakes allies. */
  many: 20,
  manyTargets: 2,
  chains: 50,
  tormentTargets: 1,

  /** Story bonuses: a character fighting in their own Bible story. */
  /** Sling Stone away from Goliath: ordinary damage, no Stun. */
  slingStoneElsewhere: 80,
  /** Adam in Eden: Till the Ground +20, Keep the Garden Shield +30. */
  edenTillBonus: 20,
  edenKeepBonus: 30,
  /** Eve in Eden: Mother of All Living +20, and every ally's attacks on the Serpent +20 (Genesis 3:15). */
  edenMotherBonus: 20,
  edenSeedBonus: 20,

  /** Story bonuses for the other stages' heroes: their signature skill is the stage's climax, like David's Sling Stone. */
  /** Noah at the ark: Build the Ark +30 Shield (the ark saves). */
  arkStoryShield: 30,
  /** Moses at the Red Sea: Part the Red Sea is a fixed 150 (the waters cover the chariots). */
  redSeaStoryDamage: 150,
  /** Joshua at Jericho: Jericho Falls is a fixed 120 (the wall falls down flat). */
  jerichoStoryDamage: 120,
  /** Elijah on Carmel: Fire on Carmel is a fixed 150 (the fire of the LORD falls). */
  carmelStoryDamage: 150,
  /** Daniel in the den: Stone Cut Without Hands +30. */
  lionsStoryBonus: 30,
  /** Jesus at Gerasa: Walking on Water also rebukes Legion for this much ("Come out of the man"). */
  gerasaStoryDamage: 100,

  /** Enemy cards played on the player's side. */
  shieldUpAmount: 50,

  /**
   * Personal pools (prototype): every character has MP (spells) and SP (strikes). MP is on the same scale as HP:
   * a character's MP cap is mpHpRatio × their HP, and one "point" of a skill's cost, a card's amount or a regeneration
   * is worth mpUnit MP (a cost-2 spell takes 60 MP). SP works the same way with spUnit (a cost-2 strike takes 20 SP).
   * Scripture cards: red gives SP, blue gives MP, green shields the chosen ally for cardShield per point.
   */
  /**
   * Tabletop rules (the version that can be printed): everything is a small whole number and the cards are the record.
   * Energy cards (red attack, green heal, blue magic) are stuck under a character, at most attachPerTurn a turn, and a
   * character can hold energyCap(rarity) in total value. A skill is paid with the cards of its own colour: strikes red,
   * heals and defence (guard) green, magic (faith) blue. flatValues: every energy card is worth 1 instead of its printed 1-3.
   * Elements add or take away elementBonus.
   */
  table: {
    attachPerTurn: 2,
    flatValues: false,
    elementBonus: 10,
    /** In the tabletop mode a Shield is extra HP: it stays until damage uses it up (no timing to remember), up to bonusCap. */
    bonusCap: 60,
    /** The free basic attack every character can make once a turn (it takes their action), by rarity. */
    basicDamage: { N: 10, R: 10, SR: 20, SSR: 20, UR: 30, GR: 40 } as Record<Rarity, number>,
    cap: { N: 3, R: 4, SR: 5, SSR: 6, UR: 8, GR: 10 } as Record<Rarity, number>,
  },
  pools: {
    mpUnit: 30,
    mpHpRatio: 1,
    startMpFraction: 0.5,
    mpRegen: 1,
    spUnit: 10,
    spCap: 60,
    startSp: 20,
    spRegen: 10,
    cardShield: 20,
  },

  /** Adam's Keep the Garden: Shield on himself. */
  keepShield: 50,
  /** Cain's Fruit of the Ground also gives Faith; his Mark strikes back at every enemy that hits him. */
  offeringFaith: 1,
  markRetaliate: 30,
  /** Abel's Firstlings of the Flock heals one ally; when he falls, Yet Speaketh shields every ally and gives Faith. */
  firstlingsHeal: 40,
  speakethShield: 30,
  speakethFaith: 1,
  /** Noah's Build the Ark shields every ally; his Rainbow Covenant (once per battle) heals every ally and lifts Shaken. */
  arkShield: 40,
  rainbowHeal: 50,
  /** Abraham's Look Toward Heaven gives Faith; The LORD Will Provide (once per battle) draws cards. */
  starsFaith: 2,
  provideDraw: 3,
  /** Isaac's Hundredfold Harvest hits harder with Abraham in the line-up; the Ram leaves a falling ally at this HP. */
  harvestBlessing: 20,
  ramHp: 10,
  /** Jacob's Wrestle Until Dawn costs him HP and wins the party Faith. */
  wrestleCost: 10,
  wrestleFaith: 1,
  /** Joseph's Storehouses heal and shield every ally; God Meant It for Good turns half the party's lost HP into damage. */
  granaryHeal: 30,
  granaryShield: 20,
  goodCap: 100,
  /** Moses' Hold Up His Hands: every ally's attacks this turn +20. */
  handsBonus: 20,
  /** Aaron's Blessing heals and shields one ally. */
  blessingHeal: 30,
  blessingShield: 30,
  /** Miriam's Song of the Sea gives Faith and lifts Shaken from everyone. */
  songFaith: 2,
  /** Moses at Sinai: The Ten Words shield every ally and give Faith. */
  tenWordsShield: 30,
  tenWordsFaith: 1,
  /** Rahab's Hide the Spies shields one ally. */
  hideShield: 40,
  /** Deborah's Up! This Is the Day gives Attack energy. */
  upTodayAttack: 2,
  /** Gideon's Sign of the Fleece gives Faith and draws a card. */
  fleeceFaith: 1,
  fleeceDraw: 1,
  /** Ruth's Gleaning draws cards. */
  gleanDraw: 2,
  /** Naomi's Counsel heals one ally (double for Ruth); Restorer of Life raises a fallen ally. */
  counselHeal: 30,
  restorerHp: 50,
  /** Boaz's Under His Wings shields one ally. */
  wingsShield: 60,
  /** Hannah's Silent Prayer gives Faith (more with Samuel beside her); her Song heals every ally. */
  prayerFaith: 1,
  prayerSamuelFaith: 2,
  hannahSongHeal: 40,
  /** Saul's Rash Offering gives Faith at once, but Saul is Shaken next turn. */
  rashFaith: 2,
  /** Abigail's Provision heals every ally; her Intercession softens every hit this turn. */
  provisionHeal: 20,
  intercedeBlock: 20,
  /** Solomon's Ask for Wisdom gives Faith and Attack; Fire from Heaven also heals every ally. */
  wisdomFaith: 1,
  wisdomAttack: 1,
  templeFireHeal: 30,
  /** Elijah's Fed by Ravens heals him and draws a card. */
  ravensHeal: 40,
  ravensDraw: 1,
  /** Elisha's Healing the Waters (double with Elijah beside him); Chariots of Fire shield every ally. */
  healWatersHeal: 20,
  chariotsShield: 50,
  /** Jonah comes back out of the fish with this HP, once per battle. */
  fishHp: 50,
  /** Esther's Fasting gives Faith at the cost of her HP. */
  fastingFaith: 2,
  fastingCost: 10,
  /** Nehemiah's wall: Shield to every ally, +10 per earlier course this battle, up to the cap. */
  wallShield: 20,
  wallStep: 10,
  wallCap: 50,
  /** Sword and Trowel also shields Nehemiah. */
  trowelShield: 20,
  /** Zechariah: Incense gives Faith and a small Shield to all; His Name Is John (from turn 3) heals all and gives Faith. */
  incenseFaith: 1,
  incenseShield: 10,
  johnTurn: 3,
  johnHeal: 40,
  johnFaith: 2,
  /** Mary's Handmaid gives Faith; the Magnificat takes a share of the leader's HP. */
  handmaidFaith: 1,
  magnificatShare: 0.25,
  /** Joseph of Nazareth's Carpenter's Hands shield and heal one ally (double for Mary). */
  carpenterShield: 30,
  carpenterHeal: 20,
  /** John the Baptist: the Axe hits wood enemies double; Baptism heals every ally (+1 Faith with Zechariah). */
  baptismHeal: 30,
  /** Jesus (risen): Peace Be unto You heals one ally; I Am with You Alway shields every ally and gives Faith; the Loaves feed everyone. */
  risenPeaceHeal: 50,
  alwayShield: 40,
  alwayFaith: 2,
  loavesHeal: 40,
  loavesDraw: 3,
  loavesFaith: 1,
  /** Jesus (UR) rises on the third day: two turns after the turn he falls, with full HP. */
  riseAfter: 2,
  /** Peter: the Great Catch draws cards and gives Attack; his attacks are stronger with Jesus beside him. */
  catchDraw: 2,
  catchAttack: 1,
  peterWithJesus: 20,
  /** Andrew's A Lad Here draws cards and gives Faith. */
  ladDraw: 2,
  ladFaith: 1,
  /** John the Apostle's Love One Another heals and shields every ally (double with Jesus beside him). */
  loveHeal: 20,
  loveShield: 20,
  /** Matthew: Leaving the Tax Booth turns Guard into Attack; the Feast heals every ally and draws a card. */
  taxBoothAttack: 2,
  feastHeal: 30,
  feastDraw: 1,
  /** James: Mending the Nets heals one ally; Boanerges hits harder with John; when he falls, every attack +10. */
  mendHeal: 30,
  boanergesWithJohn: 20,
  cupBonus: 10,
  /** Thomas: Reach Hither Thy Finger gives Faith and makes him believe. */
  fingerFaith: 1,
  /** Mary Magdalene: Spices heal one ally; I Have Seen the Lord raises a fallen ally (Jesus at once, in full). */
  spicesHeal: 30,
  seenHp: 60,
  /** Martha: Serving turns Attack into Guard; Thy Brother Shall Rise Again brings the next fallen ally back with this HP. */
  servingGuard: 2,
  riseAgainHp: 50,
  /** Zacchaeus: the Sycamore gives Faith; Restore Fourfold gives Attack and Faith. */
  sycamoreFaith: 1,
  fourfoldAttack: 2,
  fourfoldFaith: 2,
  /** Mary of Bethany: At His Feet gives Faith (+1 Guard with Martha); Spikenard heals and shields every ally. */
  feetFaith: 2,
  spikenardHeal: 30,
  spikenardShield: 30,
  /** Lazarus: Loose Him shields and steadies one ally; Many Believed gives Faith and heals everyone a little. */
  looseShield: 30,
  believedFaith: 1,
  believedHeal: 10,
  /** Stephen's Heavens Opened heals every ally and lifts Shaken. */
  heavensHeal: 40,
  /** Philip: Here Is Water heals and steadies one ally; Preaching in Samaria hits every enemy and gives Faith. */
  waterHeal: 30,
  samariaFaith: 1,
  /** Paul: the Armour of God shields and steadies every ally; the Sword of the Spirit gives Faith; weak, he is strong. */
  armourShield: 30,
  swordFaith: 1,
  strongWhenWeak: 20,
  /** Barnabas: Encouragement steadies everyone and gives Attack (and shields Paul); Sold His Field gives Faith once. */
  encourageAttack: 1,
  encouragePaulShield: 30,
  fieldFaith: 3,
  /** Silas: Hymns at Midnight steady everyone and give Faith (more with Paul). */
  hymnsFaith: 1,
  hymnsPaulFaith: 2,
  /** Timothy: Be an Example strengthens every attack this turn; Stir Up the Gift hits harder with Paul. */
  exampleBonus: 10,
  stirWithPaul: 20,
  /** Lydia: Purple Cloth shields one ally and gives Faith; Abide in My House heals everyone (+1 Faith with Paul or Silas). */
  purpleShield: 30,
  purpleFaith: 1,
  abideHeal: 30,
  /** Priscilla: Tentmaking shields every ally; Expounding the Way strengthens one ally's attacks this turn. */
  tentShield: 20,
  expoundBonus: 30,
  /** Eli: Go in Peace heals one ally and gives Faith (double for Hannah); Speak, Lord lets an ally act again. */
  peaceHeal: 20,
  peaceFaith: 1,
  /** Aquila shields himself when he steps in front, with Priscilla beside him. */
  aquilaShield: 20,
  /** Dorcas: Garments heal and shield every ally a little; Almsdeeds heals one ally. */
  garmentHeal: 10,
  garmentShield: 10,
  almsHeal: 30,
  /** Cornelius' Prayers and Alms give Faith (+1 Attack with Peter in the line-up). */
  memorialFaith: 1,
  /** Apollos: Mighty in the Scriptures hits harder with Priscilla or Aquila; Watered heals every ally. */
  scripturesWithTeachers: 20,
  wateredHeal: 20,
  /** Phoebe: Succourer of Many heals one ally and gives Guard; Bearer of the Letter gives Faith and draws (more with Paul). */
  succourHeal: 30,
  letterFaith: 1,
  letterDraw: 1,
  /** Luke: the Beloved Physician heals one ally (double for Paul); In Order draws cards; with Paul he is shielded each turn. */
  physicianHeal: 40,
  orderDraw: 2,
  lukeShield: 10,
  /** John Mark: Departing gives Faith but he is Shaken next turn; Profitable hits harder with Barnabas or Paul. */
  departFaith: 2,
  profitableWith: 20,
  /** Titus: Set in Order gives a Guard and an Attack; Earnest Care shields every ally (more with Paul). */
  earnestShield: 20,
  earnestPaulShield: 30,
  /** Philemon: Refreshed heals and steadies every ally; Receive Him raises a fallen ally (more with Paul). */
  refreshHeal: 20,
  receiveHp: 50,
  receivePaulHp: 80,
  /** Onesimus' Brother Beloved gives Faith. */
  brotherFaith: 1,
  /** Nicodemus: By Night draws (2 with Jesus) and gives Faith. */
  nightDraw: 1,
  nightFaith: 1,
  /** The Samaritan woman: Living Water heals every ally (double with Jesus). */
  livingHeal: 20,
  /** Simeon: Nunc Dimittis heals and shields everyone, then Simeon departs in peace. */
  nuncHeal: 40,
  nuncShield: 20,
  /** Anna: Night and Day shields everyone a little and gives Faith; Gave Thanks gives Faith (2 with Simeon). */
  annaShield: 10,
  /** The boy with the loaves: the Basket gives Faith (and heals everyone with Jesus). */
  basketFaith: 3,
  /** Elizabeth: the babe Leaped heals everyone (+1 Faith with Mary or John the Baptist); Blessed Among Women heals and shields an ally (double for Mary). */
  leapHeal: 20,
  blessedHeal: 40,
  blessedShield: 20,
  /** Mordecai: Would Not Bow shields him and steadies every ally; For Such a Time gives Faith (2 with Esther). */
  bowShield: 30,
  /** Sarah: Laughter heals everyone and gives Faith (2 with Abraham or Isaac); Too Hard restores an ally to full HP once. */
  laughHeal: 20,
  /** Rebekah: Drink, My Lord heals an ally; Water for the Camels heals and shields everyone (+1 Faith with Isaac). */
  drinkHeal: 30,
  camelsHeal: 20,
  camelsShield: 10,
  /** Rachel: Keeping the Sheep shields everyone (double with Jacob or Joseph); A Few Days gives Faith (2 with Jacob). */
  sheepShield: 10,
  /** Barak: If Thou Wilt Go gives Attack (2 with Deborah); Down from Tabor strikes (+20 with Deborah). */
  thouGoAttack: 1,
  /** Jael: the Tent Peg strikes hard (+30 on a foe at half HP or less). */
  pegFinish: 30,
  /** Joseph of Arimathea: Fine Linen heals and shields an ally; his new tomb lets Jesus (UR) rise a turn sooner. */
  linenHeal: 30,
  linenShield: 20,
  /** Ananias: Brother Saul heals an ally (double for Paul); the Scales Fell steadies and shields everyone (+1 Faith with Paul). */
  brotherHeal: 30,
  scalesShield: 10,
  /** Job: the LORD Gave shields him (+1 Faith when at half HP or less); Turned His Captivity restores him twice over, once. */
  jobShield: 30,
  captivityShieldMax: 60,
  /** Enoch: Walked with God gives Faith and shields him; when God takes him, every ally heals and the team gains Faith. */
  walkShield: 20,
  takenHeal: 30,
  takenFaith: 2,
  /** Melchizedek: Bread and Wine heals everyone (+1 Faith with Abraham); Tithes of All gives Faith (3 with Abraham). */
  breadHeal: 20,
  titheFaith: 2,
  /** Caleb: Go Up at Once gives Attack (2 with Joshua) and steadies everyone; Give Me This Mountain hits harder while he is at full HP. */
  goUpAttack: 1,
  stillStrong: 20,
  /** Jeremiah: the Almond Rod draws a card and gives Faith; Fire in My Bones burns hotter when he is at half HP or less. */
  bonesBonus: 20,
  /** Ezekiel: the Watchman shields everyone and gives Faith; the Dry Bones Live raises every fallen ally, once. */
  watchmanShield: 10,
  dryBonesHp: 30,
  /** Ezra: Prepared His Heart draws cards; Read in the Book gives Faith (3 with Nehemiah) and steadies everyone. */
  ezraDraw: 2,
  lawFaith: 2,
  /** Nathan: Thou Art the Man strikes the leader harder; Thy House Established shields everyone (David and Solomon most). */
  manBonus: 20,
  houseShield: 10,
  houseKingShield: 30,
  /** Hezekiah: Fifteen Years heals him (double with Isaiah); Spread the Letter strikes every enemy once. */
  fifteenHeal: 50,
  /** The Magi: His Star gives Faith (2 with Mary or Jesus); the Three Gifts give Attack, heal and shield everyone, once. */
  giftAttack: 2,
  giftHeal: 20,
  giftShield: 20,
  /** The shepherds: Good Tidings steadies everyone; Glory to God heals and shields everyone. */
  gloryHeal: 20,
  gloryShield: 10,
  /** Bartimaeus: Son of David gives Faith (2 with Jesus); Casting Away His Garment strikes (+20 with Jesus). */
  garmentWithJesus: 20,
  /** The centurion: Speak the Word heals another ally from afar (more with Jesus); Under Authority sends an ally to act again. */
  wordHeal: 40,
  wordHealJesus: 60,
  /** Jairus: Only Believe gives Faith (2 with Jesus); Talitha Cumi raises a fallen ally once (full HP with Jesus). */
  talithaHp: 50,
  /** Simon of Cyrene: Bear His Cross takes an ally's blows this turn and shields Simon; Out of the Country heals him. */
  crossShield: 20,
  countryHeal: 30,
  /** The penitent thief: Remember Me gives Faith (2 with Jesus); To Day in Paradise heals everyone and gives Faith, then he departs. */
  paradiseHeal: 40,
  paradiseFaith: 2,
  /** James the Lord's brother: Swift to Hear shields everyone (+1 Faith with Peter or Paul); Faith with Works grows with the Faith held. */
  hearShield: 10,
  worksPerFaith: 10,
  worksMax: 30,
  /** The criminal who mocked: Railed On hits hard, but the railing costs him HP. */
  railCost: 20,
  /** Jesus on the cross: Into Thy Hands strikes every enemy and heals every ally, then he gives up the ghost. */
  spiritHeal: 40,
  /** The four friends: Through the Roof heals another ally (double with Jesus); Their Faith gives Faith (3 with Jesus). */
  roofHeal: 30,
  theirFaith: 2,
  /** The good Samaritan: Oil and Wine heals another ally; Two Pence heals an ally at the start of each of the next 2 turns. */
  oilHeal: 40,
  innHeal: 20,
  innTurns: 2,
  /** Pharaoh: a Hardened Heart shields him; More Bricks gives Attack at the cost of every other ally's HP. */
  hardShield: 30,
  bricksAttack: 2,
  bricksCost: 10,
  /** The Egyptian charioteer: Pursued strikes (+20 with Pharaoh); Chosen Chariots give Attack and shield him. */
  chariotShield: 10,
  /** Jezebel: Royal Command gives Attack and shields her; Sealed Letters reach any enemy, even behind the shield bearer. */
  queenShield: 20,
  /** The prophet of Baal: Call on Baal grows louder each turn; Cut Themselves gives Attack at the cost of his HP. */
  baalPerTurn: 10,
  baalMax: 40,
  cutCost: 20,
  cutAttack: 2,
  /** Haman: the King's Ring gives Attack; the Decree strikes every enemy, but with Esther or Mordecai it comes back on him. */
  ringAttack: 2,
  gallowsCost: 30,
  /** Nebuchadnezzar: Seven Times Hotter strikes every enemy; Praise the King of Heaven heals everyone and gives Faith, once. */
  heavenHeal: 30,
  heavenFaith: 2,
  /** Ahab: Coveting the Vineyard gives Attack (3 with Jezebel); Humbled Himself heals him and steadies everyone, once. */
  vineyardAttack: 2,
  humbledHeal: 50,
  /** The widow of Zarephath: the Meal Not Spent heals everyone a little (double with Elijah); the Little Cake heals another ally. */
  mealHeal: 10,
  cakeHeal: 30,
  /** The Shunammite woman: a Little Chamber shields everyone (more with Elisha); It Is Well raises a fallen ally once. */
  chamberShield: 10,
  wellHp: 60,
  /** Naaman: Seven Times in Jordan restores him and steadies everyone, once (+2 Faith with Elisha); Captain of the Host strikes. */
  jordanFaith: 2,
  /** The little maid: Would God gives Faith (2 with Naaman or Elisha); her service heals another ally. */
  maidHeal: 20,
  /** Bathsheba: Remember the Oath gives Faith (2 with David or Nathan); the King's Mother heals and shields an ally (double for Solomon). */
  queenMotherHeal: 40,
  queenMotherShield: 20,
  /** Absalom: Stole the Hearts gives Faith (3) but shakes David; Fifty Men Before Him strikes (+20 against the leader). */
  heartsFaith: 3,
  /** Mephibosheth: the King's Table heals him (double with David or Jonathan) and gives Faith; a Dead Dog steadies everyone. */
  tableHeal: 30,
  /** The Queen of Sheba: Hard Questions draw cards (2 with Solomon) and give Faith; Spices and Gold give Attack and heal everyone. */
  goldAttack: 2,
  spiceHeal: 20,
  /** Leah: Looked Upon My Affliction heals her (+1 Faith when she is at half HP or less); Now Will I Praise gives Faith (3 with Jacob). */
  afflictionHeal: 30,
  praiseFaith: 2,
  /** Esau: the Cunning Hunter strikes (+20 with Isaac); Ran to Meet Him steadies and shields everyone (Jacob most). */
  hunterWithIsaac: 20,
  embraceShield: 10,
  embraceJacobShield: 30,
  /** Hagar and Ishmael: God Heard gives Faith (3 with Abraham) and heals them; the Well Opened heals everyone, once. */
  heardHeal: 20,
  wellHeal: 40,
  /** Lot and his wife: Escape for Thy Life shields everyone (+1 Faith with Abraham); Looking Back gives Attack but shakes them. */
  escapeShield: 15,
  lookBackAttack: 2,
  /** Jochebed: the Ark of Bulrushes shields another ally (Moses most); Nurse Him heals another ally and gives Faith (2 with Moses or Miriam). */
  bulrushShield: 30,
  bulrushMosesShield: 60,
  nurseHeal: 30,
  /** Pharaoh's daughter: Had Compassion heals another ally (double for Moses); Drew Him Out gives Faith (3 with Moses or Jochebed). */
  compassionHeal: 40,
  drewFaith: 2,
  /** Jethro: Share the Burden gives Attack and Guard (+1 Faith with Moses); Greater Than All Gods gives Faith (3 with Moses). */
  greaterFaith: 2,
  /** Zipporah: Watered the Flock heals everyone (and shields them with Moses); a Stranger in a Strange Land gives Faith (2 with Moses or Jethro). */
  flockHeal: 15,
  flockShield: 10,
  /** Lois and Eunice: Unfeigned Faith gives Faith (2 with Timothy); From a Child draws a card and shields everyone (Timothy most). */
  childShield: 10,
  childTimothyShield: 30,
  /** Ananias and Sapphira: Sold a Possession gives Attack; Kept Back Part gives Faith — but with Peter in the line-up the lie is found out. */
  soldAttack: 2,
  keptFaith: 3,
  keptCost: 30,
  /** Pilate: No Fault shields everyone; Washed His Hands guards himself and gives Attack, but strips every other ally's Shield. */
  noFaultShield: 15,
  washShield: 30,
  /** Caiaphas: One Man Should Die gives Faith at the cost of the sturdiest other ally's HP; Rent His Clothes strikes. */
  expedientFaith: 3,
  expedientCost: 20,
  /** Herod Antipas: Hoped to See a Miracle draws cards; the Gorgeous Robe shields him and gives Attack (+1 Faith with Pilate). */
  signDraw: 2,
  robeShield: 20,
  /** Barabbas: Insurrection strikes; Released unto Them restores him once (+2 Faith with Jesus — another took his place). */
  releasedFaith: 2,
  /** Herodias: a Convenient Day gives Attack (+1 Faith with Herod); the Grudge strikes hard, but shakes John the Baptist. */
  convenientAttack: 2,
  /** The Roman infantryman: Shield Wall shields him and the ally beside him; the Gladius strikes (+20 under a centurion). */
  scutumShield: 30,
  wallAllyShield: 10,
  underCenturion: 20,
  /** Sennacherib: On Whom Dost Thou Trust gives Attack; the Fenced Cities strike every enemy — but with Hezekiah, the angel of the LORD smites his camp. */
  campSmitten: 50,
  /** Belshazzar: the Golden Vessels give Attack but shake him; the Writing on the Wall gives Faith (3 with Daniel, who is clothed in scarlet). */
  vesselsAttack: 3,
  scarletShield: 20,
  /** Balaam and his donkey: the Donkey Saw the Angel shields and steadies everyone; Bless, Not Curse heals everyone and gives Faith. */
  donkeyShield: 15,
  blessHeal: 20,
  /** Korah: Ye Take Too Much gives Attack but shakes Moses and Aaron; the Censers strike every enemy, but with Moses or Aaron the earth opens. */
  censerCost: 40,
  /** Achan: the Hidden Spoil gives Faith, but with Joshua it is found out; the Trouble of Achor strikes every enemy at his own cost. */
  spoilFaith: 3,
  spoilCost: 30,
  achorCost: 20,
  /** Sisera: his chariots strike every enemy, but Deborah or Barak rout them; fleeing to the tent heals him, unless Jael is there. */
  siseraMilkHeal: 20,
  siseraMantleShield: 30,
  siseraPegCost: 40,
  /** Herod the Great: Privily Called draws cards, but the Magi or Joseph foil him; Exceeding Wroth strikes hard at his own cost. */
  privilyDraw: 2,
  wrothCost: 15,
  /** The man freed from Legion: In His Right Mind steadies everyone (Faith with Jesus); Tell How Great draws and heals everyone. */
  legionShield: 30,
  legionFaith: 2,
  tellDraw: 2,
  tellHeal: 15,
  /** The prodigal son: Came to Himself gives more Faith the lower he has sunk; the Best Robe heals and covers him. */
  prodigalFaith: 1,
  prodigalLowFaith: 3,
  prodigalRobeHeal: 40,
  prodigalRobeShield: 20,
  /** The Ethiopian: reading Isaiah gives Faith (more with Philip to guide him); he went on his way rejoicing. */
  eunuchFaith: 1,
  eunuchPhilipFaith: 3,
  rejoicingHeal: 20,
  /** John on Patmos: In the Spirit gives Faith and a card; a New Heaven heals and steadies every ally. */
  patmosFaith: 2,
  /** The Father, the Holy Spirit, Gabriel, Michael and Satan's disguise. */
  lightHeal: 40,
  lightAttack: 2,
  fatherShield: 40,
  doveFaith: 3,
  comforterHeal: 50,
  heraldFaith: 2,
  fearNotShield: 30,
  hostShield: 20,
  lightFaith: 3,
  lightCost: 30,
  newHeavenHeal: 30,
  /** Ehud: the left-handed dagger strikes harder at an enemy still unhurt; his trumpet gives Attack and covers him. */
  ehudSurprise: 20,
  trumpetAttack: 2,
  trumpetShield: 20,
  /** Jephthah: The LORD Be Judge gives Faith and Shield; his rash vow strikes hard but costs him dearly. */
  judgeFaith: 2,
  judgeShield: 15,
  vowCost: 30,
  /** Joab: Play the Men shields every ally and gives Attack; his three darts strike hard, and with Absalom on the team they find him too. */
  joabShield: 15,
  dartsCost: 40,
  /** Uriah: Would Not Go Home shields him and gives Faith; set in the hottest battle he strikes hard at his own cost, more with David there. */
  uriahShield: 30,
  uriahFaith: 1,
  hottestCost: 20,
  hottestBetrayed: 40,
  /** Simon the sorcerer: his sorceries give Attack (Faith instead with Philip); offering money turns Attack into Faith, unless Peter is there. */
  sorceryAttack: 2,
  sorceryFaith: 2,
  /** Herod Agrippa I: pleasing the crowd gives Attack, unless Peter is there to be set free; the voice of a god strikes every enemy, then the angel smites him. */
  agrippaAttack: 2,
  voiceCost: 40,
  /** Cyrus: his decree gives Faith (and Attack with Ezra, Nehemiah or Daniel to go up); returning the temple vessels shields every ally. */
  cyrusFaith: 2,
  cyrusShield: 25,
  /** Zerubbabel: laying the foundation shields him and gives Faith; Not by Might strikes every enemy with Faith alone. */
  foundationShield: 30,
  foundationFaith: 1,
  /** Vashti: refusing to come shields her; her feast heals every ally (Faith too with Esther there). */
  vashtiShield: 40,
  vashtiFeastHeal: 20,
  /** Michal: Let Down Through a Window shields another ally (more for David) and steadies them; the image in the bed draws a card and shields her. */
  michalShield: 30,
  michalDavidShield: 50,
  michalDecoyShield: 20,
  /** Gehazi: running after Naaman gives Attack, unless Elisha is there to see it; two talents give Faith and a card. */
  gehaziAttack: 2,
  gehaziCost: 30,
  /** Jehu: his zeal gives Attack and shakes any of Ahab's house on the team. */
  jehuAttack: 2,
  /** The Canaanite woman: Lord, Help Me gives Faith (more with Jesus); the crumbs heal another ally (double with Jesus). */
  helpMeFaith: 1,
  helpMeJesusFaith: 3,
  crumbsHeal: 40,
  /** The rich young ruler: All These Have I Kept shields him and gives Faith; his great possessions give Attack, but he goes away sorrowful. */
  rulerShield: 30,
  possessionsAttack: 3,
  /** Cleopas: his heart burns (Faith, and Attack with Jesus); at the breaking of bread everyone heals and is steadied. */
  burnFaith: 2,
  emmausHeal: 20,
  /** Malchus: lanterns and torches give Attack and a card; his ear healed restores him (fully, and shielded, with Jesus). */
  earHeal: 40,
  earJesusShield: 20,
  /** The Philippian jailer: What Must I Do gives Faith (and a card with Paul or Silas); washing their stripes heals every ally. */
  jailerFaith: 2,
  stripesHeal: 25,
  /** Rhoda: for gladness she gives Faith (and Attack with Peter at the gate); running in to tell steadies everyone and draws a card. */
  gladFaith: 2,
  /** Noah's family: Went into the Ark shields everyone; Be Fruitful heals everyone (both more with Noah). */
  familyShield: 10,
  familyShieldNoah: 20,
  fruitfulHeal: 20,
  fruitfulHealNoah: 30,
  /** Terah: Out of Ur gives Faith (Abraham's too); Dwelt in Haran shields himself. */
  haranShield: 40,
  /** Hiram, king of Tyre: cedar timber shields another ally (more with David or Solomon); floats by sea draw cards (more with Solomon). */
  cedarShield: 30,
  cedarShieldKing: 40,
  floatsDraw: 2,
  /** Hiram the bronzeworker: Jachin and Boaz shield everyone (more with Solomon); the molten sea heals everyone and steadies them. */
  pillarShield: 15,
  pillarShieldSolomon: 25,
  moltenSeaHeal: 15,
  /** Artaxerxes: the king's letters give Faith (more with Nehemiah or Ezra) and a card; his captains and horsemen strike. */
  lettersFaith: 1,
  /** Sanballat: he mocks with a strike; his conspiracy gives Attack, but with Nehemiah in the line-up God brings it to nought and he is Shaken. */
  conspireAttack: 2,
  /** Jeroboam: the ten pieces draw cards; the calves of gold give Attack, but he is Shaken. */
  tenPiecesDraw: 2,
  calvesAttack: 2,
  /** Rehoboam: scorpions hit harder with Solomon in the line-up; his cities shield himself. */
  scorpionsWithSolomon: 15,
  citiesShield: 30,
  /** Zedekiah: asking Jeremiah secretly gives Faith (more with Jeremiah, and Shaken without him); fleeing by night shields himself. */
  secretFaith: 1,
  fledShield: 40,
  /** Darius: labouring to deliver heals an ally (more for Daniel); his decree shields everyone (more with Daniel). */
  deliverHeal: 40,
  deliverHealDaniel: 60,
  fearShield: 10,
  fearShieldDaniel: 20,
  /** Ahasuerus: the golden sceptre shields an ally (more for Esther); the ring's seal hits harder with Mordecai. */
  sceptreShield: 30,
  sceptreShieldEsther: 40,
  sealWithMordecai: 15,
  /** The king of Nineveh: sackcloth steadies everyone and shields himself; "who can tell" heals everyone (more with Jonah). */
  sackclothShield: 20,
  relentHeal: 25,
  relentHealJonah: 35,
  /** The shipmaster: waking an ally steadies them and gives Faith (more for Jonah); casting out the wares shields everyone (more with Jonah). */
  wakeFaith: 1,
  lightenShield: 15,
  lightenShieldJonah: 20,
  /** The infant Jesus: lying in a manger steadies everyone and gives Faith; Immanuel heals everyone (and shields them with Mary or Joseph). */
  immanuelHeal: 30,
  immanuelShield: 10,
  /** The child Jesus: filled with wisdom gives Faith and a card; growing in wisdom and stature shields everyone (more with Mary or Joseph). */
  growShield: 20,
  growShieldFamily: 30,
  /** The teachers in the temple: hearing and asking draws cards (more with Jesus); astonished at his understanding gives Faith (more with the child Jesus) and steadies everyone. */
  astonishedFaith: 2,
  /** The chief priests and scribes: What Need We Any Further Witness strikes; leading him to Pilate gives Attack (more with Pilate or Caiaphas). */
  ledAttack: 1,
  /** Caesar Augustus: the census draws a card (and gives Faith with Mary or Joseph); his decree gives Attack and shields everyone. */
  decreeAttack: 2,
  decreeShield: 10,
  /** The women from Galilee: standing afar off gives Faith (more with Jesus on the cross); preparing spices heals everyone (more with Mary Magdalene). */
  womenHeal: 20,
  womenHealMary: 30,
  /** The Roman spearman: Brace Spears takes an ally's blows this turn and shields him; the Pilum reaches any enemy. */
  braceShield: 20,
  basketHeal: 30,
  /** Judas: Thirty Pieces of Silver give Faith at an ally's cost; the Money Bag strikes and gives Faith. */
  silverFaith: 3,
  silverCost: 20,

  /** Eve's Mother of All Living: heals every ally. */
  motherHeal: 40,

  /** Elements are reserved for multi-stage play: switched off, so damage is unaffected for now. */
  elements: {
    enabled: true,
    /** Attacker's element beats the defender's. */
    strong: 1.5,
    /** Defender's element beats the attacker's (water/fire/wood cycle). */
    weak: 0.75,
  },

  /** Delay between Goliath's action and the next turn in the UI (ms). */
  stepDelay: 800,
} as const;

/**
 * Which elements each element beats: the five phases' overcoming cycle (wood → earth → water → fire → metal → wood),
 * plus light and dark countering each other. Every element beats one and is beaten by one; light and dark are
 * neutral to the five phases.
 */
export const ELEMENT_BEATS: Record<Element, Element[]> = {
  wood: ["earth"],
  earth: ["water"],
  water: ["fire"],
  fire: ["metal"],
  metal: ["wood"],
  light: ["dark"],
  dark: ["light"],
};

/** Adam is earth (formed from the dust, Genesis 2:7); Goliath is metal (bronze armour, 1 Samuel 17:5-7). */
const BASE_CHARACTER_ELEMENT: Record<BaseCharacterId, Element> = {
  israelShepherd: "wood",
  israelCraftsman: "metal",
  israelWarrior: "fire",
  mannaGatherer: "light",
  levite: "light",
  hornPriest: "metal",
  gideonWarrior: "fire",
  hebrewMidwife: "water",
  jerichoSpy: "wood",
  jabal: "wood",
  jubal: "light",
  abrahamServant: "wood",
  cupbearer: "water",
  shamgar: "wood",
  purah: "fire",
  reaper: "earth",
  armourBearer: "fire",
  fourLepers: "water",
  baruch: "metal",
  ebedMelech: "water",
  danielSteward: "wood",
  wallBuilder: "metal",
  canaServant: "water",
  hemWoman: "light",
  pilateWife: "light",
  tombGuard: "metal",
  eutychus: "light",
  paulNephew: "wood",
  hosea: "wood",
  joel: "water",
  amos: "earth",
  obadiah: "earth",
  micah: "wood",
  nahum: "water",
  habakkuk: "earth",
  zephaniah: "light",
  haggai: "earth",
  zechariahProphet: "light",
  malachi: "fire",

  david: "light",
  samuel: "water",
  jonathan: "fire",
  adam: "earth",
  cain: "earth",
  abel: "light",
  seth: "light",
  noah: "water",
  abraham: "metal",
  isaac: "wood",
  jacob: "earth",
  joseph: "metal",
  moses: "fire",
  aaron: "light",
  miriam: "water",
  mosesSinai: "light",
  joshua: "metal",
  rahab: "fire",
  deborah: "wood",
  gideon: "fire",
  samson: "earth",
  ruth: "wood",
  naomi: "water",
  boaz: "metal",
  hannah: "water",
  saul: "metal",
  abigail: "light",
  solomon: "fire",
  elijah: "fire",
  elisha: "water",
  jonah: "water",
  isaiah: "light",
  esther: "metal",
  daniel: "earth",
  nehemiah: "earth",
  zechariah: "light",
  mary: "wood",
  josephNaz: "wood",
  johnBaptist: "water",
  jesus: "light",
  jesusUR: "light",
  peter: "earth",
  andrew: "water",
  johnApostle: "fire",
  matthew: "metal",
  jamesZeb: "fire",
  thomas: "wood",
  maryMagdalene: "wood",
  martha: "earth",
  zacchaeus: "metal",
  maryBethany: "wood",
  lazarus: "earth",
  stephen: "light",
  philip: "water",
  paul: "metal",
  barnabas: "earth",
  silas: "metal",
  timothy: "fire",
  lydia: "water",
  priscilla: "wood",
  eli: "fire",
  aquila: "earth",
  dorcas: "wood",
  cornelius: "metal",
  apollos: "water",
  phoebe: "water",
  luke: "water",
  johnMark: "wood",
  titus: "earth",
  philemon: "wood",
  onesimus: "wood",
  nicodemus: "water",
  samaritan: "water",
  simeon: "light",
  anna: "light",
  elizabeth: "wood",
  mordecai: "metal",
  sarah: "earth",
  rebekah: "water",
  rachel: "wood",
  barak: "earth",
  jael: "metal",
  josephArimathea: "light",
  ananias: "water",
  threeFriends: "fire",
  job: "earth",
  enoch: "light",
  melchizedek: "light",
  caleb: "earth",
  jeremiah: "fire",
  ezekiel: "wood",
  ezra: "water",
  nathan: "metal",
  hezekiah: "water",
  josiah: "fire",
  magi: "light",
  shepherds: "wood",
  bartimaeus: "light",
  centurion: "metal",
  jairus: "earth",
  simonCyrene: "earth",
  thief: "light",
  jamesJust: "earth",
  mockingThief: "dark",
  jesusCross: "light",
  widow: "earth",
  fisherman: "water",
  fourFriends: "earth",
  goodSamaritan: "wood",
  legionFreed: "water",
  prodigal: "earth",
  ethiopian: "light",
  johnPatmos: "light",
  ehud: "metal",
  jephthah: "earth",
  joab: "metal",
  uriah: "earth",
  cyrus: "light",
  zerubbabel: "earth",
  vashti: "water",
  michal: "wood",
  gehazi: "dark",
  jehu: "fire",
  canaanite: "wood",
  richRuler: "metal",
  cleopas: "fire",
  malchus: "water",
  jailer: "fire",
  rhoda: "wood",
  noahFamily: "water",
  terah: "earth",
  hiramKing: "wood",
  hiramSmith: "metal",
  artaxerxes: "metal",
  sanballat: "dark",
  jeroboam: "metal",
  rehoboam: "wood",
  zedekiah: "dark",
  darius: "earth",
  ahasuerus: "metal",
  ninevehKing: "earth",
  shipmaster: "water",
  jesusInfant: "light",
  jesusChild: "light",
  templeTeachers: "water",
  chiefPriests: "dark",
  augustus: "metal",
  galileeWomen: "wood",
  simonMagus: "dark",
  herodAgrippa: "metal",
  zarephath: "earth",
  shunammite: "wood",
  naaman: "water",
  maid: "light",
  bathsheba: "metal",
  mephibosheth: "earth",
  sheba: "metal",
  leah: "earth",
  esau: "fire",
  hagar: "water",
  lot: "earth",
  jochebed: "water",
  pharaohDaughter: "water",
  jethro: "earth",
  zipporah: "water",
  loisEunice: "wood",
  balaam: "earth",
  pharaoh: "metal",
  charioteer: "metal",
  jezebel: "dark",
  baalProphet: "dark",
  haman: "dark",
  delilah: "dark",
  nebuchadnezzar: "fire",
  ahab: "dark",
  absalom: "fire",
  sapphira: "dark",
  pilate: "metal",
  caiaphas: "dark",
  herod: "fire",
  barabbas: "dark",
  herodias: "dark",
  romanSoldier: "metal",
  romanSpearman: "metal",
  romanArcher: "metal",
  romanCavalry: "metal",
  romanCenturion: "metal",
  sennacherib: "dark",
  belshazzar: "metal",
  korah: "fire",
  achan: "earth",
  sisera: "metal",
  herodGreat: "dark",
  loavesBoy: "earth",
  judas: "dark",
  philipApostle: "earth",
  nathanael: "wood",
  jamesAlph: "earth",
  thaddaeus: "water",
  simonZealot: "fire",
  matthias: "light",
  eve: "wood",
  archerP: "fire",
  bearerP: "wood",
  goliathP: "metal",
  serpentP: "dark",
  father: "light", holySpirit: "light", gabriel: "light", michael: "light", satanDisguised: "dark", satan: "dark",
};
export const CHARACTER_ELEMENT: Record<CharacterId, Element> = withCopies(BASE_CHARACTER_ELEMENT);
const BASE_ELEMENT: Record<BaseEnemyId, Element> = {
  bearer: "wood", goliath: "metal", archer: "fire", serpent: "dark",
  flood: "water", fountains: "water", windows: "water",
  chariots: "metal", pharaohHost: "metal", chariotCaptain: "metal",
  walls: "earth", jerichoKing: "earth", wallGuard: "earth",
  baalProphets: "fire", ahabKing: "fire", jezebelQueen: "fire",
  lionRest: "wood", lion: "wood", lioness: "wood", presidents: "earth", princes: "earth", serpentTempter: "dark", satanMan: "dark", satanVeiled: "dark", satanFoe: "dark", roaringLion: "dark", fieryDarts: "dark",
  legion: "dark", uncleanSpirits: "dark", swine: "earth",
};

/**
 * Reinforcements: when more than three allies come, the stage sends more of its front-row enemies (more of Goliath's
 * shield bearers, of Pharaoh's host, ...), one for each ally past three, up to two. Each is a copy of its base card.
 */
export const AIDE_BASE: Partial<Record<StageId, AideBase>> = { goliath: "bearer", ark: "fountains", redSea: "pharaohHost", jericho: "wallGuard", carmel: "ahabKing", lions: "lionRest", gerasa: "uncleanSpirits" };
export const aidesOf = (stage: StageId): AideId[] => {
  const base = AIDE_BASE[stage];
  return base ? [`${base}#1`, `${base}#2`] : [];
};
const ALL_AIDES: AideId[] = [...new Set(Object.values(AIDE_BASE))].flatMap((b) => [`${b}#1`, `${b}#2`] as AideId[]);
/** The reinforcement copies of an enemy, if it has any (free mode's chosen guard). */
export const aideCopies = (enemy: EnemyId): AideId[] => ALL_AIDES.filter((a) => a.split("#")[0] === enemy);
/** The card an enemy is (a reinforcement is a copy of its base). */
export const baseEnemy = (id: EnemyId): BaseEnemyId => id.split("#")[0] as BaseEnemyId;
export const ENEMY_ELEMENT: Record<EnemyId, Element> = { ...BASE_ELEMENT, ...Object.fromEntries(ALL_AIDES.map((a) => [a, BASE_ELEMENT[baseEnemy(a)]])) } as Record<EnemyId, Element>;

/** Cards that show the same person: a line-up holds only one of them. */
export const PERSON: Partial<Record<CharacterId, CharacterId>> = { mosesSinai: "moses", jesusUR: "jesus", jesusCross: "jesus", jesusInfant: "jesus", jesusChild: "jesus", johnPatmos: "johnApostle" };

/** The twelve apostles (Matthew 10:2-4), for One of the Twelve. */
export const APOSTLES: ReadonlySet<CharacterId> = new Set(["peter", "andrew", "jamesZeb", "johnApostle", "johnPatmos", "philipApostle", "nathanael", "thomas", "matthew", "jamesAlph", "thaddaeus", "simonZealot", "judas", "matthias"]);

/** Cards that never fall: never targeted, never hurt, and not counted when deciding defeat. */
export const NEVER_FALLS: ReadonlySet<CharacterId> = new Set(["father"]);
export const personOf = (id: CharacterId): CharacterId => PERSON[id] ?? id;

/** Stages played with each character's own MP and SP (every campaign stage); a battle created without a stage mode still uses the shared team energy. */
/**
 * The magic version (personal MP and SP) is parked on the `feat/magic-version` branch: the main line is built on the
 * tabletop rules. The engine still supports it; this keeps it out of the screens until it is picked up again.
 */
export const MAGIC_VERSION_ENABLED = false;

export const PERSONAL_POOL_STAGES: StageId[] = ["eden", "ark", "redSea", "jericho", "goliath", "carmel", "lions", "gerasa"];

/** The most MP a character can hold: on the same scale as their HP (in steps of 10), so sturdier characters carry more. */
export const mpCap = (id: CharacterId): number => Math.round((MAX_HP[id] * RULES_V2.pools.mpHpRatio) / 10) * 10;

/** Damage of a character's free basic attack in the tabletop rules, printed on their card. */
export const basicDamage = (id: CharacterId): number => RULES_V2.table.basicDamage[CARD_RARITY[id]];

/** The tabletop rules' energy limit: the total value of the cards that can be stuck under a character, by rarity. */
export const energyCap = (id: CharacterId): number => RULES_V2.table.cap[CARD_RARITY[id]];

/** Every playable character, in display order. */
export const PARTY_ORDER: CharacterId[] = ["david", "samuel", "jonathan", "adam", "eve", "cain", "abel", "seth", "noah", "abraham", "isaac", "jacob", "joseph", "moses", "aaron", "miriam", "mosesSinai", "joshua", "rahab", "deborah", "gideon", "samson", "ruth", "naomi", "boaz", "hannah", "saul", "abigail", "solomon", "elijah", "elisha", "jonah", "hosea", "joel", "amos", "obadiah", "micah", "nahum", "habakkuk", "zephaniah", "haggai", "zechariahProphet", "malachi", "isaiah", "esther", "daniel", "nehemiah", "zechariah", "mary", "josephNaz", "johnBaptist", "jesus", "jesusUR", "peter", "andrew", "johnApostle", "matthew", "jamesZeb", "thomas", "maryMagdalene", "martha", "zacchaeus", "maryBethany", "lazarus", "stephen", "philip", "paul", "barnabas", "silas", "timothy", "lydia", "priscilla", "eli", "aquila", "dorcas", "cornelius", "apollos", "phoebe", "luke", "johnMark", "titus", "philemon", "onesimus", "nicodemus", "samaritan", "simeon", "anna", "loavesBoy", "judas", "philipApostle", "nathanael", "jamesAlph", "thaddaeus", "simonZealot", "matthias", "elizabeth", "mordecai", "sarah", "rebekah", "rachel", "barak", "jael", "josephArimathea", "ananias", "threeFriends", "job", "enoch", "melchizedek", "caleb", "jeremiah", "ezekiel", "ezra", "nathan", "hezekiah", "josiah", "magi", "shepherds", "bartimaeus", "centurion", "jairus", "simonCyrene", "thief", "jamesJust", "jesusCross", "widow", "fisherman", "fourFriends", "goodSamaritan", "zarephath", "shunammite", "naaman", "maid", "bathsheba", "mephibosheth", "sheba", "leah", "esau", "hagar", "lot", "jochebed", "pharaohDaughter", "jethro", "zipporah", "loisEunice", "balaam", "mockingThief", "pharaoh", "charioteer", "jezebel", "baalProphet", "haman", "delilah", "nebuchadnezzar", "ahab", "absalom", "sapphira", "pilate", "caiaphas", "herod", "barabbas", "herodias", "romanSoldier", "romanSpearman", "romanArcher", "romanCavalry", "romanCenturion", "sennacherib", "belshazzar", "korah", "achan", "sisera", "herodGreat", "legionFreed", "prodigal", "ethiopian", "johnPatmos", "ehud", "jephthah", "joab", "uriah", "cyrus", "zerubbabel", "vashti", "michal", "gehazi", "jehu", "canaanite", "richRuler", "cleopas", "malchus", "jailer", "rhoda", "noahFamily", "terah", "hiramKing", "hiramSmith", "artaxerxes", "sanballat", "jesusInfant", "jesusChild", "templeTeachers", "chiefPriests", "augustus", "galileeWomen", "simonMagus", "herodAgrippa", "jeroboam", "rehoboam", "zedekiah", "darius", "ahasuerus", "ninevehKing", "shipmaster", "goliathP", "serpentP", "bearerP", "archerP", "father", "holySpirit", "gabriel", "michael", "satanDisguised", "satan", "israelShepherd", "israelCraftsman", "israelWarrior", "mannaGatherer", "levite", "hornPriest", "gideonWarrior", "hebrewMidwife", "jerichoSpy", "jabal", "jubal", "abrahamServant", "cupbearer", "shamgar", "purah", "reaper", "armourBearer", "fourLepers", "baruch", "ebedMelech", "danielSteward", "wallBuilder", "canaServant", "hemWoman", "pilateWife", "tombGuard", "eutychus", "paulNephew"];
/** Who fights when no line-up is chosen (the v2 battle). */
export const DEFAULT_LINEUP: CharacterId[] = ["david", "samuel", "jonathan"];

export const ENEMY_ORDER: EnemyId[] = [
  "bearer", "goliath", "archer", "serpent",
  "fountains", "flood", "windows",
  "pharaohHost", "chariots", "chariotCaptain",
  "jerichoKing", "walls", "wallGuard",
  "ahabKing", "baalProphets", "jezebelQueen",
  "lionRest", "lion", "lioness", "presidents", "princes",
  "serpentTempter", "satanMan", "satanVeiled", "satanFoe", "roaringLion", "fieryDarts",
  "uncleanSpirits", "legion", "swine",
  ...ALL_AIDES,
];

/** Each character's own Bible story: fighting in that stage turns on their story bonus. */
export const STORY: Partial<Record<CharacterId, StageId>> = { david: "goliath", adam: "eden", eve: "eden", noah: "ark", moses: "redSea", joshua: "jericho", elijah: "carmel", daniel: "lions", jesusUR: "gerasa" };

/** Who fights in each stage, and the boss. */
/**
 * Who fights in each stage: the boss, and (except in Eden) a guard who protects the boss while standing and a shooter
 * who hits the front line every turn, like Goliath's shield bearer and archer.
 */
export const STAGE_BOSS: Record<StageId, EnemyId> = { goliath: "goliath", eden: "serpent", ark: "flood", redSea: "chariots", jericho: "walls", carmel: "baalProphets", lions: "lion", gerasa: "legion", plot: "presidents", tempter: "serpentTempter", disguise: "satanMan", temptation: "satanVeiled", revealed: "satanFoe" };
export const STAGE_GUARD: Partial<Record<StageId, EnemyId>> = { goliath: "bearer", ark: "fountains", redSea: "pharaohHost", jericho: "jerichoKing", carmel: "ahabKing", lions: "lionRest", gerasa: "uncleanSpirits", temptation: "roaringLion", revealed: "roaringLion" };
export const STAGE_SHOOTER: Partial<Record<StageId, EnemyId>> = { goliath: "archer", ark: "windows", redSea: "chariotCaptain", jericho: "wallGuard", carmel: "jezebelQueen", lions: "lioness", gerasa: "swine", plot: "princes" , temptation: "fieryDarts", revealed: "fieryDarts" };
/** Stages whose guard and shooter are not there at the start: the boss summons them (the Summon action). */
export const SUMMONED: ReadonlySet<StageId> = new Set<StageId>(["temptation", "revealed"]);
export const STAGE_ENEMIES: Record<StageId, EnemyId[]> = Object.fromEntries(
  (Object.keys(STAGE_BOSS) as StageId[]).map((st) => [st, [SUMMONED.has(st) ? undefined : STAGE_GUARD[st], STAGE_BOSS[st], SUMMONED.has(st) ? undefined : STAGE_SHOOTER[st]].filter((e): e is EnemyId => !!e)]),
) as Record<StageId, EnemyId[]>;
/** What each shooter's hit on the front line does. */
export const SHOOTER_DAMAGE: Partial<Record<EnemyId, number>> = { archer: RULES_V2.archerDamage, windows: 20, chariotCaptain: 30, wallGuard: 30, jezebelQueen: 30, lioness: 30, fieryDarts: 80, princes: 20, swine: 20 };
/** The stages in the campaign's (Bible) order. */
export const STAGE_ORDER: StageId[] = ["eden", "ark", "redSea", "jericho", "goliath", "carmel", "lions", "temptation", "gerasa"];

/** HP and damage use Pokémon-TCG-style numbers (steps of 10). */
const BASE_HP: Record<BaseEnemyId, number> = {
  bearer: 60, goliath: 280, archer: 40, serpent: 320,
  flood: 80, fountains: 50, windows: 40,
  chariots: 150, pharaohHost: 50, chariotCaptain: 40,
  walls: 200, jerichoKing: 50, wallGuard: 40,
  baalProphets: 180, ahabKing: 50, jezebelQueen: 40,
  lionRest: 110, lion: 160, lioness: 120, presidents: 100, princes: 40, serpentTempter: 160, satanMan: 200, satanVeiled: 260, satanFoe: 320, roaringLion: 60, fieryDarts: 40,
  legion: 200, uncleanSpirits: 50, swine: 40,
};
export const ENEMY_HP: Record<EnemyId, number> = { ...BASE_HP, ...Object.fromEntries(ALL_AIDES.map((a) => [a, BASE_HP[baseEnemy(a)] * RULES_V2.aideHpMult])) } as Record<EnemyId, number>;

const BASE_MAX_HP: Record<BaseCharacterId, number> = {
  israelShepherd: 80,
  israelCraftsman: 90,
  israelWarrior: 110,
  mannaGatherer: 70,
  levite: 110,
  hornPriest: 120,
  gideonWarrior: 130,
  hebrewMidwife: 100,
  jerichoSpy: 100,
  jabal: 80,
  jubal: 70,
  abrahamServant: 110,
  cupbearer: 80,
  shamgar: 130,
  purah: 80,
  reaper: 80,
  armourBearer: 90,
  fourLepers: 70,
  baruch: 100,
  ebedMelech: 110,
  danielSteward: 80,
  wallBuilder: 100,
  canaServant: 80,
  hemWoman: 100,
  pilateWife: 100,
  tombGuard: 100,
  eutychus: 70,
  paulNephew: 70,
  hosea: 150,
  joel: 140,
  amos: 160,
  obadiah: 140,
  micah: 150,
  nahum: 160,
  habakkuk: 150,
  zephaniah: 150,
  haggai: 150,
  zechariahProphet: 160,
  malachi: 150,
 david: 190, samuel: 120, jonathan: 180, adam: 220, eve: 190, cain: 140, abel: 140, seth: 120, noah: 230, abraham: 220, isaac: 120, jacob: 220, joseph: 270, moses: 280, aaron: 220, miriam: 120, mosesSinai: 220, joshua: 230, rahab: 120, deborah: 180, gideon: 190, samson: 250, ruth: 140, naomi: 100, boaz: 170, hannah: 120, saul: 250, abigail: 120, solomon: 280, elijah: 190, elisha: 190, jonah: 130, isaiah: 180, esther: 240, daniel: 220, nehemiah: 170, zechariah: 120, mary: 240, josephNaz: 170, johnBaptist: 190, jesus: 360, jesusUR: 330, peter: 230, andrew: 130, johnApostle: 180, matthew: 130, jamesZeb: 140, thomas: 130, maryMagdalene: 180, martha: 140, zacchaeus: 100, maryBethany: 120, lazarus: 140, stephen: 130, philip: 130, paul: 280, barnabas: 140, silas: 130, timothy: 120, lydia: 130, priscilla: 130, eli: 100, aquila: 120, dorcas: 100, cornelius: 180, apollos: 130, phoebe: 100, luke: 130, johnMark: 100, titus: 120, philemon: 120, onesimus: 80, nicodemus: 130, samaritan: 100, simeon: 120, anna: 100, loavesBoy: 70, judas: 120, philipApostle: 130, nathanael: 130, jamesAlph: 120, thaddaeus: 120, simonZealot: 120, matthias: 120, elizabeth: 100, mordecai: 170, sarah: 130, rebekah: 130, rachel: 120, barak: 170, jael: 120, josephArimathea: 130, ananias: 100, threeFriends: 190, job: 250, enoch: 130, melchizedek: 190, caleb: 180, jeremiah: 180, ezekiel: 190, ezra: 130, nathan: 130, hezekiah: 140, josiah: 140, magi: 190, shepherds: 140, bartimaeus: 100, centurion: 170, jairus: 120, simonCyrene: 140, thief: 100, jamesJust: 140, mockingThief: 80, jesusCross: 270, widow: 70, fisherman: 80, fourFriends: 140, goodSamaritan: 140, zarephath: 100, shunammite: 100, naaman: 180, maid: 60, bathsheba: 130, mephibosheth: 100, sheba: 130, leah: 120, esau: 180, hagar: 140, lot: 120, jochebed: 100, pharaohDaughter: 100, jethro: 140, zipporah: 100, loisEunice: 120, balaam: 120, pharaoh: 180, charioteer: 100, jezebel: 130, baalProphet: 80, haman: 140, delilah: 120, nebuchadnezzar: 180, ahab: 170, absalom: 140, sapphira: 100, pilate: 170, caiaphas: 140, herod: 140, barabbas: 100, herodias: 130, romanSoldier: 110, romanSpearman: 100, romanArcher: 80, romanCavalry: 120, romanCenturion: 180, sennacherib: 190, belshazzar: 140, korah: 170, achan: 100, sisera: 180, herodGreat: 170, legionFreed: 140, prodigal: 100, ethiopian: 120, johnPatmos: 190, ehud: 140, jephthah: 170, joab: 180, uriah: 140, cyrus: 170, zerubbabel: 170, vashti: 120, michal: 100, gehazi: 80, jehu: 180, canaanite: 100, richRuler: 120, cleopas: 120, malchus: 100, jailer: 120, rhoda: 100, noahFamily: 180, terah: 110, hiramKing: 170, hiramSmith: 130, artaxerxes: 170, sanballat: 140, jesusInfant: 200, jesusChild: 230, templeTeachers: 140, chiefPriests: 160, augustus: 170, galileeWomen: 150, simonMagus: 120, herodAgrippa: 170, jeroboam: 170, rehoboam: 130, zedekiah: 120, darius: 150, ahasuerus: 170, ninevehKing: 140, shipmaster: 110, archerP: 60, bearerP: 100, goliathP: 250, serpentP: 160, father: 330, holySpirit: 300, gabriel: 180, michael: 240, satanDisguised: 260, satan: 300 };
export const MAX_HP: Record<CharacterId, number> = withCopies(BASE_MAX_HP);

/**
 * What the starter cards' support skills do (their conditional extras are in the engine). to: who receives the heal,
 * Shield or energy; cleanseAll steadies the whole team; draw is for the player's hand.
 */
export const STARTER_EFFECTS: Partial<Record<SkillId, {
  to: "ally" | "otherAlly" | "all" | "self";
  heal?: number;
  shield?: number;
  faith?: number;
  attack?: number;
  cleanse?: boolean;
  cleanseAll?: boolean;
  draw?: number;
  /** What the caster gets, or pays, besides. */
  selfHeal?: number;
  selfShield?: number;
  selfLoss?: number;
  /** More with one of these standing in the line-up. */
  with?: { who: BaseCharacterId[]; heal?: number; shield?: number; faith?: number; attack?: number; draw?: number };
  /** More for an ally at half HP or less. */
  weak?: { heal?: number; shield?: number };
  /** More Shield for an ally who has none. */
  bare?: number;
}>> = {
  rodAndStaff: { to: "ally", heal: 20, shield: 10 },
  seekLostSheep: { to: "ally", cleanse: true, draw: 1 },
  repairBreaches: { to: "ally", shield: 20 },
  setInArray: { to: "self", shield: 30 },
  dailyBread: { to: "all", heal: 10 },
  gatherByEating: { to: "self", draw: 1 },
  keepTabernacle: { to: "ally", shield: 30 },
  tabernacleService: { to: "otherAlly", faith: 1, draw: 1 },
  compassCity: { to: "all", shield: 10 },
  ramsHorns: { to: "otherAlly", attack: 1, cleanseAll: true },
  savedAlive: { to: "ally", heal: 30 },
  dealtWell: { to: "otherAlly", heal: 10, faith: 1 },
  hideInMountain: { to: "self", draw: 1 },
  pitchTents: { to: "otherAlly", shield: 20, selfShield: 10 },
  keepCattle: { to: "ally", heal: 10, draw: 1 },
  playHarp: { to: "ally", heal: 20, cleanse: true },
  playPipe: { to: "self", cleanseAll: true, draw: 1 },
  mastersGoods: { to: "otherAlly", heal: 10, shield: 20 },
  prayAtWell: { to: "self", shield: 10, draw: 1, with: { who: ["abraham", "isaac", "rebekah"], draw: 1 } },
  giveCup: { to: "otherAlly", heal: 30 },
  rememberJoseph: { to: "self", draw: 1, with: { who: ["joseph"], draw: 1 } },
  savedIsrael: { to: "self", shield: 20, cleanseAll: true },
  strengthenHands: { to: "otherAlly", attack: 1, cleanse: true, with: { who: ["gideon"], attack: 1 } },
  hearDream: { to: "self", shield: 10, draw: 1 },
  leaveHandfuls: { to: "ally", heal: 20, with: { who: ["ruth", "naomi", "boaz"], heal: 20 } },
  blessThee: { to: "otherAlly", shield: 10, faith: 1 },
  oneHeart: { to: "otherAlly", shield: 10, attack: 1 },
  ateAndDrank: { to: "self", heal: 20, draw: 1 },
  dayOfTidings: { to: "otherAlly", faith: 1, cleanseAll: true },
  writeRoll: { to: "otherAlly", faith: 2 },
  drawnUp: { to: "ally", heal: 20, cleanse: true, weak: { heal: 20 } },
  pleadWithKing: { to: "ally", shield: 20, draw: 1 },
  pulseAndWater: { to: "ally", heal: 20, with: { who: ["daniel", "threeFriends"], heal: 20 } },
  proveTenDays: { to: "otherAlly", faith: 1, with: { who: ["daniel", "threeFriends"], faith: 1 } },
  workOnWall: { to: "ally", shield: 20, with: { who: ["nehemiah"], shield: 20 } },
  drawOut: { to: "ally", heal: 20, with: { who: ["jesus", "jesusUR", "mary"], heal: 20 } },
  fillToBrim: { to: "otherAlly", faith: 1, with: { who: ["jesus", "jesusUR", "mary"], attack: 1 } },
  touchGarment: { to: "self", heal: 40, with: { who: ["jesus", "jesusUR"], heal: 20 } },
  thyFaith: { to: "otherAlly", heal: 10, faith: 1, selfHeal: 10 },
  nothingToDo: { to: "ally", shield: 20, weak: { shield: 20 } },
  sufferedInDream: { to: "self", draw: 2, selfLoss: 10 },
  sealStone: { to: "ally", shield: 10, bare: 20 },
  breakBread: { to: "ally", heal: 20, with: { who: ["paul"], heal: 20 } },
  aliveAgain: { to: "self", heal: 30, cleanseAll: true },
  heardAmbush: { to: "ally", shield: 20, cleanse: true },
  toldPaul: { to: "otherAlly", shield: 10, draw: 1, with: { who: ["paul"], shield: 20 } },
};

/** The same for their strikes: whom they hit, and when they hit harder. */
export const STARTER_STRIKES: Partial<Record<SkillId, {
  to: "enemy" | "all";
  selfShield?: number;
  with?: { who: BaseCharacterId[]; damage: number };
  /** More while three or more enemies stand. */
  crowd?: number;
  /** More while the one who strikes is at full HP. */
  unhurt?: number;
}>> = {
  oxGoad: { to: "all", crowd: 10 },
  followHim: { to: "enemy", with: { who: ["jonathan"], damage: 20 } },
  readRoll: { to: "all", with: { who: ["jeremiah"], damage: 10 } },
  weaponInHand: { to: "enemy", selfShield: 10 },
  watchSet: { to: "enemy", unhurt: 10 },
};

/** Support effects for the eleven added book prophets. Damage still uses the normal attack pipeline. */
export const PROPHET_EFFECTS: Partial<Record<SkillId, {
  heal?: number;
  shield?: number;
  faith?: number;
  cleanse?: boolean;
  allies?: boolean;
}>> = {
  returnLord: { heal: 30, cleanse: true },
  loveFreely: { heal: 20, allies: true },
  rendHeart: { faith: 1, cleanse: true },
  pourSpirit: { shield: 20, allies: true },
  seekGood: {},
  justiceWaters: {},
  dayLord: {},
  mountZion: { shield: 20, allies: true },
  doJustly: {},
  loveMercy: { heal: 40 },
  stormWay: {},
  strongholdTrouble: { shield: 20, allies: true, cleanse: true },
  watchAndWait: { faith: 1 },
  rejoiceLord: { heal: 20, allies: true, cleanse: true },
  seekMeekness: { shield: 30 },
  rejoiceSinging: { heal: 20, allies: true, cleanse: true },
  considerWays: { faith: 1 },
  buildHouse: { shield: 20, allies: true },
  returnToMe: { heal: 30 },
  byMySpirit: { shield: 30, allies: true },
  returnUntoMe: { faith: 1, cleanse: true },
  healingWings: { heal: 30, allies: true },
};

export const SKILLS: Record<SkillId, SkillDef> = {
  rodAndStaff: { id: "rodAndStaff", owner: "israelShepherd", kind: "guard", cost: 1 },
  seekLostSheep: { id: "seekLostSheep", owner: "israelShepherd", kind: "guard", cost: 1 },
  malletBlow: { id: "malletBlow", owner: "israelCraftsman", kind: "attack", cost: 1, damage: 20 },
  repairBreaches: { id: "repairBreaches", owner: "israelCraftsman", kind: "guard", cost: 1 },
  longSpear: { id: "longSpear", owner: "israelWarrior", kind: "attack", cost: 1, damage: 20 },
  setInArray: { id: "setInArray", owner: "israelWarrior", kind: "guard", cost: 1 },
  dailyBread: { id: "dailyBread", owner: "mannaGatherer", kind: "guard", cost: 1 },
  gatherByEating: { id: "gatherByEating", owner: "mannaGatherer", kind: "guard", cost: 1 },
  keepTabernacle: { id: "keepTabernacle", owner: "levite", kind: "guard", cost: 1 },
  tabernacleService: { id: "tabernacleService", owner: "levite", kind: "guard", cost: 1 },
  compassCity: { id: "compassCity", owner: "hornPriest", kind: "guard", cost: 1 },
  ramsHorns: { id: "ramsHorns", owner: "hornPriest", kind: "guard", cost: 1 },
  breakPitchers: { id: "breakPitchers", owner: "gideonWarrior", kind: "attack", cost: 1, damage: 20 },
  trumpetShout: { id: "trumpetShout", owner: "gideonWarrior", kind: "faith", cost: 1, damage: 10 },
  savedAlive: { id: "savedAlive", owner: "hebrewMidwife", kind: "guard", cost: 1 },
  dealtWell: { id: "dealtWell", owner: "hebrewMidwife", kind: "guard", cost: 1 },
  passGuards: { id: "passGuards", owner: "jerichoSpy", kind: "attack", cost: 1, damage: 30 },
  hideInMountain: { id: "hideInMountain", owner: "jerichoSpy", kind: "guard", cost: 1 },
  pitchTents: { id: "pitchTents", owner: "jabal", kind: "guard", cost: 1 },
  keepCattle: { id: "keepCattle", owner: "jabal", kind: "guard", cost: 1 },
  playHarp: { id: "playHarp", owner: "jubal", kind: "guard", cost: 1 },
  playPipe: { id: "playPipe", owner: "jubal", kind: "guard", cost: 1 },
  mastersGoods: { id: "mastersGoods", owner: "abrahamServant", kind: "guard", cost: 1 },
  prayAtWell: { id: "prayAtWell", owner: "abrahamServant", kind: "guard", cost: 1 },
  giveCup: { id: "giveCup", owner: "cupbearer", kind: "guard", cost: 1 },
  rememberJoseph: { id: "rememberJoseph", owner: "cupbearer", kind: "guard", cost: 1 },
  oxGoad: { id: "oxGoad", owner: "shamgar", kind: "attack", cost: 1, damage: 10 },
  savedIsrael: { id: "savedIsrael", owner: "shamgar", kind: "guard", cost: 1 },
  strengthenHands: { id: "strengthenHands", owner: "purah", kind: "guard", cost: 1 },
  hearDream: { id: "hearDream", owner: "purah", kind: "guard", cost: 1 },
  leaveHandfuls: { id: "leaveHandfuls", owner: "reaper", kind: "guard", cost: 1 },
  blessThee: { id: "blessThee", owner: "reaper", kind: "guard", cost: 1 },
  followHim: { id: "followHim", owner: "armourBearer", kind: "attack", cost: 1, damage: 20 },
  oneHeart: { id: "oneHeart", owner: "armourBearer", kind: "guard", cost: 1 },
  ateAndDrank: { id: "ateAndDrank", owner: "fourLepers", kind: "guard", cost: 1 },
  dayOfTidings: { id: "dayOfTidings", owner: "fourLepers", kind: "guard", cost: 1 },
  writeRoll: { id: "writeRoll", owner: "baruch", kind: "guard", cost: 1 },
  readRoll: { id: "readRoll", owner: "baruch", kind: "faith", cost: 1, damage: 10 },
  drawnUp: { id: "drawnUp", owner: "ebedMelech", kind: "guard", cost: 1 },
  pleadWithKing: { id: "pleadWithKing", owner: "ebedMelech", kind: "guard", cost: 1 },
  pulseAndWater: { id: "pulseAndWater", owner: "danielSteward", kind: "guard", cost: 1 },
  proveTenDays: { id: "proveTenDays", owner: "danielSteward", kind: "guard", cost: 1 },
  weaponInHand: { id: "weaponInHand", owner: "wallBuilder", kind: "attack", cost: 1, damage: 20 },
  workOnWall: { id: "workOnWall", owner: "wallBuilder", kind: "guard", cost: 1 },
  drawOut: { id: "drawOut", owner: "canaServant", kind: "guard", cost: 1 },
  fillToBrim: { id: "fillToBrim", owner: "canaServant", kind: "guard", cost: 1 },
  touchGarment: { id: "touchGarment", owner: "hemWoman", kind: "guard", cost: 1 },
  thyFaith: { id: "thyFaith", owner: "hemWoman", kind: "guard", cost: 1 },
  nothingToDo: { id: "nothingToDo", owner: "pilateWife", kind: "guard", cost: 1 },
  sufferedInDream: { id: "sufferedInDream", owner: "pilateWife", kind: "guard", cost: 1 },
  watchSet: { id: "watchSet", owner: "tombGuard", kind: "attack", cost: 1, damage: 20 },
  sealStone: { id: "sealStone", owner: "tombGuard", kind: "guard", cost: 1 },
  breakBread: { id: "breakBread", owner: "eutychus", kind: "guard", cost: 1 },
  aliveAgain: { id: "aliveAgain", owner: "eutychus", kind: "guard", cost: 1 },
  heardAmbush: { id: "heardAmbush", owner: "paulNephew", kind: "guard", cost: 1 },
  toldPaul: { id: "toldPaul", owner: "paulNephew", kind: "guard", cost: 1 },
  returnLord: { id: "returnLord", owner: "hosea", kind: "guard", cost: 1 },
  loveFreely: { id: "loveFreely", owner: "hosea", kind: "guard", cost: 2 },
  rendHeart: { id: "rendHeart", owner: "joel", kind: "guard", cost: 1 },
  pourSpirit: { id: "pourSpirit", owner: "joel", kind: "faith", cost: 2 },
  seekGood: { id: "seekGood", owner: "amos", kind: "attack", cost: 1, damage: 30 },
  justiceWaters: { id: "justiceWaters", owner: "amos", kind: "faith", cost: 2, damage: 50 },
  dayLord: { id: "dayLord", owner: "obadiah", kind: "attack", cost: 1, damage: 30 },
  mountZion: { id: "mountZion", owner: "obadiah", kind: "guard", cost: 2 },
  doJustly: { id: "doJustly", owner: "micah", kind: "attack", cost: 1, damage: 30 },
  loveMercy: { id: "loveMercy", owner: "micah", kind: "guard", cost: 2 },
  stormWay: { id: "stormWay", owner: "nahum", kind: "attack", cost: 1, damage: 30 },
  strongholdTrouble: { id: "strongholdTrouble", owner: "nahum", kind: "guard", cost: 2 },
  watchAndWait: { id: "watchAndWait", owner: "habakkuk", kind: "guard", cost: 1 },
  rejoiceLord: { id: "rejoiceLord", owner: "habakkuk", kind: "guard", cost: 2 },
  seekMeekness: { id: "seekMeekness", owner: "zephaniah", kind: "guard", cost: 1 },
  rejoiceSinging: { id: "rejoiceSinging", owner: "zephaniah", kind: "guard", cost: 2 },
  considerWays: { id: "considerWays", owner: "haggai", kind: "guard", cost: 1 },
  buildHouse: { id: "buildHouse", owner: "haggai", kind: "guard", cost: 2 },
  returnToMe: { id: "returnToMe", owner: "zechariahProphet", kind: "guard", cost: 1 },
  byMySpirit: { id: "byMySpirit", owner: "zechariahProphet", kind: "faith", cost: 2 },
  returnUntoMe: { id: "returnUntoMe", owner: "malachi", kind: "guard", cost: 1 },
  healingWings: { id: "healingWings", owner: "malachi", kind: "guard", cost: 2 },
  sling: { id: "sling", owner: "david", kind: "attack", cost: 1, damage: 30 },
  slingStone: { id: "slingStone", owner: "david", kind: "faith", cost: 3, damage: 140 },
  rebuke: { id: "rebuke", owner: "samuel", kind: "attack", cost: 1, damage: 20 },
  heal: { id: "heal", owner: "samuel", kind: "guard", cost: 1 },
  arise: { id: "arise", owner: "samuel", kind: "guard", cost: 2 },
  sword: { id: "sword", owner: "jonathan", kind: "attack", cost: 1, damage: 30 },
  covshield: { id: "covshield", owner: "jonathan", kind: "guard", cost: 1 },
  till: { id: "till", owner: "adam", kind: "attack", cost: 1, damage: 30 },
  keep: { id: "keep", owner: "adam", kind: "guard", cost: 1 },
  mother: { id: "mother", owner: "eve", kind: "guard", cost: 1 },
  helper: { id: "helper", owner: "eve", kind: "guard", cost: 1 },
  offering: { id: "offering", owner: "cain", kind: "attack", cost: 1, damage: 20 },
  mark: { id: "mark", owner: "cain", kind: "guard", cost: 2 },
  firstlings: { id: "firstlings", owner: "abel", kind: "guard", cost: 1 },
  faithOffering: { id: "faithOffering", owner: "abel", kind: "attack", cost: 1, damage: 20 },
  anotherSeed: { id: "anotherSeed", owner: "seth", kind: "guard", cost: 1 },
  callOnLord: { id: "callOnLord", owner: "seth", kind: "faith", cost: 2, damage: 50 },
  ark: { id: "ark", owner: "noah", kind: "guard", cost: 2 },
  rainbow: { id: "rainbow", owner: "noah", kind: "guard", cost: 3 },
  stars: { id: "stars", owner: "abraham", kind: "guard", cost: 1 },
  provide: { id: "provide", owner: "abraham", kind: "faith", cost: 2 },
  harvest: { id: "harvest", owner: "isaac", kind: "attack", cost: 1, damage: 20 },
  ram: { id: "ram", owner: "isaac", kind: "guard", cost: 2 },
  wrestle: { id: "wrestle", owner: "jacob", kind: "attack", cost: 2, damage: 40 },
  ladder: { id: "ladder", owner: "jacob", kind: "faith", cost: 3 },
  granary: { id: "granary", owner: "joseph", kind: "guard", cost: 2 },
  meantForGood: { id: "meantForGood", owner: "joseph", kind: "faith", cost: 2 },
  sea: { id: "sea", owner: "moses", kind: "faith", cost: 3, damage: 60 },
  handsUp: { id: "handsUp", owner: "moses", kind: "guard", cost: 2 },
  blessing: { id: "blessing", owner: "aaron", kind: "guard", cost: 1 },
  breastplate: { id: "breastplate", owner: "aaron", kind: "guard", cost: 2 },
  timbrel: { id: "timbrel", owner: "miriam", kind: "attack", cost: 1, damage: 10 },
  song: { id: "song", owner: "miriam", kind: "guard", cost: 2 },
  tenWords: { id: "tenWords", owner: "mosesSinai", kind: "guard", cost: 2 },
  faceShone: { id: "faceShone", owner: "mosesSinai", kind: "faith", cost: 3 },
  courage: { id: "courage", owner: "joshua", kind: "attack", cost: 1, damage: 30 },
  jericho: { id: "jericho", owner: "joshua", kind: "faith", cost: 3, damage: 40 },
  hideSpies: { id: "hideSpies", owner: "rahab", kind: "guard", cost: 1 },
  scarletCord: { id: "scarletCord", owner: "rahab", kind: "guard", cost: 3 },
  upToday: { id: "upToday", owner: "deborah", kind: "attack", cost: 1 },
  starsFought: { id: "starsFought", owner: "deborah", kind: "faith", cost: 3, damage: 60 },
  fleece: { id: "fleece", owner: "gideon", kind: "guard", cost: 1 },
  torches: { id: "torches", owner: "gideon", kind: "faith", cost: 3, damage: 30 },
  jawbone: { id: "jawbone", owner: "samson", kind: "attack", cost: 2, damage: 30 },
  pillars: { id: "pillars", owner: "samson", kind: "faith", cost: 3, damage: 100 },
  glean: { id: "glean", owner: "ruth", kind: "guard", cost: 1 },
  whither: { id: "whither", owner: "ruth", kind: "guard", cost: 1 },
  counsel: { id: "counsel", owner: "naomi", kind: "guard", cost: 1 },
  restorer: { id: "restorer", owner: "naomi", kind: "guard", cost: 2 },
  wings: { id: "wings", owner: "boaz", kind: "guard", cost: 2 },
  redeemer: { id: "redeemer", owner: "boaz", kind: "guard", cost: 2 },
  prayer: { id: "prayer", owner: "hannah", kind: "guard", cost: 1 },
  hannahSong: { id: "hannahSong", owner: "hannah", kind: "faith", cost: 3, damage: 40 },
  javelin: { id: "javelin", owner: "saul", kind: "attack", cost: 1, damage: 30 },
  rashOffering: { id: "rashOffering", owner: "saul", kind: "guard", cost: 1 },
  provision: { id: "provision", owner: "abigail", kind: "guard", cost: 1 },
  intercede: { id: "intercede", owner: "abigail", kind: "guard", cost: 2 },
  wisdom: { id: "wisdom", owner: "solomon", kind: "guard", cost: 1 },
  templeFire: { id: "templeFire", owner: "solomon", kind: "faith", cost: 3, damage: 50 },
  ravens: { id: "ravens", owner: "elijah", kind: "guard", cost: 1 },
  carmel: { id: "carmel", owner: "elijah", kind: "faith", cost: 3, damage: 80 },
  healWaters: { id: "healWaters", owner: "elisha", kind: "guard", cost: 1 },
  chariots: { id: "chariots", owner: "elisha", kind: "faith", cost: 2 },
  castIntoSea: { id: "castIntoSea", owner: "jonah", kind: "guard", cost: 1 },
  nineveh: { id: "nineveh", owner: "jonah", kind: "attack", cost: 2, damage: 20 },
  sendMe: { id: "sendMe", owner: "isaiah", kind: "attack", cost: 1, damage: 30 },
  greatLight: { id: "greatLight", owner: "isaiah", kind: "faith", cost: 3, damage: 60 },
  fasting: { id: "fasting", owner: "esther", kind: "guard", cost: 1 },
  contrary: { id: "contrary", owner: "esther", kind: "faith", cost: 3 },
  stoneCut: { id: "stoneCut", owner: "daniel", kind: "attack", cost: 2, damage: 50 },
  lionsDen: { id: "lionsDen", owner: "daniel", kind: "faith", cost: 2 },
  buildWall: { id: "buildWall", owner: "nehemiah", kind: "guard", cost: 1 },
  swordAndTrowel: { id: "swordAndTrowel", owner: "nehemiah", kind: "attack", cost: 1, damage: 20 },
  incense: { id: "incense", owner: "zechariah", kind: "guard", cost: 1 },
  nameIsJohn: { id: "nameIsJohn", owner: "zechariah", kind: "guard", cost: 2 },
  handmaid: { id: "handmaid", owner: "mary", kind: "guard", cost: 1 },
  magnificat: { id: "magnificat", owner: "mary", kind: "faith", cost: 3 },
  carpenter: { id: "carpenter", owner: "josephNaz", kind: "guard", cost: 1 },
  dreamWarning: { id: "dreamWarning", owner: "josephNaz", kind: "faith", cost: 2 },
  axe: { id: "axe", owner: "johnBaptist", kind: "attack", cost: 2, damage: 40 },
  baptism: { id: "baptism", owner: "johnBaptist", kind: "guard", cost: 2 },
  peaceBeUnto: { id: "peaceBeUnto", owner: "jesus", kind: "guard", cost: 1 },
  withYouAlway: { id: "withYouAlway", owner: "jesus", kind: "guard", cost: 2 },
  allPower: { id: "allPower", owner: "jesus", kind: "attack", cost: 3, damage: 100 },
  comeOut: { id: "comeOut", owner: "jesusUR", kind: "attack", cost: 2, damage: 70 },
  greatFlood: { id: "greatFlood", owner: "noah", kind: "attack", cost: 2, damage: 50 },
  walkOnWater: { id: "walkOnWater", owner: "jesusUR", kind: "faith", cost: 2 },
  loaves: { id: "loaves", owner: "jesusUR", kind: "faith", cost: 3 },
  greatCatch: { id: "greatCatch", owner: "peter", kind: "guard", cost: 1 },
  drawSword: { id: "drawSword", owner: "peter", kind: "attack", cost: 2, damage: 50 },
  comeAndSee: { id: "comeAndSee", owner: "andrew", kind: "guard", cost: 2 },
  aLadHere: { id: "aLadHere", owner: "andrew", kind: "guard", cost: 1 },
  thunder: { id: "thunder", owner: "johnApostle", kind: "attack", cost: 1, damage: 30 },
  loveOneAnother: { id: "loveOneAnother", owner: "johnApostle", kind: "guard", cost: 2 },
  taxBooth: { id: "taxBooth", owner: "matthew", kind: "guard", cost: 1 },
  feast: { id: "feast", owner: "matthew", kind: "guard", cost: 2 },
  mendNets: { id: "mendNets", owner: "jamesZeb", kind: "guard", cost: 1 },
  boanerges: { id: "boanerges", owner: "jamesZeb", kind: "attack", cost: 1, damage: 30 },
  reachFinger: { id: "reachFinger", owner: "thomas", kind: "guard", cost: 1 },
  myLord: { id: "myLord", owner: "thomas", kind: "faith", cost: 2, damage: 50 },
  spices: { id: "spices", owner: "maryMagdalene", kind: "guard", cost: 1 },
  seenTheLord: { id: "seenTheLord", owner: "maryMagdalene", kind: "faith", cost: 2 },
  serving: { id: "serving", owner: "martha", kind: "attack", cost: 1 },
  riseAgain: { id: "riseAgain", owner: "martha", kind: "faith", cost: 2 },
  sycamore: { id: "sycamore", owner: "zacchaeus", kind: "guard", cost: 1 },
  fourfold: { id: "fourfold", owner: "zacchaeus", kind: "guard", cost: 1 },
  atHisFeet: { id: "atHisFeet", owner: "maryBethany", kind: "guard", cost: 1 },
  spikenard: { id: "spikenard", owner: "maryBethany", kind: "faith", cost: 2 },
  looseHim: { id: "looseHim", owner: "lazarus", kind: "guard", cost: 1 },
  manyBelieved: { id: "manyBelieved", owner: "lazarus", kind: "guard", cost: 1 },
  gracePower: { id: "gracePower", owner: "stephen", kind: "attack", cost: 1, damage: 30 },
  heavensOpened: { id: "heavensOpened", owner: "stephen", kind: "faith", cost: 2 },
  hereIsWater: { id: "hereIsWater", owner: "philip", kind: "guard", cost: 1 },
  samaria: { id: "samaria", owner: "philip", kind: "attack", cost: 2, damage: 20 },
  armourOfGod: { id: "armourOfGod", owner: "paul", kind: "guard", cost: 2 },
  swordOfSpirit: { id: "swordOfSpirit", owner: "paul", kind: "attack", cost: 2, damage: 50 },
  encourage: { id: "encourage", owner: "barnabas", kind: "guard", cost: 1 },
  soldField: { id: "soldField", owner: "barnabas", kind: "guard", cost: 1 },
  midnightHymns: { id: "midnightHymns", owner: "silas", kind: "guard", cost: 1 },
  prisonOpened: { id: "prisonOpened", owner: "silas", kind: "faith", cost: 2, damage: 30 },
  example: { id: "example", owner: "timothy", kind: "guard", cost: 1 },
  stirUpGift: { id: "stirUpGift", owner: "timothy", kind: "attack", cost: 1, damage: 30 },
  purpleCloth: { id: "purpleCloth", owner: "lydia", kind: "guard", cost: 1 },
  abideHouse: { id: "abideHouse", owner: "lydia", kind: "guard", cost: 2 },
  tentmaking: { id: "tentmaking", owner: "priscilla", kind: "guard", cost: 1 },
  expound: { id: "expound", owner: "priscilla", kind: "guard", cost: 1 },
  goInPeace: { id: "goInPeace", owner: "eli", kind: "guard", cost: 1 },
  speakLord: { id: "speakLord", owner: "eli", kind: "guard", cost: 2 },
  tentRope: { id: "tentRope", owner: "aquila", kind: "attack", cost: 1, damage: 20 },
  layDownNeck: { id: "layDownNeck", owner: "aquila", kind: "guard", cost: 1 },
  garments: { id: "garments", owner: "dorcas", kind: "guard", cost: 1 },
  almsdeeds: { id: "almsdeeds", owner: "dorcas", kind: "guard", cost: 1 },
  centurionCommand: { id: "centurionCommand", owner: "cornelius", kind: "attack", cost: 2, damage: 40 },
  prayersAlms: { id: "prayersAlms", owner: "cornelius", kind: "guard", cost: 1 },
  mightyScriptures: { id: "mightyScriptures", owner: "apollos", kind: "attack", cost: 1, damage: 30 },
  watered: { id: "watered", owner: "apollos", kind: "guard", cost: 1 },
  succourer: { id: "succourer", owner: "phoebe", kind: "guard", cost: 1 },
  bearLetter: { id: "bearLetter", owner: "phoebe", kind: "guard", cost: 1 },
  physician: { id: "physician", owner: "luke", kind: "guard", cost: 1 },
  inOrder: { id: "inOrder", owner: "luke", kind: "guard", cost: 1 },
  departed: { id: "departed", owner: "johnMark", kind: "guard", cost: 1 },
  profitable: { id: "profitable", owner: "johnMark", kind: "attack", cost: 1, damage: 20 },
  setInOrder: { id: "setInOrder", owner: "titus", kind: "faith", cost: 1 },
  earnestCare: { id: "earnestCare", owner: "titus", kind: "guard", cost: 2 },
  refreshed: { id: "refreshed", owner: "philemon", kind: "guard", cost: 1 },
  receiveHim: { id: "receiveHim", owner: "philemon", kind: "guard", cost: 2 },
  nowProfitable: { id: "nowProfitable", owner: "onesimus", kind: "attack", cost: 1, damage: 20 },
  belovedBrother: { id: "belovedBrother", owner: "onesimus", kind: "guard", cost: 1 },
  byNight: { id: "byNight", owner: "nicodemus", kind: "guard", cost: 1 },
  bornAgain: { id: "bornAgain", owner: "nicodemus", kind: "faith", cost: 2 },
  livingWater: { id: "livingWater", owner: "samaritan", kind: "guard", cost: 1 },
  comeSee: { id: "comeSee", owner: "samaritan", kind: "guard", cost: 1 },
  waiting: { id: "waiting", owner: "simeon", kind: "guard", cost: 1 },
  nuncDimittis: { id: "nuncDimittis", owner: "simeon", kind: "faith", cost: 2 },
  nightAndDay: { id: "nightAndDay", owner: "anna", kind: "guard", cost: 1 },
  gaveThanks: { id: "gaveThanks", owner: "anna", kind: "guard", cost: 1 },
  giveBasket: { id: "giveBasket", owner: "loavesBoy", kind: "guard", cost: 1 },
  pebble: { id: "pebble", owner: "loavesBoy", kind: "attack", cost: 1, damage: 10 },
  thirtySilver: { id: "thirtySilver", owner: "judas", kind: "guard", cost: 1 },
  moneyBag: { id: "moneyBag", owner: "judas", kind: "attack", cost: 1, damage: 20 },
  philipComeSee: { id: "philipComeSee", owner: "philipApostle", kind: "guard", cost: 1 },
  twoHundredPence: { id: "twoHundredPence", owner: "philipApostle", kind: "attack", cost: 1, damage: 30 },
  figTree: { id: "figTree", owner: "nathanael", kind: "guard", cost: 1 },
  noGuile: { id: "noGuile", owner: "nathanael", kind: "attack", cost: 1, damage: 30 },
  quietFaith: { id: "quietFaith", owner: "jamesAlph", kind: "guard", cost: 1 },
  oneOfTwelve: { id: "oneOfTwelve", owner: "jamesAlph", kind: "attack", cost: 1, damage: 20 },
  aQuestion: { id: "aQuestion", owner: "thaddaeus", kind: "guard", cost: 1 },
  contendFaith: { id: "contendFaith", owner: "thaddaeus", kind: "attack", cost: 1, damage: 30 },
  zeal: { id: "zeal", owner: "simonZealot", kind: "attack", cost: 1, damage: 30 },
  swordDown: { id: "swordDown", owner: "simonZealot", kind: "guard", cost: 1 },
  lotFell: { id: "lotFell", owner: "matthias", kind: "guard", cost: 1 },
  withEleven: { id: "withEleven", owner: "matthias", kind: "attack", cost: 1, damage: 20 },
  leaped: { id: "leaped", owner: "elizabeth", kind: "guard", cost: 1 },
  blessedAmong: { id: "blessedAmong", owner: "elizabeth", kind: "faith", cost: 2 },
  wouldNotBow: { id: "wouldNotBow", owner: "mordecai", kind: "guard", cost: 1 },
  suchATime: { id: "suchATime", owner: "mordecai", kind: "guard", cost: 1 },
  laughter: { id: "laughter", owner: "sarah", kind: "guard", cost: 1 },
  tooHard: { id: "tooHard", owner: "sarah", kind: "faith", cost: 2 },
  drinkMyLord: { id: "drinkMyLord", owner: "rebekah", kind: "guard", cost: 1 },
  waterCamels: { id: "waterCamels", owner: "rebekah", kind: "guard", cost: 2 },
  keepSheep: { id: "keepSheep", owner: "rachel", kind: "guard", cost: 1 },
  fewDays: { id: "fewDays", owner: "rachel", kind: "guard", cost: 1 },
  ifThouGo: { id: "ifThouGo", owner: "barak", kind: "guard", cost: 1 },
  downTabor: { id: "downTabor", owner: "barak", kind: "attack", cost: 1, damage: 30 },
  blessedAbove: { id: "blessedAbove", owner: "jael", kind: "guard", cost: 1 },
  tentPeg: { id: "tentPeg", owner: "jael", kind: "attack", cost: 2, damage: 40 },
  wentInBoldly: { id: "wentInBoldly", owner: "josephArimathea", kind: "guard", cost: 1 },
  fineLinen: { id: "fineLinen", owner: "josephArimathea", kind: "guard", cost: 1 },
  brotherSaul: { id: "brotherSaul", owner: "ananias", kind: "guard", cost: 1 },
  scalesFell: { id: "scalesFell", owner: "ananias", kind: "guard", cost: 1 },
  butIfNot: { id: "butIfNot", owner: "threeFriends", kind: "guard", cost: 1 },
  fourthMan: { id: "fourthMan", owner: "threeFriends", kind: "faith", cost: 3 },
  lordGave: { id: "lordGave", owner: "job", kind: "guard", cost: 1 },
  turnedCaptivity: { id: "turnedCaptivity", owner: "job", kind: "faith", cost: 2 },
  walkedWithGod: { id: "walkedWithGod", owner: "enoch", kind: "guard", cost: 1 },
  saintsCome: { id: "saintsCome", owner: "enoch", kind: "attack", cost: 2, damage: 40 },
  breadAndWine: { id: "breadAndWine", owner: "melchizedek", kind: "guard", cost: 1 },
  tenthOfAll: { id: "tenthOfAll", owner: "melchizedek", kind: "guard", cost: 2 },
  goUpAtOnce: { id: "goUpAtOnce", owner: "caleb", kind: "guard", cost: 1 },
  thisMountain: { id: "thisMountain", owner: "caleb", kind: "attack", cost: 2, damage: 40 },
  almondRod: { id: "almondRod", owner: "jeremiah", kind: "guard", cost: 1 },
  fireInBones: { id: "fireInBones", owner: "jeremiah", kind: "attack", cost: 1, damage: 30 },
  watchman: { id: "watchman", owner: "ezekiel", kind: "guard", cost: 1 },
  dryBones: { id: "dryBones", owner: "ezekiel", kind: "faith", cost: 3 },
  preparedHeart: { id: "preparedHeart", owner: "ezra", kind: "guard", cost: 1 },
  readTheLaw: { id: "readTheLaw", owner: "ezra", kind: "guard", cost: 2 },
  thouArtTheMan: { id: "thouArtTheMan", owner: "nathan", kind: "attack", cost: 1, damage: 30 },
  houseForever: { id: "houseForever", owner: "nathan", kind: "guard", cost: 1 },
  spreadLetter: { id: "spreadLetter", owner: "hezekiah", kind: "faith", cost: 3, damage: 50 },
  fifteenYears: { id: "fifteenYears", owner: "hezekiah", kind: "guard", cost: 1 },
  heardTheBook: { id: "heardTheBook", owner: "josiah", kind: "guard", cost: 1 },
  purgeIdols: { id: "purgeIdols", owner: "josiah", kind: "attack", cost: 2, damage: 40 },
  hisStar: { id: "hisStar", owner: "magi", kind: "guard", cost: 1 },
  threeGifts: { id: "threeGifts", owner: "magi", kind: "faith", cost: 3 },
  goodTidings: { id: "goodTidings", owner: "shepherds", kind: "guard", cost: 1 },
  gloryHighest: { id: "gloryHighest", owner: "shepherds", kind: "faith", cost: 2 },
  sonOfDavid: { id: "sonOfDavid", owner: "bartimaeus", kind: "guard", cost: 1 },
  castGarment: { id: "castGarment", owner: "bartimaeus", kind: "attack", cost: 1, damage: 30 },
  speakTheWord: { id: "speakTheWord", owner: "centurion", kind: "guard", cost: 2 },
  underAuthority: { id: "underAuthority", owner: "centurion", kind: "faith", cost: 2 },
  onlyBelieve: { id: "onlyBelieve", owner: "jairus", kind: "guard", cost: 1 },
  talithaCumi: { id: "talithaCumi", owner: "jairus", kind: "faith", cost: 2 },
  bearHisCross: { id: "bearHisCross", owner: "simonCyrene", kind: "guard", cost: 1 },
  comingFromCountry: { id: "comingFromCountry", owner: "simonCyrene", kind: "guard", cost: 1 },
  rememberMe: { id: "rememberMe", owner: "thief", kind: "guard", cost: 1 },
  paradise: { id: "paradise", owner: "thief", kind: "faith", cost: 1 },
  swiftToHear: { id: "swiftToHear", owner: "jamesJust", kind: "guard", cost: 1 },
  faithWorks: { id: "faithWorks", owner: "jamesJust", kind: "attack", cost: 1, damage: 20 },
  saveThyself: { id: "saveThyself", owner: "mockingThief", kind: "attack", cost: 1, damage: 30 },
  railedOn: { id: "railedOn", owner: "mockingThief", kind: "attack", cost: 2, damage: 50 },
  forgiveThem: { id: "forgiveThem", owner: "jesusCross", kind: "guard", cost: 1 },
  commitSpirit: { id: "commitSpirit", owner: "jesusCross", kind: "faith", cost: 3, damage: 60 },
  twoMites: { id: "twoMites", owner: "widow", kind: "guard", cost: 1 },
  allHerLiving: { id: "allHerLiving", owner: "widow", kind: "guard", cost: 1 },
  toiledAllNight: { id: "toiledAllNight", owner: "fisherman", kind: "guard", cost: 1 },
  atThyWord: { id: "atThyWord", owner: "fisherman", kind: "attack", cost: 1, damage: 20 },
  throughTheRoof: { id: "throughTheRoof", owner: "fourFriends", kind: "guard", cost: 1 },
  theirFaith: { id: "theirFaith", owner: "fourFriends", kind: "guard", cost: 2 },
  oilAndWine: { id: "oilAndWine", owner: "goodSamaritan", kind: "guard", cost: 1 },
  twoPence: { id: "twoPence", owner: "goodSamaritan", kind: "guard", cost: 1 },
  hardenedHeart: { id: "hardenedHeart", owner: "pharaoh", kind: "guard", cost: 1 },
  makeBricks: { id: "makeBricks", owner: "pharaoh", kind: "guard", cost: 1 },
  pursued: { id: "pursued", owner: "charioteer", kind: "attack", cost: 1, damage: 30 },
  chosenChariots: { id: "chosenChariots", owner: "charioteer", kind: "guard", cost: 1 },
  royalCommand: { id: "royalCommand", owner: "jezebel", kind: "guard", cost: 1 },
  sealedLetters: { id: "sealedLetters", owner: "jezebel", kind: "attack", cost: 2, damage: 40 },
  callOnBaal: { id: "callOnBaal", owner: "baalProphet", kind: "attack", cost: 1, damage: 20 },
  cutThemselves: { id: "cutThemselves", owner: "baalProphet", kind: "guard", cost: 1 },
  kingsRing: { id: "kingsRing", owner: "haman", kind: "guard", cost: 1 },
  hamansDecree: { id: "hamansDecree", owner: "haman", kind: "attack", cost: 2, damage: 30 },
  pieceOfSilver: { id: "pieceOfSilver", owner: "delilah", kind: "guard", cost: 1 },
  whereinStrength: { id: "whereinStrength", owner: "delilah", kind: "attack", cost: 2, damage: 40 },
  sevenTimesHotter: { id: "sevenTimesHotter", owner: "nebuchadnezzar", kind: "attack", cost: 2, damage: 30 },
  praiseKingOfHeaven: { id: "praiseKingOfHeaven", owner: "nebuchadnezzar", kind: "faith", cost: 2 },
  covetVineyard: { id: "covetVineyard", owner: "ahab", kind: "guard", cost: 1 },
  humbledHimself: { id: "humbledHimself", owner: "ahab", kind: "faith", cost: 2 },
  stoleHearts: { id: "stoleHearts", owner: "absalom", kind: "guard", cost: 1 },
  fiftyMen: { id: "fiftyMen", owner: "absalom", kind: "attack", cost: 2, damage: 40 },
  soldPossession: { id: "soldPossession", owner: "sapphira", kind: "guard", cost: 1 },
  keptBackPart: { id: "keptBackPart", owner: "sapphira", kind: "guard", cost: 1 },
  noFault: { id: "noFault", owner: "pilate", kind: "guard", cost: 1 },
  washedHands: { id: "washedHands", owner: "pilate", kind: "guard", cost: 1 },
  oneManDie: { id: "oneManDie", owner: "caiaphas", kind: "guard", cost: 1 },
  rentClothes: { id: "rentClothes", owner: "caiaphas", kind: "attack", cost: 2, damage: 40 },
  hopedSign: { id: "hopedSign", owner: "herod", kind: "guard", cost: 1 },
  gorgeousRobe: { id: "gorgeousRobe", owner: "herod", kind: "guard", cost: 1 },
  insurrection: { id: "insurrection", owner: "barabbas", kind: "attack", cost: 1, damage: 30 },
  releasedUnto: { id: "releasedUnto", owner: "barabbas", kind: "guard", cost: 1 },
  convenientDay: { id: "convenientDay", owner: "herodias", kind: "guard", cost: 1 },
  heldGrudge: { id: "heldGrudge", owner: "herodias", kind: "attack", cost: 2, damage: 40 },
  shieldWall: { id: "shieldWall", owner: "romanSoldier", kind: "guard", cost: 1 },
  gladius: { id: "gladius", owner: "romanSoldier", kind: "attack", cost: 1, damage: 30 },
  braceSpears: { id: "braceSpears", owner: "romanSpearman", kind: "guard", cost: 1 },
  pilum: { id: "pilum", owner: "romanSpearman", kind: "attack", cost: 1, damage: 20 },
  aimedShot: { id: "aimedShot", owner: "romanArcher", kind: "attack", cost: 1, damage: 30 },
  arrowVolley: { id: "arrowVolley", owner: "romanArcher", kind: "attack", cost: 2, damage: 20 },
  rideOut: { id: "rideOut", owner: "romanCavalry", kind: "guard", cost: 1 },
  cavalryCharge: { id: "cavalryCharge", owner: "romanCavalry", kind: "attack", cost: 2, damage: 40 },
  commandCohort: { id: "commandCohort", owner: "romanCenturion", kind: "guard", cost: 1 },
  trulySonOfGod: { id: "trulySonOfGod", owner: "romanCenturion", kind: "guard", cost: 2 },
  whomTrust: { id: "whomTrust", owner: "sennacherib", kind: "guard", cost: 1 },
  fencedCities: { id: "fencedCities", owner: "sennacherib", kind: "attack", cost: 2, damage: 30 },
  goldenVessels: { id: "goldenVessels", owner: "belshazzar", kind: "guard", cost: 1 },
  writingOnWall: { id: "writingOnWall", owner: "belshazzar", kind: "guard", cost: 1 },
  takeTooMuch: { id: "takeTooMuch", owner: "korah", kind: "guard", cost: 1 },
  strangeCensers: { id: "strangeCensers", owner: "korah", kind: "attack", cost: 2, damage: 40 },
  hiddenSpoil: { id: "hiddenSpoil", owner: "achan", kind: "guard", cost: 1 },
  troubleOfAchor: { id: "troubleOfAchor", owner: "achan", kind: "attack", cost: 2, damage: 30 },
  ironChariots: { id: "ironChariots", owner: "sisera", kind: "attack", cost: 2, damage: 25 },
  fledToTent: { id: "fledToTent", owner: "sisera", kind: "guard", cost: 1 },
  privilyCalled: { id: "privilyCalled", owner: "herodGreat", kind: "guard", cost: 1 },
  exceedingWroth: { id: "exceedingWroth", owner: "herodGreat", kind: "attack", cost: 2, damage: 45 },
  rightMind: { id: "rightMind", owner: "legionFreed", kind: "guard", cost: 1 },
  tellHowGreat: { id: "tellHowGreat", owner: "legionFreed", kind: "faith", cost: 2 },
  cameToHimself: { id: "cameToHimself", owner: "prodigal", kind: "guard", cost: 1 },
  bestRobe: { id: "bestRobe", owner: "prodigal", kind: "faith", cost: 2 },
  readingIsaiah: { id: "readingIsaiah", owner: "ethiopian", kind: "guard", cost: 1 },
  wentRejoicing: { id: "wentRejoicing", owner: "ethiopian", kind: "faith", cost: 2 },
  inTheSpirit: { id: "inTheSpirit", owner: "johnPatmos", kind: "guard", cost: 1 },
  newHeaven: { id: "newHeaven", owner: "johnPatmos", kind: "faith", cost: 3 },
  leftHanded: { id: "leftHanded", owner: "ehud", kind: "attack", cost: 1, damage: 30 },
  blewTrumpet: { id: "blewTrumpet", owner: "ehud", kind: "guard", cost: 1 },
  judgeThisDay: { id: "judgeThisDay", owner: "jephthah", kind: "guard", cost: 1 },
  rashVow: { id: "rashVow", owner: "jephthah", kind: "attack", cost: 2, damage: 60 },
  playTheMen: { id: "playTheMen", owner: "joab", kind: "guard", cost: 1 },
  threeDarts: { id: "threeDarts", owner: "joab", kind: "attack", cost: 2, damage: 45 },
  wouldNotGoHome: { id: "wouldNotGoHome", owner: "uriah", kind: "guard", cost: 1 },
  hottestBattle: { id: "hottestBattle", owner: "uriah", kind: "attack", cost: 1, damage: 40 },
  sorceries: { id: "sorceries", owner: "simonMagus", kind: "guard", cost: 1 },
  offeredMoney: { id: "offeredMoney", owner: "simonMagus", kind: "guard", cost: 1 },
  pleasedJews: { id: "pleasedJews", owner: "herodAgrippa", kind: "guard", cost: 1 },
  voiceOfGod: { id: "voiceOfGod", owner: "herodAgrippa", kind: "attack", cost: 2, damage: 30 },
  cyrusDecree: { id: "cyrusDecree", owner: "cyrus", kind: "guard", cost: 1 },
  returnVessels: { id: "returnVessels", owner: "cyrus", kind: "faith", cost: 2 },
  laidFoundation: { id: "laidFoundation", owner: "zerubbabel", kind: "guard", cost: 1 },
  notByMight: { id: "notByMight", owner: "zerubbabel", kind: "faith", cost: 3, damage: 35 },
  refusedToCome: { id: "refusedToCome", owner: "vashti", kind: "guard", cost: 1 },
  royalFeast: { id: "royalFeast", owner: "vashti", kind: "faith", cost: 2 },
  letDownWindow: { id: "letDownWindow", owner: "michal", kind: "guard", cost: 1 },
  imageInBed: { id: "imageInBed", owner: "michal", kind: "guard", cost: 1 },
  ranAfterNaaman: { id: "ranAfterNaaman", owner: "gehazi", kind: "guard", cost: 1 },
  twoTalents: { id: "twoTalents", owner: "gehazi", kind: "guard", cost: 1 },
  drivethFuriously: { id: "drivethFuriously", owner: "jehu", kind: "attack", cost: 2, damage: 45 },
  zealForLord: { id: "zealForLord", owner: "jehu", kind: "guard", cost: 1 },
  lordHelpMe: { id: "lordHelpMe", owner: "canaanite", kind: "guard", cost: 1 },
  crumbs: { id: "crumbs", owner: "canaanite", kind: "faith", cost: 2 },
  keptAllThese: { id: "keptAllThese", owner: "richRuler", kind: "guard", cost: 1 },
  greatPossessions: { id: "greatPossessions", owner: "richRuler", kind: "guard", cost: 1 },
  heartsBurn: { id: "heartsBurn", owner: "cleopas", kind: "guard", cost: 1 },
  breakingBread: { id: "breakingBread", owner: "cleopas", kind: "faith", cost: 2 },
  lanternsTorches: { id: "lanternsTorches", owner: "malchus", kind: "guard", cost: 1 },
  earHealed: { id: "earHealed", owner: "malchus", kind: "guard", cost: 1 },
  whatMustIDo: { id: "whatMustIDo", owner: "jailer", kind: "guard", cost: 1 },
  washedStripes: { id: "washedStripes", owner: "jailer", kind: "faith", cost: 2 },
  forGladness: { id: "forGladness", owner: "rhoda", kind: "guard", cost: 1 },
  ranInTold: { id: "ranInTold", owner: "rhoda", kind: "guard", cost: 1 },
  // Noah's wife and the three wives of his sons with them, into the ark (Genesis 7:13); be fruitful, and multiply (Genesis 9:1)
  enteredArk: { id: "enteredArk", owner: "noahFamily", kind: "guard", cost: 1 },
  fruitful: { id: "fruitful", owner: "noahFamily", kind: "faith", cost: 2 },
  // Terah went forth from Ur of the Chaldees; they came unto Haran, and dwelt there (Genesis 11:31)
  outOfUr: { id: "outOfUr", owner: "terah", kind: "guard", cost: 1 },
  dweltInHaran: { id: "dweltInHaran", owner: "terah", kind: "guard", cost: 1 },
  // Timber of cedar... I will convey them by sea in floats (1 Kings 5:8-9)
  cedarTimber: { id: "cedarTimber", owner: "hiramKing", kind: "guard", cost: 1 },
  floatsBySea: { id: "floatsBySea", owner: "hiramKing", kind: "guard", cost: 2 },
  // He set up the pillars... Jachin... Boaz (1 Kings 7:21); he made a molten sea (1 Kings 7:23)
  jachinBoaz: { id: "jachinBoaz", owner: "hiramSmith", kind: "guard", cost: 2 },
  moltenSea: { id: "moltenSea", owner: "hiramSmith", kind: "faith", cost: 2 },
  // The king granted me... the king had sent captains of the army and horsemen with me (Nehemiah 2:8-9)
  kingsLetters: { id: "kingsLetters", owner: "artaxerxes", kind: "guard", cost: 1 },
  captainsHorsemen: { id: "captainsHorsemen", owner: "artaxerxes", kind: "attack", cost: 2, damage: 40 },
  // Sanballat mocked the Jews (Nehemiah 4:1); they conspired all of them together to come and to fight (Nehemiah 4:8)
  mocked: { id: "mocked", owner: "sanballat", kind: "attack", cost: 1, damage: 20 },
  conspired: { id: "conspired", owner: "sanballat", kind: "guard", cost: 1 },
  // Thou shalt take ten pieces (1 Kings 11:31); the king took counsel, and made two calves of gold (1 Kings 12:28)
  tenPieces: { id: "tenPieces", owner: "jeroboam", kind: "guard", cost: 2 },
  goldenCalves: { id: "goldenCalves", owner: "jeroboam", kind: "guard", cost: 1 },
  // I will chastise you with scorpions (1 Kings 12:14); Rehoboam built cities for defence in Judah (2 Chronicles 11:5)
  scorpions: { id: "scorpions", owner: "rehoboam", kind: "attack", cost: 2, damage: 30 },
  fortifiedCities: { id: "fortifiedCities", owner: "rehoboam", kind: "guard", cost: 1 },
  // The king asked him secretly (Jeremiah 37:17); all the men of war fled by night (2 Kings 25:4)
  askedSecretly: { id: "askedSecretly", owner: "zedekiah", kind: "guard", cost: 1 },
  fledByNight: { id: "fledByNight", owner: "zedekiah", kind: "guard", cost: 1 },
  // He laboured till the going down of the sun to deliver him (Daniel 6:14); I make a decree (Daniel 6:26)
  laboredToDeliver: { id: "laboredToDeliver", owner: "darius", kind: "faith", cost: 2 },
  madeDecree: { id: "madeDecree", owner: "darius", kind: "guard", cost: 2 },
  // The king held out to Esther the golden sceptre (Esther 5:2); sealed with the king's ring (Esther 8:8)
  goldenSceptre: { id: "goldenSceptre", owner: "ahasuerus", kind: "guard", cost: 1 },
  kingsSeal: { id: "kingsSeal", owner: "ahasuerus", kind: "attack", cost: 2, damage: 40 },
  // He covered him with sackcloth, and sat in ashes (Jonah 3:6); who can tell if God will turn and repent (Jonah 3:9)
  sackclothAshes: { id: "sackclothAshes", owner: "ninevehKing", kind: "guard", cost: 1 },
  godMayRelent: { id: "godMayRelent", owner: "ninevehKing", kind: "faith", cost: 2 },
  // Arise, call upon thy God (Jonah 1:6); they cast forth the wares that were in the ship into the sea, to lighten it (Jonah 1:5)
  wakeSleeper: { id: "wakeSleeper", owner: "shipmaster", kind: "guard", cost: 1 },
  lightenShip: { id: "lightenShip", owner: "shipmaster", kind: "guard", cost: 2 },
  // Ye shall find the babe wrapped in swaddling clothes, lying in a manger (Luke 2:12); Emmanuel, God with us (Matthew 1:23)
  manger: { id: "manger", owner: "jesusInfant", kind: "guard", cost: 1 },
  immanuel: { id: "immanuel", owner: "jesusInfant", kind: "faith", cost: 2 },
  // The child grew, and waxed strong in spirit, filled with wisdom (Luke 2:40); Jesus increased in wisdom and stature (Luke 2:52)
  fullOfWisdom: { id: "fullOfWisdom", owner: "jesusChild", kind: "guard", cost: 1 },
  grewTogether: { id: "grewTogether", owner: "jesusChild", kind: "faith", cost: 2 },
  // Sitting in the midst of the doctors, both hearing them, and asking them questions... all that heard him were astonished (Luke 2:46-47)
  heardAndAsked: { id: "heardAndAsked", owner: "templeTeachers", kind: "guard", cost: 1 },
  astonished: { id: "astonished", owner: "templeTeachers", kind: "faith", cost: 2 },
  // What need we any further witness? (Luke 22:71); the whole multitude of them arose, and led him unto Pilate (Luke 23:1)
  needWitness: { id: "needWitness", owner: "chiefPriests", kind: "attack", cost: 1, damage: 30 },
  ledToPilate: { id: "ledToPilate", owner: "chiefPriests", kind: "guard", cost: 1 },
  // There went out a decree from Caesar Augustus, that all the world should be taxed... every one into his own city (Luke 2:1-3)
  census: { id: "census", owner: "augustus", kind: "guard", cost: 1 },
  decreeWent: { id: "decreeWent", owner: "augustus", kind: "guard", cost: 2 },
  // The women that followed him from Galilee, stood afar off, beholding these things (Luke 23:49); they returned, and prepared spices (Luke 23:56)
  stoodAfar: { id: "stoodAfar", owner: "galileeWomen", kind: "guard", cost: 1 },
  preparedSpices: { id: "preparedSpices", owner: "galileeWomen", kind: "faith", cost: 2 },
  mealNotSpent: { id: "mealNotSpent", owner: "zarephath", kind: "guard", cost: 1 },
  littleCake: { id: "littleCake", owner: "zarephath", kind: "guard", cost: 1 },
  littleChamber: { id: "littleChamber", owner: "shunammite", kind: "guard", cost: 1 },
  itIsWell: { id: "itIsWell", owner: "shunammite", kind: "faith", cost: 2 },
  sevenTimesJordan: { id: "sevenTimesJordan", owner: "naaman", kind: "guard", cost: 2 },
  captainOfHost: { id: "captainOfHost", owner: "naaman", kind: "attack", cost: 2, damage: 50 },
  wouldGod: { id: "wouldGod", owner: "maid", kind: "guard", cost: 1 },
  littleMaid: { id: "littleMaid", owner: "maid", kind: "guard", cost: 1 },
  rememberOath: { id: "rememberOath", owner: "bathsheba", kind: "guard", cost: 1 },
  kingsMother: { id: "kingsMother", owner: "bathsheba", kind: "faith", cost: 2 },
  kingsTable: { id: "kingsTable", owner: "mephibosheth", kind: "guard", cost: 1 },
  deadDog: { id: "deadDog", owner: "mephibosheth", kind: "guard", cost: 1 },
  hardQuestions: { id: "hardQuestions", owner: "sheba", kind: "guard", cost: 1 },
  spicesAndGold: { id: "spicesAndGold", owner: "sheba", kind: "faith", cost: 2 },
  lookedUpon: { id: "lookedUpon", owner: "leah", kind: "guard", cost: 1 },
  nowPraise: { id: "nowPraise", owner: "leah", kind: "guard", cost: 2 },
  cunningHunter: { id: "cunningHunter", owner: "esau", kind: "attack", cost: 1, damage: 30 },
  ranToMeet: { id: "ranToMeet", owner: "esau", kind: "guard", cost: 1 },
  godHeard: { id: "godHeard", owner: "hagar", kind: "guard", cost: 1 },
  wellOpened: { id: "wellOpened", owner: "hagar", kind: "faith", cost: 2 },
  escapeForLife: { id: "escapeForLife", owner: "lot", kind: "guard", cost: 1 },
  lookedBack: { id: "lookedBack", owner: "lot", kind: "guard", cost: 1 },
  arkOfBulrushes: { id: "arkOfBulrushes", owner: "jochebed", kind: "guard", cost: 1 },
  nurseHim: { id: "nurseHim", owner: "jochebed", kind: "guard", cost: 1 },
  hadCompassion: { id: "hadCompassion", owner: "pharaohDaughter", kind: "guard", cost: 1 },
  drewHimOut: { id: "drewHimOut", owner: "pharaohDaughter", kind: "guard", cost: 2 },
  shareBurden: { id: "shareBurden", owner: "jethro", kind: "guard", cost: 1 },
  greaterThanAll: { id: "greaterThanAll", owner: "jethro", kind: "guard", cost: 2 },
  wateredFlock: { id: "wateredFlock", owner: "zipporah", kind: "guard", cost: 1 },
  strangerLand: { id: "strangerLand", owner: "zipporah", kind: "guard", cost: 1 },
  unfeignedFaith: { id: "unfeignedFaith", owner: "loisEunice", kind: "guard", cost: 1 },
  fromAChild: { id: "fromAChild", owner: "loisEunice", kind: "guard", cost: 1 },
  donkeySaw: { id: "donkeySaw", owner: "balaam", kind: "guard", cost: 1 },
  blessNotCurse: { id: "blessNotCurse", owner: "balaam", kind: "faith", cost: 2 },
  volley: { id: "volley", owner: "archerP", kind: "attack", cost: 1, damage: 40 },
  shieldUp: { id: "shieldUp", owner: "bearerP", kind: "guard", cost: 1 },
  bash: { id: "bash", owner: "bearerP", kind: "attack", cost: 1, damage: 20 },
  spearThrust: { id: "spearThrust", owner: "goliathP", kind: "attack", cost: 1, damage: 30 },
  taunt: { id: "taunt", owner: "goliathP", kind: "attack", cost: 2, damage: 10 },
  venom: { id: "venom", owner: "serpentP", kind: "attack", cost: 1, damage: 30 },
  beguile: { id: "beguile", owner: "serpentP", kind: "guard", cost: 3 },
  // The Father: "Let there be light" (Genesis 1:3) and "the LORD is a shield for me" (Psalm 3:3)
  letThereBeLight: { id: "letThereBeLight", owner: "father", kind: "faith", cost: 2 },
  lordMyShield: { id: "lordMyShield", owner: "father", kind: "guard", cost: 1 },
  manOfWar: { id: "manOfWar", owner: "father", kind: "attack", cost: 3, damage: 150 },
  // The Holy Spirit descends like a dove (Matthew 3:16) and is the Comforter (John 14:26)
  likeADove: { id: "likeADove", owner: "holySpirit", kind: "faith", cost: 1 },
  comforter: { id: "comforter", owner: "holySpirit", kind: "guard", cost: 2 },
  // Gabriel brings good news (Luke 1:19) and says "Fear not" (Luke 1:30)
  heraldNews: { id: "heraldNews", owner: "gabriel", kind: "faith", cost: 1 },
  fearNot: { id: "fearNot", owner: "gabriel", kind: "guard", cost: 1 },
  // Michael and his angels fought against the dragon (Revelation 12:7)
  whoIsLikeGod: { id: "whoIsLikeGod", owner: "michael", kind: "attack", cost: 2, damage: 80 },
  heavenlyHost: { id: "heavenlyHost", owner: "michael", kind: "guard", cost: 1 },
  // Satan tempts: "If thou be the Son of God" (Matthew 4:3); Satan transformed into an angel of light (2 Corinthians 11:14)
  ifThouBeSon: { id: "ifThouBeSon", owner: "satanDisguised", kind: "attack", cost: 1, damage: 30 },
  angelOfLight: { id: "angelOfLight", owner: "satanDisguised", kind: "faith", cost: 2 },
  // The fiery darts of the wicked (Ephesians 6:16); a roaring lion seeking whom he may devour (1 Peter 5:8)
  fieryDarts: { id: "fieryDarts", owner: "satan", kind: "attack", cost: 2, damage: 70 },
  roaringLion: { id: "roaringLion", owner: "satan", kind: "attack", cost: 3, damage: 100 },
};

/**
 * The tabletop rules sort skills into three colours: red strikes, green heals/guards, blue magic. Magic is the strongest
 * non-strike skill of each character who has no faith skill of their own (and three strikes that are the best of theirs),
 * so every character can use blue cards; their cheap everyday skills stay green or red.
 */
const TABLE_BLUE = new Set<SkillId>([
  // Each starter card keeps a blue skill too.
  "seekLostSheep", "repairBreaches", "setInArray", "gatherByEating", "tabernacleService", "ramsHorns", "dealtWell", "hideInMountain",
  "keepCattle", "playPipe", "prayAtWell", "rememberJoseph", "savedIsrael", "hearDream", "blessThee", "oneHeart", "dayOfTidings", "pleadWithKing", "proveTenDays", "workOnWall", "fillToBrim", "thyFaith", "sufferedInDream", "sealStone", "aliveAgain", "toldPaul",
  // Each added prophet keeps a blue skill in the tabletop rules.
  "loveFreely", "mountZion", "loveMercy", "strongholdTrouble", "rejoiceLord", "rejoiceSinging", "buildHouse", "healingWings",
  "aQuestion", "abideHouse", "allHerLiving", "almondRod", "almsdeeds", "arise", "armourOfGod", "arrowVolley", "baptism",
  "bearLetter", "beguile", "belovedBrother", "blessedAbove", "blewTrumpet", "braceSpears", "breastplate", "buildWall",
  "castIntoSea", "chosenChariots", "comeAndSee", "comeSee", "comingFromCountry", "convenientDay", "covshield",
  "cutThemselves", "deadDog", "conspired", "departed", "drewHimOut", "ledToPilate", "dweltInHaran", "earHealed", "example", "expound", "decreeWent", "feast", "fewDays", "floatsBySea", "kingsLetters", "tenPieces", "fortifiedCities", "askedSecretly", "goldenSceptre", "wakeSleeper", "figTree",
  "fineLinen", "firstlings", "fledToTent", "fourfold", "fromAChild", "gaveThanks", "giveBasket", "goUpAtOnce",
  "gorgeousRobe", "greatCatch", "greatPossessions", "greaterThanAll", "heardTheBook", "helper", "hereIsWater",
  "hiddenSpoil", "houseForever", "ifThouGo", "imageInBed", "inOrder", "intercede", "judgeThisDay", "keep",
  "keptBackPart", "kingsRing", "layDownNeck", "littleCake", "littleMaid", "lookedBack", "lotFell", "loveOneAnother",
  "makeBricks", "manyBelieved", "mark", "mendNets", "nameIsJohn", "nowPraise", "nurseHim", "offeredMoney", "oneManDie",
  "philipComeSee", "pieceOfSilver", "playTheMen", "pleasedJews", "prayersAlms", "privilyCalled", "quietFaith",
  "railedOn", "rainbow", "ram", "ranInTold", "ranToMeet", "rashOffering", "readTheLaw", "receiveHim", "redeemer",
  "releasedUnto", "restorer", "rideOut", "royalCommand", "scalesFell", "scarletCord", "sevenTimesJordan", "shieldUp",
  "shieldWall", "soldField", "sonOfDavid", "song", "speakLord", "stoleHearts", "strangerLand", "suchATime",
  "swiftToHear", "swordDown", "takeTooMuch", "taunt", "tenthOfAll", "theirFaith", "thirtySilver", "toiledAllNight",
  "trulySonOfGod", "twoPence", "twoTalents", "walkedWithGod", "washedHands", "waterCamels", "watered", "whither",
  "whomTrust", "withYouAlway", "wouldNotGoHome", "writingOnWall", "zealForLord",
  "letThereBeLight", "likeADove", "heraldNews", "angelOfLight", "heavenlyHost", "roaringLion",
]);
/** A skill's kind in the tabletop rules (decides which colour of energy card pays for it). */
/** Faith skills the tabletop rules pay in green instead, because what they do is heal: the loaves feed the whole team. */
const TABLE_GREEN = new Set<SkillId>(["loaves"]);
export const tableKind = (skill: SkillId): "attack" | "guard" | "faith" =>
  TABLE_BLUE.has(skill) ? "faith" : TABLE_GREEN.has(skill) ? "guard" : SKILLS[skill].kind;

const BASE_CHARACTER_SKILLS: Record<BaseCharacterId, SkillId[]> = {
  israelShepherd: ["rodAndStaff", "seekLostSheep"],
  israelCraftsman: ["malletBlow", "repairBreaches"],
  israelWarrior: ["longSpear", "setInArray"],
  mannaGatherer: ["dailyBread", "gatherByEating"],
  levite: ["keepTabernacle", "tabernacleService"],
  hornPriest: ["compassCity", "ramsHorns"],
  gideonWarrior: ["breakPitchers", "trumpetShout"],
  hebrewMidwife: ["savedAlive", "dealtWell"],
  jerichoSpy: ["passGuards", "hideInMountain"],
  jabal: ["pitchTents", "keepCattle"],
  jubal: ["playHarp", "playPipe"],
  abrahamServant: ["mastersGoods", "prayAtWell"],
  cupbearer: ["giveCup", "rememberJoseph"],
  shamgar: ["oxGoad", "savedIsrael"],
  purah: ["strengthenHands", "hearDream"],
  reaper: ["leaveHandfuls", "blessThee"],
  armourBearer: ["followHim", "oneHeart"],
  fourLepers: ["ateAndDrank", "dayOfTidings"],
  baruch: ["writeRoll", "readRoll"],
  ebedMelech: ["drawnUp", "pleadWithKing"],
  danielSteward: ["pulseAndWater", "proveTenDays"],
  wallBuilder: ["weaponInHand", "workOnWall"],
  canaServant: ["drawOut", "fillToBrim"],
  hemWoman: ["touchGarment", "thyFaith"],
  pilateWife: ["nothingToDo", "sufferedInDream"],
  tombGuard: ["watchSet", "sealStone"],
  eutychus: ["breakBread", "aliveAgain"],
  paulNephew: ["heardAmbush", "toldPaul"],
  hosea: ["returnLord", "loveFreely"],
  joel: ["rendHeart", "pourSpirit"],
  amos: ["seekGood", "justiceWaters"],
  obadiah: ["dayLord", "mountZion"],
  micah: ["doJustly", "loveMercy"],
  nahum: ["stormWay", "strongholdTrouble"],
  habakkuk: ["watchAndWait", "rejoiceLord"],
  zephaniah: ["seekMeekness", "rejoiceSinging"],
  haggai: ["considerWays", "buildHouse"],
  zechariahProphet: ["returnToMe", "byMySpirit"],
  malachi: ["returnUntoMe", "healingWings"],

  david: ["sling", "slingStone"],
  samuel: ["rebuke", "heal", "arise"],
  jonathan: ["sword", "covshield"],
  adam: ["till", "keep"],
  cain: ["offering", "mark"],
  abel: ["firstlings", "faithOffering"],
  seth: ["anotherSeed", "callOnLord"],
  noah: ["ark", "rainbow", "greatFlood"],
  abraham: ["stars", "provide"],
  isaac: ["harvest", "ram"],
  jacob: ["wrestle", "ladder"],
  joseph: ["granary", "meantForGood"],
  moses: ["sea", "handsUp"],
  aaron: ["blessing", "breastplate"],
  miriam: ["timbrel", "song"],
  mosesSinai: ["tenWords", "faceShone"],
  joshua: ["courage", "jericho"],
  rahab: ["hideSpies", "scarletCord"],
  deborah: ["upToday", "starsFought"],
  gideon: ["fleece", "torches"],
  samson: ["jawbone", "pillars"],
  ruth: ["glean", "whither"],
  naomi: ["counsel", "restorer"],
  boaz: ["wings", "redeemer"],
  hannah: ["prayer", "hannahSong"],
  saul: ["javelin", "rashOffering"],
  abigail: ["provision", "intercede"],
  solomon: ["wisdom", "templeFire"],
  elijah: ["ravens", "carmel"],
  elisha: ["healWaters", "chariots"],
  jonah: ["castIntoSea", "nineveh"],
  isaiah: ["sendMe", "greatLight"],
  esther: ["fasting", "contrary"],
  daniel: ["stoneCut", "lionsDen"],
  nehemiah: ["buildWall", "swordAndTrowel"],
  zechariah: ["incense", "nameIsJohn"],
  mary: ["handmaid", "magnificat"],
  josephNaz: ["carpenter", "dreamWarning"],
  johnBaptist: ["axe", "baptism"],
  jesus: ["allPower", "peaceBeUnto", "withYouAlway"],
  jesusUR: ["comeOut", "walkOnWater", "loaves"],
  peter: ["greatCatch", "drawSword"],
  andrew: ["comeAndSee", "aLadHere"],
  johnApostle: ["thunder", "loveOneAnother"],
  matthew: ["taxBooth", "feast"],
  jamesZeb: ["mendNets", "boanerges"],
  thomas: ["reachFinger", "myLord"],
  maryMagdalene: ["spices", "seenTheLord"],
  martha: ["serving", "riseAgain"],
  zacchaeus: ["sycamore", "fourfold"],
  maryBethany: ["atHisFeet", "spikenard"],
  lazarus: ["looseHim", "manyBelieved"],
  stephen: ["gracePower", "heavensOpened"],
  philip: ["hereIsWater", "samaria"],
  paul: ["armourOfGod", "swordOfSpirit"],
  barnabas: ["encourage", "soldField"],
  silas: ["midnightHymns", "prisonOpened"],
  timothy: ["example", "stirUpGift"],
  lydia: ["purpleCloth", "abideHouse"],
  priscilla: ["tentmaking", "expound"],
  eli: ["goInPeace", "speakLord"],
  aquila: ["tentRope", "layDownNeck"],
  dorcas: ["garments", "almsdeeds"],
  cornelius: ["centurionCommand", "prayersAlms"],
  apollos: ["mightyScriptures", "watered"],
  phoebe: ["succourer", "bearLetter"],
  luke: ["physician", "inOrder"],
  johnMark: ["departed", "profitable"],
  titus: ["setInOrder", "earnestCare"],
  philemon: ["refreshed", "receiveHim"],
  onesimus: ["nowProfitable", "belovedBrother"],
  nicodemus: ["byNight", "bornAgain"],
  samaritan: ["livingWater", "comeSee"],
  simeon: ["waiting", "nuncDimittis"],
  anna: ["nightAndDay", "gaveThanks"],
  loavesBoy: ["giveBasket", "pebble"],
  judas: ["thirtySilver", "moneyBag"],
  philipApostle: ["philipComeSee", "twoHundredPence"],
  nathanael: ["figTree", "noGuile"],
  jamesAlph: ["quietFaith", "oneOfTwelve"],
  thaddaeus: ["aQuestion", "contendFaith"],
  simonZealot: ["zeal", "swordDown"],
  matthias: ["lotFell", "withEleven"],
  elizabeth: ["leaped", "blessedAmong"],
  mordecai: ["wouldNotBow", "suchATime"],
  sarah: ["laughter", "tooHard"],
  rebekah: ["drinkMyLord", "waterCamels"],
  rachel: ["keepSheep", "fewDays"],
  barak: ["ifThouGo", "downTabor"],
  jael: ["blessedAbove", "tentPeg"],
  josephArimathea: ["wentInBoldly", "fineLinen"],
  ananias: ["brotherSaul", "scalesFell"],
  threeFriends: ["butIfNot", "fourthMan"],
  job: ["lordGave", "turnedCaptivity"],
  enoch: ["walkedWithGod", "saintsCome"],
  melchizedek: ["breadAndWine", "tenthOfAll"],
  caleb: ["goUpAtOnce", "thisMountain"],
  jeremiah: ["almondRod", "fireInBones"],
  ezekiel: ["watchman", "dryBones"],
  ezra: ["preparedHeart", "readTheLaw"],
  nathan: ["thouArtTheMan", "houseForever"],
  hezekiah: ["spreadLetter", "fifteenYears"],
  josiah: ["heardTheBook", "purgeIdols"],
  magi: ["hisStar", "threeGifts"],
  shepherds: ["goodTidings", "gloryHighest"],
  bartimaeus: ["sonOfDavid", "castGarment"],
  centurion: ["speakTheWord", "underAuthority"],
  jairus: ["onlyBelieve", "talithaCumi"],
  simonCyrene: ["bearHisCross", "comingFromCountry"],
  thief: ["rememberMe", "paradise"],
  jamesJust: ["swiftToHear", "faithWorks"],
  mockingThief: ["saveThyself", "railedOn"],
  jesusCross: ["forgiveThem", "commitSpirit"],
  widow: ["twoMites", "allHerLiving"],
  fisherman: ["toiledAllNight", "atThyWord"],
  fourFriends: ["throughTheRoof", "theirFaith"],
  goodSamaritan: ["oilAndWine", "twoPence"],
  pharaoh: ["hardenedHeart", "makeBricks"],
  charioteer: ["chosenChariots", "pursued"],
  jezebel: ["royalCommand", "sealedLetters"],
  baalProphet: ["cutThemselves", "callOnBaal"],
  haman: ["kingsRing", "hamansDecree"],
  delilah: ["pieceOfSilver", "whereinStrength"],
  nebuchadnezzar: ["sevenTimesHotter", "praiseKingOfHeaven"],
  ahab: ["covetVineyard", "humbledHimself"],
  absalom: ["stoleHearts", "fiftyMen"],
  sapphira: ["soldPossession", "keptBackPart"],
  pilate: ["noFault", "washedHands"],
  caiaphas: ["oneManDie", "rentClothes"],
  herod: ["hopedSign", "gorgeousRobe"],
  barabbas: ["insurrection", "releasedUnto"],
  herodias: ["convenientDay", "heldGrudge"],
  romanSoldier: ["shieldWall", "gladius"],
  romanSpearman: ["braceSpears", "pilum"],
  romanArcher: ["aimedShot", "arrowVolley"],
  romanCavalry: ["rideOut", "cavalryCharge"],
  romanCenturion: ["commandCohort", "trulySonOfGod"],
  sennacherib: ["whomTrust", "fencedCities"],
  belshazzar: ["goldenVessels", "writingOnWall"],
  korah: ["takeTooMuch", "strangeCensers"],
  achan: ["hiddenSpoil", "troubleOfAchor"],
  sisera: ["ironChariots", "fledToTent"],
  herodGreat: ["privilyCalled", "exceedingWroth"],
  legionFreed: ["rightMind", "tellHowGreat"],
  prodigal: ["cameToHimself", "bestRobe"],
  ethiopian: ["readingIsaiah", "wentRejoicing"],
  johnPatmos: ["inTheSpirit", "newHeaven"],
  ehud: ["leftHanded", "blewTrumpet"],
  jephthah: ["judgeThisDay", "rashVow"],
  joab: ["playTheMen", "threeDarts"],
  uriah: ["wouldNotGoHome", "hottestBattle"],
  simonMagus: ["sorceries", "offeredMoney"],
  herodAgrippa: ["pleasedJews", "voiceOfGod"],
  cyrus: ["cyrusDecree", "returnVessels"],
  zerubbabel: ["laidFoundation", "notByMight"],
  vashti: ["refusedToCome", "royalFeast"],
  michal: ["letDownWindow", "imageInBed"],
  gehazi: ["ranAfterNaaman", "twoTalents"],
  jehu: ["drivethFuriously", "zealForLord"],
  canaanite: ["lordHelpMe", "crumbs"],
  richRuler: ["keptAllThese", "greatPossessions"],
  cleopas: ["heartsBurn", "breakingBread"],
  malchus: ["lanternsTorches", "earHealed"],
  jailer: ["whatMustIDo", "washedStripes"],
  rhoda: ["forGladness", "ranInTold"],
  noahFamily: ["enteredArk", "fruitful"],
  terah: ["outOfUr", "dweltInHaran"],
  hiramKing: ["cedarTimber", "floatsBySea"],
  hiramSmith: ["jachinBoaz", "moltenSea"],
  artaxerxes: ["kingsLetters", "captainsHorsemen"],
  sanballat: ["mocked", "conspired"],
  jeroboam: ["tenPieces", "goldenCalves"],
  rehoboam: ["scorpions", "fortifiedCities"],
  zedekiah: ["askedSecretly", "fledByNight"],
  darius: ["laboredToDeliver", "madeDecree"],
  ahasuerus: ["goldenSceptre", "kingsSeal"],
  ninevehKing: ["sackclothAshes", "godMayRelent"],
  shipmaster: ["wakeSleeper", "lightenShip"],
  jesusInfant: ["manger", "immanuel"],
  jesusChild: ["fullOfWisdom", "grewTogether"],
  templeTeachers: ["heardAndAsked", "astonished"],
  chiefPriests: ["needWitness", "ledToPilate"],
  augustus: ["census", "decreeWent"],
  galileeWomen: ["stoodAfar", "preparedSpices"],
  zarephath: ["mealNotSpent", "littleCake"],
  shunammite: ["littleChamber", "itIsWell"],
  naaman: ["captainOfHost", "sevenTimesJordan"],
  maid: ["wouldGod", "littleMaid"],
  bathsheba: ["rememberOath", "kingsMother"],
  mephibosheth: ["kingsTable", "deadDog"],
  sheba: ["hardQuestions", "spicesAndGold"],
  leah: ["lookedUpon", "nowPraise"],
  esau: ["cunningHunter", "ranToMeet"],
  hagar: ["godHeard", "wellOpened"],
  lot: ["escapeForLife", "lookedBack"],
  jochebed: ["arkOfBulrushes", "nurseHim"],
  pharaohDaughter: ["hadCompassion", "drewHimOut"],
  jethro: ["shareBurden", "greaterThanAll"],
  zipporah: ["wateredFlock", "strangerLand"],
  loisEunice: ["unfeignedFaith", "fromAChild"],
  balaam: ["donkeySaw", "blessNotCurse"],
  eve: ["mother", "helper"],
  archerP: ["volley"],
  bearerP: ["shieldUp", "bash"],
  goliathP: ["spearThrust", "taunt"],
  serpentP: ["venom", "beguile"],
  father: ["manOfWar", "letThereBeLight", "lordMyShield"],
  holySpirit: ["likeADove", "comforter"],
  gabriel: ["heraldNews", "fearNot"],
  michael: ["whoIsLikeGod", "heavenlyHost"],
  satanDisguised: ["ifThouBeSon", "angelOfLight"],
  satan: ["fieryDarts", "roaringLion"],
};
export const CHARACTER_SKILLS: Record<CharacterId, SkillId[]> = withCopies(BASE_CHARACTER_SKILLS);

/**
 * Scripture cards give 1, 2 or 3 points of their energy, drawn from across the Bible. The big ones wait for their
 * moment: the LORD fighting for you and new strength come from turn 3, and the sword of the Spirit needs Faith in hand.
 */
export const CARDS_V2: Record<CardId, CardDef> = {
  delivered: { id: "delivered", energy: "faith", amount: 1 },
  fightForYou: { id: "fightForYou", energy: "faith", amount: 3, condition: "turn3" },
  allThings: { id: "allThings", energy: "faith", amount: 1 },
  assurance: { id: "assurance", energy: "faith", amount: 2 },
  spiritSword: { id: "spiritSword", energy: "attack", amount: 3, condition: "needFaith" },
  trains: { id: "trains", energy: "attack", amount: 2 },
  stones: { id: "stones", energy: "attack", amount: 1 },
  wings: { id: "wings", energy: "guard", amount: 1 },
  shepherd: { id: "shepherd", energy: "guard", amount: 1 },
  renewed: { id: "renewed", energy: "guard", amount: 3, condition: "turn3" },
  bestrong: { id: "bestrong", energy: "guard", amount: 2 },
  threefoldCord: { id: "threefoldCord", energy: "guard", amount: 1 },
};

/** 15 scripture cards: ✨ Faith 4, 🗡️ Attack 6, 🕊️ Guard 5 — eight +1, four +2, three +3 (about 25 energy in all). */
export const DECK_V2: CardId[] = [
  "delivered", "allThings", "assurance", "fightForYou",
  "stones", "stones", "stones", "trains", "trains", "spiritSword",
  "shepherd", "wings", "threefoldCord", "bestrong", "renewed",
];

export const PHASE1_CYCLE: GoliathActionId[] = ["defy", "spear", "raise", "crush"];
export const PHASE2_CYCLE: GoliathActionId[] = ["swing", "raise", "crush"];
/** The Serpent keeps one cycle; after shedding its skin (half HP) its fang hits harder. */
export const SERPENT_CYCLE: GoliathActionId[] = ["tempt", "fang", "coil", "fang"];
/** The cunning serpent of the first round only tempts and bites; the coil is for the serpent that was cursed. */
export const TEMPTER_CYCLE: GoliathActionId[] = ["tempt", "fang", "fang", "tempt"];
/** Satan in the wilderness: first the man who asks (lure, tempt, accuse), then the demon (darts, devour, accuse). */
/** The three temptations of Matthew 4 (stones to bread, the pinnacle, the kingdoms), then the question that opened them all. */
export const DISGUISE_CYCLE: GoliathActionId[] = ["tempt", "pinnacle", "kingdoms", "lure"];
/**
 * The demon calls his own to the front line, one a turn (Revelation 12:9): the roaring lion that guards him (1 Peter 5:8)
 * and the fiery darts that hit the front line every turn (Ephesians 6:16); between the callings his own darts fall on everyone
 * and he devours.
 */
export const TEMPTATION_CYCLE: GoliathActionId[] = ["summon", "darts", "devour", "summon"];
/** Satan in his true form (the hell level) strikes first and calls his own only once a round. */
export const REVEALED_CYCLE: GoliathActionId[] = ["darts", "devour", "summon", "devour"];
/** The Flood keeps one cycle; from turn prevailTurn every blow is heavier. */
export const FLOOD_CYCLE: GoliathActionId[] = ["rain", "surge", "rise", "deluge"];
/** Pharaoh's chariots keep one cycle; at half HP the wheels come off (Charge weakens). */
export const CHARIOTS_CYCLE: GoliathActionId[] = ["pursue", "charge", "arrows", "charge"];
/** The walls of Jericho mend themselves until they crack at half HP; then the boulders come faster. */
export const WALLS_CYCLE: GoliathActionId[] = ["stones", "arrows", "repair", "boulder"];
export const WALLS_CRACKED_CYCLE: GoliathActionId[] = ["boulder", "stones", "arrows"];
/** The prophets of Baal keep one cycle; in a frenzy (half HP) their Cry drains Faith and Cut hits harder. */
export const BAAL_CYCLE: GoliathActionId[] = ["cry", "leap", "cut", "leap"];
/** The lions keep one cycle; Maul hunts the weakest ally wherever they stand. */
export const LIONS_CYCLE: GoliathActionId[] = ["roar", "pounce", "maul", "pounce"];
/** The presidents keep one cycle: the Decree falls on the front line, Accuse shakes two allies. */
export const PLOT_CYCLE: GoliathActionId[] = ["decree", "accuse", "decree", "decree"];
/** Legion keeps one cycle; once unleashed (half HP) We Are Many hits every ally. */
export const LEGION_CYCLE: GoliathActionId[] = ["many", "chains", "torment", "many"];

/** Actions aimed at one ally (the front line on the v3 board). */
export const SINGLE_TARGET: GoliathActionId[] = ["spear", "crush", "fang", "coil", "tempt", "surge", "charge", "stones", "boulder", "cut", "pounce", "chains", "decree", "lure", "devour"];
/** Actions aimed at several allies at once, and how many. */
export const MULTI_TARGETS: Partial<Record<GoliathActionId, number>> = { defy: RULES_V2.defyTargets, pursue: RULES_V2.pursueTargets, roar: RULES_V2.roarTargets, accuse: RULES_V2.accuseTargets, kingdoms: RULES_V2.accuseTargets, torment: RULES_V2.tormentTargets, many: RULES_V2.manyTargets };
/** Actions that hunt the weakest ally (lowest HP), ignoring the front line. */
export const HUNT_WEAKEST: GoliathActionId[] = ["maul", "pinnacle"];
/** Actions that hit every ally (We Are Many only once Legion is unleashed). */
export const HITS_ALL: GoliathActionId[] = ["swing", "coil", "rain", "deluge", "arrows", "leap", "darts"];
/** Actions that only shake (no damage). */
export const SHAKES: GoliathActionId[] = ["defy", "roar", "torment", "accuse", "kingdoms"];
