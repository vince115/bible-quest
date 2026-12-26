"use client";

import { useContext } from "react";
// Full-size character card face (TCG layout): name/HP, art, skills, passive, weakness/resistance, verse.
// With an illustration the card is full-art; without one it uses an art window with the character's emoji.
import { CHARACTER_ELEMENT, CHARACTER_SKILLS, energyCap, MAX_HP, mpCap, NEVER_FALLS, RULES_V2 as R, SKILLS, STORY, tableKind } from "@/game/v2/data";
import { baseSupportAmount, elementMultiplier } from "@/game/v2/engine";
import type { BaseCharacterId, CharacterId, Element } from "@/game/v2/types";
import { baseCharacter } from "@/game/v2/copies";
import { useT } from "@/game/locale";
import { CardFrame, type Ornament } from "./CardFrame";
import { dropOf, figureOnFace, frameFigure, groundOf, skyStretchOf, type Figure } from "./framing";
import { Foil } from "./HoloCard";
import { CARD_RARITY, RARITY, type Rarity } from "./rarity";
import { ElementIcon } from "./ElementIcon";
import { RarityMark } from "./RarityMark";
import { CardPicture } from "./CardPicture";
import { EnergyIcon } from "./EnergyIcon";
import { PoolModeContext } from "./PoolModeContext";

export const ELEMENTS: Element[] = ["metal", "wood", "water", "fire", "earth", "light", "dark"];
const PORTRAIT: Record<BaseCharacterId, string> = {
israelShepherd: "🐏", israelCraftsman: "🔨", israelWarrior: "🛡️", mannaGatherer: "🍞", levite: "⛺", hornPriest: "📯", gideonWarrior: "🏺", hebrewMidwife: "👶", jerichoSpy: "🕵️",
jabal: "⛺", jubal: "🎵", abrahamServant: "🐪", cupbearer: "🍇", shamgar: "🐂", purah: "🌙", reaper: "🌾", armourBearer: "⚔️", fourLepers: "🍞", baruch: "✒️", ebedMelech: "🪢", danielSteward: "🥬", wallBuilder: "🧱", canaServant: "🏺", hemWoman: "🧵", pilateWife: "💭", tombGuard: "🪨", eutychus: "🕯️", paulNephew: "🏃",
hosea: "🌿", joel: "🌧️", amos: "🐑", obadiah: "⛰️", micah: "🤲", nahum: "🌩️", habakkuk: "🌅", zephaniah: "🕯️", haggai: "🧱", zechariahProphet: "🫒", malachi: "☀️", david: "🪨", samuel: "📜", jonathan: "🤝", adam: "🌳", eve: "🌸", cain: "🌾", abel: "🐑", seth: "🌱", noah: "🌈", abraham: "⭐", isaac: "🪵", jacob: "🪜", joseph: "🌾", moses: "🔥", aaron: "💎", miriam: "🪘", mosesSinai: "📜", joshua: "⚔️", rahab: "🧶", deborah: "🌴", gideon: "🔦", samson: "💪", ruth: "🌾", naomi: "🏠", boaz: "🌾", hannah: "🙏", saul: "👑", abigail: "🧺", solomon: "📜", elijah: "🐦‍⬛", elisha: "🧥", jonah: "🐋", isaiah: "🔥", esther: "👑", daniel: "🦁", nehemiah: "🧱", zechariah: "📝", mary: "🕊️", josephNaz: "🪚", johnBaptist: "🌊", jesus: "✝️", jesusUR: "✝️", peter: "🎣", andrew: "🐟", johnApostle: "⚡", matthew: "🪙", jamesZeb: "⛵", thomas: "✋", maryMagdalene: "🌿", martha: "🍞", zacchaeus: "🌳", maryBethany: "🏺", lazarus: "🪨", stephen: "😇", philip: "📜", paul: "✉️", barnabas: "🤝", silas: "🎶", timothy: "📖", lydia: "🟪", priscilla: "⛺", eli: "🪔", aquila: "🪢", dorcas: "🧵", cornelius: "🛡️", apollos: "📜", phoebe: "✉️", luke: "⚕️", johnMark: "🦁", titus: "🏛️", philemon: "🚪", onesimus: "🎒", nicodemus: "🌙", samaritan: "🏺", simeon: "👶", anna: "🕯️", loavesBoy: "🧺", judas: "💰", philipApostle: "👉", nathanael: "🌳", jamesAlph: "🤲", thaddaeus: "❓", simonZealot: "🔥", matthias: "🎲", elizabeth: "🤰", mordecai: "🚪", sarah: "😄", rebekah: "🏺", rachel: "🐑", barak: "⛰️", jael: "⛺", josephArimathea: "🪨", ananias: "👁️", threeFriends: "🔥", job: "🌾", enoch: "🚶", melchizedek: "🍞", caleb: "⛰️", jeremiah: "🌸", ezekiel: "🦴", ezra: "📜", nathan: "👉", hezekiah: "✉️", josiah: "📖", magi: "⭐", shepherds: "🐑", bartimaeus: "👁️", centurion: "🪖", jairus: "🙏", simonCyrene: "✝️", thief: "🕊️", jamesJust: "👂", mockingThief: "😠", jesusCross: "✝️", widow: "🪙", fisherman: "🎣", fourFriends: "🛏️", goodSamaritan: "🫒", zarephath: "🫓", shunammite: "🛏️", naaman: "🌊", maid: "🧺", bathsheba: "👑", mephibosheth: "🍞", sheba: "💎", leah: "🌾", esau: "🏹", hagar: "💧", lot: "🧂", jochebed: "🧺", pharaohDaughter: "👶", jethro: "⛺", zipporah: "🐑", loisEunice: "📜", balaam: "🫏", legionFreed: "🌊", prodigal: "🏠", ethiopian: "📜", johnPatmos: "🏝️", ehud: "🗡️", jephthah: "🛡️", joab: "⚔️", uriah: "🛡️", cyrus: "📜", zerubbabel: "🧱", vashti: "👑", michal: "🪢", jehu: "🏇", canaanite: "🍞", richRuler: "💎", cleopas: "🔥", malchus: "👂", jailer: "🔑", rhoda: "🚪", noahFamily: "🚢", terah: "🐪", hiramKing: "🪵", hiramSmith: "🔨", artaxerxes: "📜", sanballat: "😏", jesusInfant: "🌟", jesusChild: "🏡", templeTeachers: "🕍", chiefPriests: "📜", augustus: "🏛️", galileeWomen: "🏺", pharaoh: "𓂀", charioteer: "🐎", jezebel: "👑", baalProphet: "🗿", haman: "💍", delilah: "✂️", nebuchadnezzar: "🔥", ahab: "🍇", absalom: "💇", sapphira: "💰", pilate: "⚖️", caiaphas: "🕯️", herod: "𥥻", barabbas: "⛓️", herodias: "🍷", romanSoldier: "🛡️", romanSpearman: "🔱", romanArcher: "🏹", romanCavalry: "🐎", romanCenturion: "⚜️", sennacherib: "🦁", belshazzar: "🍷", korah: "🔥", achan: "🪙", sisera: "🛞", herodGreat: "👑", simonMagus: "💰", herodAgrippa: "🎭", jeroboam: "🐂", rehoboam: "🦂", zedekiah: "🌃", darius: "🦁", ahasuerus: "🪄", ninevehKing: "🧎", shipmaster: "⚓", gehazi: "🧥", archerP: "🏹", bearerP: "🛡️", goliathP: "🗿", serpentP: "🐍", father: "☀️", holySpirit: "🕊️", gabriel: "📯", michael: "⚔️", satanDisguised: "🎭", satan: "😈" };
const CARD_NO: Record<BaseCharacterId, string> = {
israelShepherd: "185", israelCraftsman: "186", israelWarrior: "187", mannaGatherer: "188", levite: "189", hornPriest: "190", gideonWarrior: "191", hebrewMidwife: "192", jerichoSpy: "193",
jabal: "194", jubal: "195", abrahamServant: "196", cupbearer: "197", shamgar: "198", purah: "199", reaper: "200", armourBearer: "201", fourLepers: "202", baruch: "203", ebedMelech: "204", danielSteward: "205", wallBuilder: "206", canaServant: "207", hemWoman: "208", pilateWife: "209", tombGuard: "210", eutychus: "211", paulNephew: "212",
hosea: "174", joel: "175", amos: "176", obadiah: "177", micah: "178", nahum: "179", habakkuk: "180", zephaniah: "181", haggai: "182", zechariahProphet: "183", malachi: "184", david: "001", samuel: "002", jonathan: "003", adam: "004", eve: "005", cain: "006", abel: "007", seth: "153", noah: "008", abraham: "009", isaac: "010", jacob: "011", joseph: "012", moses: "013", aaron: "014", miriam: "015", mosesSinai: "016", joshua: "017", rahab: "018", deborah: "019", gideon: "020", samson: "021", ruth: "022", naomi: "023", boaz: "024", hannah: "025", saul: "026", abigail: "027", solomon: "028", elijah: "029", elisha: "030", jonah: "031", isaiah: "032", esther: "033", daniel: "034", nehemiah: "035", zechariah: "036", mary: "037", josephNaz: "038", johnBaptist: "039", jesus: "040", jesusUR: "041", peter: "042", andrew: "043", johnApostle: "044", matthew: "045", jamesZeb: "046", thomas: "047", maryMagdalene: "048", martha: "049", zacchaeus: "050", maryBethany: "051", lazarus: "052", stephen: "053", philip: "054", paul: "055", barnabas: "056", silas: "057", timothy: "058", lydia: "059", priscilla: "060", eli: "061", aquila: "062", dorcas: "063", cornelius: "064", apollos: "065", phoebe: "066", luke: "067", johnMark: "068", titus: "069", philemon: "070", onesimus: "071", nicodemus: "072", samaritan: "073", simeon: "074", anna: "075", loavesBoy: "076", judas: "077", philipApostle: "078", nathanael: "079", jamesAlph: "080", thaddaeus: "081", simonZealot: "082", matthias: "083", elizabeth: "084", mordecai: "085", sarah: "086", rebekah: "087", rachel: "088", barak: "089", jael: "090", josephArimathea: "091", ananias: "092", threeFriends: "093", job: "094", enoch: "095", melchizedek: "096", caleb: "097", jeremiah: "098", ezekiel: "099", ezra: "100", nathan: "101", hezekiah: "102", josiah: "103", magi: "104", shepherds: "105", bartimaeus: "106", centurion: "107", jairus: "108", simonCyrene: "109", thief: "110", jamesJust: "111", jesusCross: "112", widow: "113", fisherman: "114", fourFriends: "115", goodSamaritan: "116", zarephath: "117", shunammite: "118", naaman: "119", maid: "120", bathsheba: "121", mephibosheth: "122", sheba: "123", leah: "124", esau: "125", hagar: "126", lot: "127", jochebed: "128", pharaohDaughter: "129", jethro: "130", zipporah: "131", loisEunice: "132", balaam: "133", legionFreed: "134", prodigal: "135", ethiopian: "136", johnPatmos: "137", ehud: "138", jephthah: "139", joab: "140", uriah: "141", cyrus: "142", zerubbabel: "143", vashti: "144", michal: "145", jehu: "146", canaanite: "147", richRuler: "148", cleopas: "149", malchus: "150", jailer: "151", rhoda: "152", noahFamily: "160", terah: "161", hiramKing: "162", hiramSmith: "163", artaxerxes: "164", jesusInfant: "165", jesusChild: "166", templeTeachers: "167", augustus: "168", galileeWomen: "169", darius: "170", ahasuerus: "171", ninevehKing: "172", shipmaster: "173", archerP: "E03", bearerP: "E02", goliathP: "E01", serpentP: "E04", mockingThief: "E05", pharaoh: "E06", charioteer: "E07", jezebel: "E08", baalProphet: "E09", haman: "E10", delilah: "E11", nebuchadnezzar: "E12", ahab: "E13", absalom: "E14", sapphira: "E15", pilate: "E16", caiaphas: "E17", herod: "E18", barabbas: "E19", herodias: "E20", romanSoldier: "E21", romanSpearman: "E22", romanArcher: "E23", romanCavalry: "E24", romanCenturion: "E25", sennacherib: "E26", belshazzar: "E27", korah: "E28", achan: "E29", sisera: "E30", herodGreat: "E31", simonMagus: "E32", herodAgrippa: "E33", gehazi: "E34", sanballat: "E35", chiefPriests: "E36", jeroboam: "E37", rehoboam: "E38", zedekiah: "E39", father: "154", holySpirit: "155", gabriel: "156", michael: "157", satanDisguised: "158", satan: "159" };
/** Card illustrations in /public/cards and where the figure stands in each (see framing.ts). */
const ART: Partial<Record<BaseCharacterId, { src: string; figure: Figure }>> = {
  // The starter cards: the face near a crossing of the thirds. A smaller size keeps a spear or horn clear of the header, and shows more of the two who crouch.
  israelShepherd: { src: "/cards/israelShepherd-square.jpg", figure: { cx: 0.505, head: 0.163, feet: 0.947, focus: { x: 0.5, y: 0.215 } } },
  israelCraftsman: { src: "/cards/israelCraftsman-square.jpg", figure: { cx: 0.465, head: 0.093, feet: 0.957, focus: { x: 0.49, y: 0.145 } } },
  israelWarrior: { src: "/cards/israelWarrior-square.jpg", figure: { cx: 0.49, head: 0.135, feet: 0.957, size: 0.9, focus: { x: 0.51, y: 0.18, at: 0.42 } } },
  mannaGatherer: { src: "/cards/mannaGatherer-square.jpg", figure: { cx: 0.5, head: 0.179, feet: 0.83, size: 0.55, focus: { x: 0.46, y: 0.3, at: 0.38 } } },
  levite: { src: "/cards/levite-square.jpg", figure: { cx: 0.48, head: 0.107, feet: 0.952, focus: { x: 0.495, y: 0.155 } } },
  hornPriest: { src: "/cards/hornPriest-square.jpg", figure: { cx: 0.43, head: 0.16, feet: 0.933, size: 0.88, focus: { x: 0.42, y: 0.205 } } },
  gideonWarrior: { src: "/cards/gideonWarrior-square.jpg", figure: { cx: 0.485, head: 0.137, feet: 0.938, focus: { x: 0.485, y: 0.19 } } },
  hebrewMidwife: { src: "/cards/hebrewMidwife-square.jpg", figure: { cx: 0.485, head: 0.096, feet: 0.957, focus: { x: 0.51, y: 0.17 } } },
  jerichoSpy: { src: "/cards/jerichoSpy-square.jpg", figure: { cx: 0.36, head: 0.207, feet: 0.855, size: 0.75, focus: { x: 0.42, y: 0.28 } } },
  jabal: { src: "/cards/jabal-square.jpg", figure: { cx: 0.47, head: 0.073, feet: 0.935, focus: { x: 0.478, y: 0.122 } } },
  jubal: { src: "/cards/jubal-square.jpg", figure: { cx: 0.44, head: 0.065, feet: 0.957, focus: { x: 0.464, y: 0.115 } } },
  abrahamServant: { src: "/cards/abrahamServant-square.jpg", figure: { cx: 0.435, head: 0.08, feet: 0.942, focus: { x: 0.47, y: 0.127 } } },
  cupbearer: { src: "/cards/cupbearer-square.jpg", figure: { cx: 0.455, head: 0.088, feet: 0.967, focus: { x: 0.474, y: 0.132, at: 0.37 } } },
  shamgar: { src: "/cards/shamgar-square.jpg", figure: { cx: 0.49, head: 0.066, feet: 0.923, focus: { x: 0.522, y: 0.115 } } },
  purah: { src: "/cards/purah-square.jpg", figure: { cx: 0.39, head: 0.095, feet: 0.887, focus: { x: 0.43, y: 0.156 } } },
  reaper: { src: "/cards/reaper-square.jpg", figure: { cx: 0.41, head: 0.069, feet: 0.945, focus: { x: 0.42, y: 0.122, at: 0.38 } } },
  armourBearer: { src: "/cards/armourBearer-square.jpg", figure: { cx: 0.435, head: 0.083, feet: 0.965, focus: { x: 0.459, y: 0.141, at: 0.36 } } },
  fourLepers: { src: "/cards/fourLepers-square.jpg", figure: { cx: 0.38, head: 0.091, feet: 0.952, focus: { x: 0.42, y: 0.146, at: 0.42 } } },
  baruch: { src: "/cards/baruch-square.jpg", figure: { cx: 0.47, head: 0.078, feet: 0.957, focus: { x: 0.503, y: 0.127 } } },
  ebedMelech: { src: "/cards/ebedMelech-square.jpg", figure: { cx: 0.46, head: 0.059, feet: 0.967, focus: { x: 0.493, y: 0.109, at: 0.4 } } },
  danielSteward: { src: "/cards/danielSteward-square.jpg", figure: { cx: 0.445, head: 0.076, feet: 0.957, focus: { x: 0.46, y: 0.14 } } },
  wallBuilder: { src: "/cards/wallBuilder-square.jpg", figure: { cx: 0.49, head: 0.08, feet: 0.964, focus: { x: 0.513, y: 0.137, at: 0.37 } } },
  canaServant: { src: "/cards/canaServant-square.jpg", figure: { cx: 0.455, head: 0.078, feet: 0.957, focus: { x: 0.445, y: 0.134 } } },
  hemWoman: { src: "/cards/hemWoman-square.jpg", figure: { cx: 0.42, head: 0.081, feet: 0.955, focus: { x: 0.444, y: 0.132 } } },
  pilateWife: { src: "/cards/pilateWife-square.jpg", figure: { cx: 0.43, head: 0.081, feet: 0.952, focus: { x: 0.469, y: 0.129 } } },
  tombGuard: { src: "/cards/tombGuard-square.jpg", figure: { cx: 0.365, head: 0.13, feet: 0.923, focus: { x: 0.4, y: 0.18, at: 0.37 } } },
  eutychus: { src: "/cards/eutychus-square.jpg", figure: { cx: 0.4, head: 0.098, feet: 0.952, focus: { x: 0.41, y: 0.154 } } },
  paulNephew: { src: "/cards/paulNephew-square.jpg", figure: { cx: 0.445, head: 0.086, feet: 0.928, focus: { x: 0.478, y: 0.146 } } },
  hosea: { src: "/cards/hosea.jpg", figure: { cx: 0.5, head: 0.12, feet: 0.97 } },
  joel: { src: "/cards/joel.jpg", figure: { cx: 0.5, head: 0.11, feet: 0.92 } },
  amos: { src: "/cards/amos.jpg", figure: { cx: 0.5, head: 0.09, feet: 0.95 } },
  obadiah: { src: "/cards/obadiah.jpg", figure: { cx: 0.5, head: 0.105, feet: 0.92 } },
  micah: { src: "/cards/micah.jpg", figure: { cx: 0.5, head: 0.12, feet: 0.95 } },
  nahum: { src: "/cards/nahum.jpg", figure: { cx: 0.5, head: 0.11, feet: 0.94 } },
  habakkuk: { src: "/cards/habakkuk.jpg", figure: { cx: 0.5, head: 0.15, feet: 0.9 } },
  zephaniah: { src: "/cards/zephaniah.jpg", figure: { cx: 0.5, head: 0.12, feet: 0.94 } },
  haggai: { src: "/cards/haggai.jpg", figure: { cx: 0.5, head: 0.105, feet: 0.95 } },
  zechariahProphet: { src: "/cards/zechariahProphet.jpg", figure: { cx: 0.5, head: 0.145, feet: 0.94 } },
  malachi: { src: "/cards/malachi.jpg", figure: { cx: 0.5, head: 0.09, feet: 0.95 } },
  david: { src: "/cards/david.jpg", figure: { cx: 0.49, head: 0.19, feet: 0.952 } },
  samuel: { src: "/cards/samuel.jpg", figure: { cx: 0.435, head: 0.112, feet: 0.952 } },
  jonathan: { src: "/cards/jonathan.jpg", figure: { cx: 0.37, head: 0.161, feet: 0.947 } },
  adam: { src: "/cards/adam.jpg", figure: { cx: 0.43, head: 0.223, feet: 0.963 } },
  abel: { src: "/cards/abel.jpg", figure: { cx: 0.49, head: 0.112, feet: 0.952 } },
  seth: { src: "/cards/seth.jpg", figure: { cx: 0.48, head: 0.115, feet: 0.958 } },
  abraham: { src: "/cards/abraham.jpg", figure: { cx: 0.49, head: 0.13, feet: 0.94 } },
  miriam: { src: "/cards/miriam.jpg", figure: { cx: 0.48, head: 0.112, feet: 0.952 } },
  matthias: { src: "/cards/matthias.jpg", figure: { cx: 0.51, head: 0.132, feet: 0.962 } },
  elizabeth: { src: "/cards/elizabeth.jpg", figure: { cx: 0.47, head: 0.13, feet: 0.975 } },
  mordecai: { src: "/cards/mordecai.jpg", figure: { cx: 0.45, head: 0.164, feet: 0.965 } },
  sarah: { src: "/cards/sarah.jpg", figure: { cx: 0.47, head: 0.128, feet: 0.97 } },
  rebekah: { src: "/cards/rebekah.jpg", figure: { cx: 0.48, head: 0.16, feet: 0.962 } },
  rachel: { src: "/cards/rachel.jpg", figure: { cx: 0.47, head: 0.175, feet: 0.965 } },
  barak: { src: "/cards/barak.jpg", figure: { cx: 0.46, head: 0.176, feet: 0.96 } },
  jael: { src: "/cards/jael.jpg", figure: { cx: 0.5, head: 0.14, feet: 0.955 } },
  josephArimathea: { src: "/cards/josephArimathea.jpg", figure: { cx: 0.49, head: 0.12, feet: 0.965 } },
  ananias: { src: "/cards/ananias.jpg", figure: { cx: 0.5, head: 0.15, feet: 0.965 } },
  charioteer: { src: "/cards/charioteer.jpg", figure: { cx: 0.44, head: 0.105, feet: 0.94 } },
  jezebel: { src: "/cards/jezebel.jpg", figure: { cx: 0.47, head: 0.09, feet: 0.955, lower: true } },
  baalProphet: { src: "/cards/baalProphet.jpg", figure: { cx: 0.42, head: 0.11, feet: 0.965 } },
  ahab: { src: "/cards/ahab.jpg", figure: { cx: 0.48, head: 0.08, feet: 0.95, lower: true } },
  nebuchadnezzar: { src: "/cards/nebuchadnezzar.jpg", figure: { cx: 0.45, head: 0.165, feet: 0.955 } },
  delilah: { src: "/cards/delilah.jpg", figure: { cx: 0.45, head: 0.11, feet: 0.965 } },
  haman: { src: "/cards/haman.jpg", figure: { cx: 0.5, head: 0.09, feet: 0.96, lower: true } },
  pharaoh: { src: "/cards/pharaoh.jpg", figure: { cx: 0.5, head: 0.175, feet: 0.965 } },
  naaman: { src: "/cards/naaman.jpg", figure: { cx: 0.49, head: 0.085, feet: 0.955, lower: true } },
  maid: { src: "/cards/maid.jpg", figure: { cx: 0.49, head: 0.14, feet: 0.95 } },
  balaam: { src: "/cards/balaam.jpg", figure: { cx: 0.5, head: 0.15, feet: 0.93, size: 0.82 } },
  loisEunice: { src: "/cards/loisEunice.jpg", figure: { cx: 0.48, head: 0.15, feet: 0.95, size: 0.85 } },
  zipporah: { src: "/cards/zipporah.jpg", figure: { cx: 0.45, head: 0.17, feet: 0.95 } },
  jethro: { src: "/cards/jethro.jpg", figure: { cx: 0.48, head: 0.165, feet: 0.955 } },
  pharaohDaughter: { src: "/cards/pharaohDaughter.jpg", figure: { cx: 0.46, head: 0.14, feet: 0.95 } },
  jochebed: { src: "/cards/jochebed.jpg", figure: { cx: 0.53, head: 0.13, feet: 0.95 } },
  lot: { src: "/cards/lot.jpg", figure: { cx: 0.44, head: 0.19, feet: 0.94, size: 0.88 } },
  hagar: { src: "/cards/hagar.jpg", figure: { cx: 0.47, head: 0.17, feet: 0.94, size: 0.85 } },
  esau: { src: "/cards/esau.jpg", figure: { cx: 0.48, head: 0.135, feet: 0.94 } },
  leah: { src: "/cards/leah.jpg", figure: { cx: 0.48, head: 0.15, feet: 0.94 } },
  sheba: { src: "/cards/sheba.jpg", figure: { cx: 0.48, head: 0.09, feet: 0.955 } },
  mephibosheth: { src: "/cards/mephibosheth.jpg", figure: { cx: 0.46, head: 0.14, feet: 0.95 } },
  uriah: { src: "/cards/uriah.jpg", figure: { cx: 0.45, head: 0.156, feet: 0.952 } },
  bathsheba: { src: "/cards/bathsheba.jpg", figure: { cx: 0.48, head: 0.09, feet: 0.96, lower: true } },
  korah: { src: "/cards/korah.jpg", figure: { cx: 0.5, head: 0.155, feet: 0.955 } },
  achan: { src: "/cards/achan.jpg", figure: { cx: 0.5, head: 0.12, feet: 0.955 } },
  sisera: { src: "/cards/sisera.jpg", figure: { cx: 0.47, head: 0.135, feet: 0.95 } },
  herodGreat: { src: "/cards/herodGreat.jpg", figure: { cx: 0.5, head: 0.145, feet: 0.955 } },
  simonMagus: { src: "/cards/simonMagus.jpg", figure: { cx: 0.47, head: 0.117, feet: 0.967 } },
  herodAgrippa: { src: "/cards/herodAgrippa.jpg", figure: { cx: 0.47, head: 0.103, feet: 0.967 } },
  belshazzar: { src: "/cards/belshazzar.jpg", figure: { cx: 0.47, head: 0.11, feet: 0.955 } },
  sennacherib: { src: "/cards/sennacherib.jpg", figure: { cx: 0.47, head: 0.14, feet: 0.955 } },
  romanCenturion: { src: "/cards/romanCenturion-cross.jpg", figure: { cx: 0.42, head: 0.09, feet: 0.95 } },
  romanCavalry: { src: "/cards/romanCavalry.jpg", figure: { cx: 0.5, head: 0.13, feet: 0.94, size: 0.85 } },
  romanArcher: { src: "/cards/romanArcher.jpg", figure: { cx: 0.5, head: 0.17, feet: 0.965 } },
  romanSpearman: { src: "/cards/romanSpearman.jpg", figure: { cx: 0.48, head: 0.155, feet: 0.94 } },
  romanSoldier: { src: "/cards/romanSoldier.jpg", figure: { cx: 0.45, head: 0.18, feet: 0.95 } },
  herodias: { src: "/cards/herodias.jpg", figure: { cx: 0.5, head: 0.1, feet: 0.955 } },
  barabbas: { src: "/cards/barabbas.jpg", figure: { cx: 0.48, head: 0.14, feet: 0.965 } },
  herod: { src: "/cards/herod.jpg", figure: { cx: 0.48, head: 0.11, feet: 0.965 } },
  caiaphas: { src: "/cards/caiaphas.jpg", figure: { cx: 0.5, head: 0.14, feet: 0.94 } },
  pilate: { src: "/cards/pilate.jpg", figure: { cx: 0.5, head: 0.13, feet: 0.955 } },
  sapphira: { src: "/cards/sapphira.jpg", figure: { cx: 0.47, head: 0.17, feet: 0.95, size: 0.88 } },
  absalom: { src: "/cards/absalom.jpg", figure: { cx: 0.49, head: 0.095, feet: 0.955 } },
  shunammite: { src: "/cards/shunammite.jpg", figure: { cx: 0.47, head: 0.1, feet: 0.965 } },
  zarephath: { src: "/cards/zarephath.jpg", figure: { cx: 0.48, head: 0.1, feet: 0.965 } },
  canaanite: { src: "/cards/canaanite.jpg", figure: { cx: 0.48, head: 0.122, feet: 0.972 } },
  richRuler: { src: "/cards/richRuler.jpg", figure: { cx: 0.45, head: 0.156, feet: 0.972 } },
  cleopas: { src: "/cards/cleopas.jpg", figure: { cx: 0.42, head: 0.103, feet: 0.962 } },
  malchus: { src: "/cards/malchus.jpg", figure: { cx: 0.45, head: 0.088, feet: 0.962, lower: true } },
  jailer: { src: "/cards/jailer.jpg", figure: { cx: 0.47, head: 0.122, feet: 0.962 } },
  rhoda: { src: "/cards/rhoda.jpg", figure: { cx: 0.55, head: 0.161, feet: 0.952 } },
  noahFamily: { src: "/cards/noahFamily.jpg", figure: { cx: 0.5, head: 0.145, feet: 0.915, size: 0.8, gaze: "center" } },
  terah: { src: "/cards/terah.jpg", figure: { cx: 0.42, head: 0.047, feet: 0.965, lower: true } },
  hiramKing: { src: "/cards/hiramKing.jpg", figure: { cx: 0.32, head: 0.103, feet: 0.952 } },
  hiramSmith: { src: "/cards/hiramSmith.jpg", figure: { cx: 0.44, head: 0.034, feet: 0.957, focus: { x: 0.487, y: 0.125, at: 0.38 } } },
  artaxerxes: { src: "/cards/artaxerxes.jpg", figure: { cx: 0.47, head: 0.066, feet: 0.952, gaze: "center", lower: true } },
  sanballat: { src: "/cards/sanballat.jpg", figure: { cx: 0.35, head: 0.096, feet: 0.967 } },
  jeroboam: { src: "/cards/jeroboam.jpg", figure: { cx: 0.46, head: 0.11, feet: 0.965 } },
  rehoboam: { src: "/cards/rehoboam.jpg", figure: { cx: 0.36, head: 0.105, feet: 0.965 } },
  zedekiah: { src: "/cards/zedekiah.jpg", figure: { cx: 0.47, head: 0.135, feet: 0.965 } },
  darius: { src: "/cards/darius.jpg", figure: { cx: 0.4, head: 0.115, feet: 0.94 } },
  ahasuerus: { src: "/cards/ahasuerus.jpg", figure: { cx: 0.41, head: 0.115, feet: 0.935 } },
  ninevehKing: { src: "/cards/ninevehKing.jpg", figure: { cx: 0.42, head: 0.18, feet: 0.955, gaze: "center" } },
  shipmaster: { src: "/cards/shipmaster.jpg", figure: { cx: 0.47, head: 0.135, feet: 0.955 } },
  jesusInfant: { src: "/cards/jesusInfant.jpg", figure: { cx: 0.47, head: 0.2, feet: 0.93, gaze: "center" } },
  jesusChild: { src: "/cards/jesusChild.jpg", figure: { cx: 0.49, head: 0.06, feet: 0.962, size: 0.9, lower: true } },
  templeTeachers: { src: "/cards/templeTeachers.jpg", figure: { cx: 0.5, head: 0.115, feet: 0.94, size: 0.8, gaze: "center" } },
  chiefPriests: { src: "/cards/chiefPriests.jpg", figure: { cx: 0.5, head: 0.17, feet: 0.94, size: 0.8, gaze: "center" } },
  augustus: { src: "/cards/augustus.jpg", figure: { cx: 0.47, head: 0.083, feet: 0.942, gaze: "left", lower: true } },
  galileeWomen: { src: "/cards/galileeWomen.jpg", figure: { cx: 0.57, head: 0.175, feet: 0.9, size: 0.8, gaze: "center" } },
  legionFreed: { src: "/cards/legionFreed.jpg", figure: { cx: 0.52, head: 0.18, feet: 0.965 } },
  prodigal: { src: "/cards/prodigal.jpg", figure: { cx: 0.42, head: 0.145, feet: 0.94 } },
  ethiopian: { src: "/cards/ethiopian.jpg", figure: { cx: 0.42, head: 0.15, feet: 0.96 } },
  johnPatmos: { src: "/cards/johnPatmos.jpg", figure: { cx: 0.47, head: 0.14, feet: 0.955 } },
  goodSamaritan: { src: "/cards/goodSamaritan.jpg", figure: { cx: 0.52, head: 0.13, feet: 0.96 } },
  fourFriends: { src: "/cards/fourFriends.jpg", figure: { cx: 0.444, head: 0.11, feet: 0.95, size: 0.88 } },
  fisherman: { src: "/cards/fisherman.jpg", figure: { cx: 0.5, head: 0.13, feet: 0.965 } },
  widow: { src: "/cards/widow.jpg", figure: { cx: 0.47, head: 0.11, feet: 0.975 } },
  jesusCross: { src: "/cards/jesusCross.jpg", figure: { cx: 0.444, head: 0.145, feet: 0.88, size: 0.77 } },
  mockingThief: { src: "/cards/mockingThief.jpg", figure: { cx: 0.444, head: 0.15, feet: 0.9, size: 0.79 } },
  jamesJust: { src: "/cards/jamesJust.jpg", figure: { cx: 0.49, head: 0.105, feet: 0.965 } },
  thief: { src: "/cards/thief.jpg", figure: { cx: 0.444, head: 0.17, feet: 0.92, size: 0.79 } },
  simonCyrene: { src: "/cards/simonCyrene.jpg", figure: { cx: 0.49, head: 0.18, feet: 0.95 } },
  jairus: { src: "/cards/jairus.jpg", figure: { cx: 0.48, head: 0.14, feet: 0.975 } },
  centurion: { src: "/cards/centurion.jpg", figure: { cx: 0.5, head: 0.145, feet: 0.965 } },
  bartimaeus: { src: "/cards/bartimaeus.jpg", figure: { cx: 0.5, head: 0.135, feet: 0.95 } },
  shepherds: { src: "/cards/shepherds.jpg", figure: { cx: 0.4, head: 0.21, feet: 0.86, size: 0.69 } },
  magi: { src: "/cards/magi.jpg", figure: { cx: 0.444, head: 0.21, feet: 0.92, size: 0.75 } },
  josiah: { src: "/cards/josiah.jpg", figure: { cx: 0.45, head: 0.13, feet: 0.97 } },
  hezekiah: { src: "/cards/hezekiah.jpg", figure: { cx: 0.48, head: 0.175, feet: 0.965 } },
  nathan: { src: "/cards/nathan.jpg", figure: { cx: 0.47, head: 0.15, feet: 0.955 } },
  zerubbabel: { src: "/cards/zerubbabel.jpg", figure: { cx: 0.43, head: 0.161, feet: 0.943 } },
  vashti: { src: "/cards/vashti.jpg", figure: { cx: 0.48, head: 0.117, feet: 0.975 } },
  cyrus: { src: "/cards/cyrus.jpg", figure: { cx: 0.47, head: 0.127, feet: 0.962 } },
  ezra: { src: "/cards/ezra.jpg", figure: { cx: 0.46, head: 0.195, feet: 0.965 } },
  ezekiel: { src: "/cards/ezekiel.jpg", figure: { cx: 0.4, head: 0.19, feet: 0.955 } },
  jeremiah: { src: "/cards/jeremiah.jpg", figure: { cx: 0.47, head: 0.13, feet: 0.95 } },
  caleb: { src: "/cards/caleb.jpg", figure: { cx: 0.45, head: 0.19, feet: 0.96 } },
  melchizedek: { src: "/cards/melchizedek.jpg", figure: { cx: 0.5, head: 0.12, feet: 0.97 } },
  enoch: { src: "/cards/enoch.jpg", figure: { cx: 0.5, head: 0.18, feet: 0.95 } },
  job: { src: "/cards/job.jpg", figure: { cx: 0.43, head: 0.15, feet: 0.965 } },
  threeFriends: { src: "/cards/threeFriends.jpg", figure: { cx: 0.5, head: 0.19, feet: 0.89, size: 0.74 } },
  simonZealot: { src: "/cards/simon-zealot.jpg", figure: { cx: 0.47, head: 0.137, feet: 0.962 } },
  thaddaeus: { src: "/cards/thaddaeus.jpg", figure: { cx: 0.5, head: 0.122, feet: 0.957 } },
  jamesAlph: { src: "/cards/james-alphaeus.jpg", figure: { cx: 0.49, head: 0.183, feet: 0.962 } },
  nathanael: { src: "/cards/nathanael.jpg", figure: { cx: 0.5, head: 0.122, feet: 0.962, gaze: "right" } },
  philipApostle: { src: "/cards/philip-apostle.jpg", figure: { cx: 0.48, head: 0.137, feet: 0.967 } },
  judas: { src: "/cards/judas.jpg", figure: { cx: 0.49, head: 0.122, feet: 0.967 } },
  loavesBoy: { src: "/cards/loaves-boy.jpg", figure: { cx: 0.5, head: 0.2, feet: 0.962, size: 0.85 } },
  anna: { src: "/cards/anna.jpg", figure: { cx: 0.48, head: 0.156, feet: 0.967 } },
  simeon: { src: "/cards/simeon.jpg", figure: { cx: 0.48, head: 0.164, feet: 0.967 } },
  samaritan: { src: "/cards/samaritan.jpg", figure: { cx: 0.48, head: 0.164, feet: 0.967 } },
  nicodemus: { src: "/cards/nicodemus.jpg", figure: { cx: 0.47, head: 0.164, feet: 0.962 } },
  onesimus: { src: "/cards/onesimus.jpg", figure: { cx: 0.5, head: 0.212, feet: 0.967 } },
  philemon: { src: "/cards/philemon.jpg", figure: { cx: 0.52, head: 0.141, feet: 0.967 } },
  titus: { src: "/cards/titus.jpg", figure: { cx: 0.45, head: 0.156, feet: 0.962 } },
  johnMark: { src: "/cards/john-mark.jpg", figure: { cx: 0.46, head: 0.195, feet: 0.957 } },
  luke: { src: "/cards/luke.jpg", figure: { cx: 0.47, head: 0.146, feet: 0.957 } },
  phoebe: { src: "/cards/phoebe.jpg", figure: { cx: 0.45, head: 0.164, feet: 0.967 } },
  apollos: { src: "/cards/apollos-v2.jpg", figure: { cx: 0.47, head: 0.04, feet: 0.98, lower: true } },
  cornelius: { src: "/cards/cornelius.jpg", figure: { cx: 0.47, head: 0.156, feet: 0.967 } },
  dorcas: { src: "/cards/dorcas.jpg", figure: { cx: 0.5, head: 0.168, feet: 0.977 } },
  aquila: { src: "/cards/aquila.jpg", figure: { cx: 0.5, head: 0.186, feet: 0.977 } },
  eli: { src: "/cards/eli.jpg", figure: { cx: 0.445, head: 0.28, feet: 0.978, size: 0.8 } },
  priscilla: { src: "/cards/priscilla.jpg", figure: { cx: 0.5, head: 0.151, feet: 0.972 } },
  lydia: { src: "/cards/lydia.jpg", figure: { cx: 0.49, head: 0.19, feet: 0.98 } },
  timothy: { src: "/cards/timothy.jpg", figure: { cx: 0.46, head: 0.151, feet: 0.972 } },
  silas: { src: "/cards/silas.jpg", figure: { cx: 0.47, head: 0.18, feet: 0.977 } },
  barnabas: { src: "/cards/barnabas.jpg", figure: { cx: 0.49, head: 0.132, feet: 0.967 } },
  paul: { src: "/cards/paul-v2.jpg", figure: { cx: 0.5, head: 0.15, feet: 0.965 } },
  philip: { src: "/cards/philip.jpg", figure: { cx: 0.49, head: 0.168, feet: 0.977 } },
  stephen: { src: "/cards/stephen.jpg", figure: { cx: 0.5, head: 0.142, feet: 0.962 } },
  lazarus: { src: "/cards/lazarus.jpg", figure: { cx: 0.5, head: 0.151, feet: 0.967 } },
  maryBethany: { src: "/cards/mary-bethany.jpg", figure: { cx: 0.48, head: 0.174, feet: 0.977 } },
  zacchaeus: { src: "/cards/zacchaeus.jpg", figure: { cx: 0.52, head: 0.22, feet: 0.957 } },
  martha: { src: "/cards/martha.jpg", figure: { cx: 0.46, head: 0.18, feet: 0.98 } },
  maryMagdalene: { src: "/cards/mary-magdalene.jpg", figure: { cx: 0.5, head: 0.2, feet: 0.967 } },
  thomas: { src: "/cards/thomas.jpg", figure: { cx: 0.48, head: 0.156, feet: 0.962 } },
  jamesZeb: { src: "/cards/james-zebedee.jpg", figure: { cx: 0.48, head: 0.161, feet: 0.972 } },
  matthew: { src: "/cards/matthew.jpg", figure: { cx: 0.5, head: 0.19, feet: 0.962 } },
  johnApostle: { src: "/cards/john-apostle.jpg", figure: { cx: 0.51, head: 0.171, feet: 0.972 } },
  andrew: { src: "/cards/andrew.jpg", figure: { cx: 0.5, head: 0.18, feet: 0.952 } },
  peter: { src: "/cards/peter.jpg", figure: { cx: 0.52, head: 0.164, feet: 0.977 } },
  jesus: { src: "/cards/jesus-risen.jpg", figure: { cx: 0.5, head: 0.11, feet: 0.965 } },
  jesusUR: { src: "/cards/jesus-ur.jpg", figure: { cx: 0.49, head: 0.145, feet: 0.972 } },
  johnBaptist: { src: "/cards/john-baptist.jpg", figure: { cx: 0.48, head: 0.164, feet: 0.962 } },
  josephNaz: { src: "/cards/joseph-nazareth.jpg", figure: { cx: 0.47, head: 0.193, feet: 0.972 } },
  mary: { src: "/cards/mary.jpg", figure: { cx: 0.46, head: 0.164, feet: 0.967 } },
  zechariah: { src: "/cards/zechariah.jpg", figure: { cx: 0.49, head: 0.164, feet: 0.977 } },
  nehemiah: { src: "/cards/nehemiah.jpg", figure: { cx: 0.4, head: 0.117, feet: 0.967 } },
  daniel: { src: "/cards/daniel.jpg", figure: { cx: 0.49, head: 0.174, feet: 0.952 } },
  esther: { src: "/cards/esther.jpg", figure: { cx: 0.48, head: 0.137, feet: 0.962 } },
  isaiah: { src: "/cards/isaiah.jpg", figure: { cx: 0.45, head: 0.18, feet: 0.962 } },
  jonah: { src: "/cards/jonah.jpg", figure: { cx: 0.44, head: 0.161, feet: 0.957 } },
  michal: { src: "/cards/michal.jpg", figure: { cx: 0.43, head: 0.147, feet: 0.967 } },
  gehazi: { src: "/cards/gehazi.jpg", figure: { cx: 0.48, head: 0.122, feet: 0.962 } },
  jehu: { src: "/cards/jehu.jpg", figure: { cx: 0.46, head: 0.112, feet: 0.952 } },
  elisha: { src: "/cards/elisha.jpg", figure: { cx: 0.49, head: 0.195, feet: 0.967 } },
  elijah: { src: "/cards/elijah.jpg", figure: { cx: 0.42, head: 0.174, feet: 0.962 } },
  solomon: { src: "/cards/solomon.jpg", figure: { cx: 0.49, head: 0.151, feet: 0.962 } },
  joab: { src: "/cards/joab.jpg", figure: { cx: 0.5, head: 0.137, feet: 0.97 } },
  abigail: { src: "/cards/abigail.jpg", figure: { cx: 0.47, head: 0.148, feet: 0.972 } },
  saul: { src: "/cards/saul.jpg", figure: { cx: 0.5, head: 0.137, feet: 0.957 } },
  hannah: { src: "/cards/hannah.jpg", figure: { cx: 0.45, head: 0.156, feet: 0.967 } },
  boaz: { src: "/cards/boaz.jpg", figure: { cx: 0.48, head: 0.137, feet: 0.962 } },
  naomi: { src: "/cards/naomi.jpg", figure: { cx: 0.49, head: 0.176, feet: 0.972 } },
  ruth: { src: "/cards/ruth.jpg", figure: { cx: 0.45, head: 0.137, feet: 0.962 } },
  samson: { src: "/cards/samson.jpg", figure: { cx: 0.47, head: 0.184, feet: 0.955 } },
  jephthah: { src: "/cards/jephthah.jpg", figure: { cx: 0.4, head: 0.137, feet: 0.952 } },
  gideon: { src: "/cards/gideon.jpg", figure: { cx: 0.46, head: 0.244, feet: 0.933 } },
  ehud: { src: "/cards/ehud.jpg", figure: { cx: 0.47, head: 0.127, feet: 0.952 } },
  deborah: { src: "/cards/deborah.jpg", figure: { cx: 0.49, head: 0.161, feet: 0.977 } },
  rahab: { src: "/cards/rahab.jpg", figure: { cx: 0.47, head: 0.145, feet: 0.947 } },
  joshua: { src: "/cards/joshua.jpg", figure: { cx: 0.47, head: 0.107, feet: 0.967 } },
  mosesSinai: { src: "/cards/moses-sinai.jpg", figure: { cx: 0.49, head: 0.132, feet: 0.957 } },
  aaron: { src: "/cards/aaron.jpg", figure: { cx: 0.49, head: 0.062, feet: 0.967, lower: true } },
  moses: { src: "/cards/moses.jpg", figure: { cx: 0.5, head: 0.117, feet: 0.962 } },
  joseph: { src: "/cards/joseph.jpg", figure: { cx: 0.5, head: 0.112, feet: 0.962 } },
  jacob: { src: "/cards/jacob.jpg", figure: { cx: 0.49, head: 0.142, feet: 0.947 } },
  isaac: { src: "/cards/isaac.jpg", figure: { cx: 0.5, head: 0.142, feet: 0.962 } },
  noah: { src: "/cards/noah.jpg", figure: { cx: 0.47, head: 0.098, feet: 0.952 } },
  cain: { src: "/cards/cain.jpg", figure: { cx: 0.62, head: 0.095, feet: 0.965, gaze: "left" } },
  eve: { src: "/cards/eve.jpg", figure: { cx: 0.44, head: 0.215, feet: 0.928 } },
  // Enemy cards drawn by the player: same art as their enemy versions, except the Serpent.
  goliathP: { src: "/cards/goliath.jpg", figure: { cx: 0.385, head: 0.22, feet: 0.943 } },
  serpentP: { src: "/cards/serpent-player.jpg", figure: { cx: 0.55, head: 0.2, feet: 0.931, gaze: "right" } },
  archerP: { src: "/cards/archer.jpg", figure: { cx: 0.48, head: 0.151, feet: 0.947 } },
  bearerP: { src: "/cards/bearer.jpg", figure: { cx: 0.46, head: 0.156, feet: 0.947 } },
  // The Father on the throne of clouds and the Spirit as a dove fill the whole picture; the angels and Satan stand in the middle.
  father: { src: "/cards/father.jpg", figure: { cx: 0.5, head: 0.02, feet: 0.98, size: 1.1, gaze: "center" } },
  holySpirit: { src: "/cards/holySpirit.jpg", figure: { cx: 0.5, head: 0.02, feet: 0.98, gaze: "center" } },
  gabriel: { src: "/cards/gabriel.jpg", figure: { cx: 0.5, head: 0.1, feet: 0.93 } },
  michael: { src: "/cards/michael.jpg", figure: { cx: 0.5, head: 0.11, feet: 0.93 } },
  satanDisguised: { src: "/cards/satanDisguised.jpg", figure: { cx: 0.5, head: 0.11, feet: 0.93 } },
  satan: { src: "/cards/satanVeiled.jpg", figure: { cx: 0.5, head: 0.1, feet: 0.9 } },
};

/** Card colours per element: outer frame (deep, so the gold ornaments stand out), inner panel, art backdrop. */
export const THEME: Record<Element, { frame: string; panel: string; art: string }> = {
  light: {
    frame: "from-amber-700 via-amber-800 to-amber-900",
    panel: "from-amber-50 to-yellow-100 text-stone-900",
    art: "radial-gradient(circle at 50% 35%, #fff7d1 0%, #fcd34d 30%, #b45309 75%, #451a03 100%)",
  },
  dark: {
    frame: "from-violet-800 via-indigo-900 to-indigo-900",
    panel: "from-violet-50 to-indigo-100 text-stone-900",
    art: "radial-gradient(circle at 50% 35%, #ddd6fe 0%, #7c3aed 35%, #1e1b4b 100%)",
  },
  water: {
    frame: "from-sky-800 via-blue-900 to-blue-900",
    panel: "from-sky-50 to-blue-100 text-stone-900",
    art: "radial-gradient(circle at 50% 35%, #e0f2fe 0%, #38bdf8 35%, #1e3a8a 100%)",
  },
  fire: {
    frame: "from-red-800 via-red-900 to-red-900",
    panel: "from-orange-50 to-red-100 text-stone-900",
    art: "radial-gradient(circle at 50% 35%, #ffedd5 0%, #fb923c 35%, #7f1d1d 100%)",
  },
  wood: {
    frame: "from-emerald-800 via-emerald-900 to-emerald-900",
    panel: "from-lime-50 to-emerald-100 text-stone-900",
    art: "radial-gradient(circle at 50% 35%, #ecfccb 0%, #4ade80 35%, #064e3b 100%)",
  },
  metal: {
    frame: "from-slate-500 via-slate-600 to-slate-700",
    panel: "from-slate-50 to-zinc-200 text-stone-900",
    art: "radial-gradient(circle at 50% 35%, #f8fafc 0%, #cbd5e1 30%, #475569 70%, #0f172a 100%)",
  },
  earth: {
    frame: "from-yellow-800 via-stone-700 to-stone-700",
    panel: "from-amber-50 to-stone-200 text-stone-900",
    art: "radial-gradient(circle at 50% 35%, #fef3c7 0%, #d6a35c 35%, #78350f 75%, #292524 100%)",
  },
};

/** Rough display width of a name: CJK characters count double. */
const nameWidth = (name: string) => [...name].reduce((w, c) => w + (c.charCodeAt(0) > 0xff ? 2 : 1), 0);

/** MP's colour for each element: a light tint of the element's frame colour, readable over the art. */
const MP_COLOR: Record<Element, string> = {
  light: "text-amber-300",
  dark: "text-violet-300",
  water: "text-sky-300",
  fire: "text-red-300",
  wood: "text-emerald-300",
  metal: "text-slate-200",
  earth: "text-yellow-300",
};

/** Name, title, HP and element. */
function Header({ id, light }: { id: CharacterId; light?: boolean }) {
  const t = useT();
  const mode = useContext(PoolModeContext);
  return (
    <div className={`flex items-end justify-between px-[6%] ${light ? "text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]" : ""}`}>
      <div className="min-w-0">
        <div className={`text-[0.6em] font-semibold uppercase tracking-wider ${light ? "opacity-90" : "opacity-60"}`}>{t(`v3.card.${id}.title`)}</div>
        {/* Long names (Shadrach, Meshach and Abednego) shrink so they stay clear of the HP corner. */}
        <div className={`truncate font-black leading-none ${nameWidth(t(`char.${id}.name`)) > 14 ? "text-[0.85em]" : "text-[1.35em]"}`}>{t(`char.${id}.name`)}</div>
      </div>
      {/* HP and element sit in the face's top-right corner, where the battle HP badge covers them. */}
      {/* HP and the element icon on one row, close together and level with each other; MP (smaller, in the element's colour, same scale as HP) right-aligned beneath them. */}
      <div className="isolate absolute right-[2%] top-[calc(2.2%+10px)] flex flex-col items-end gap-[1px]">
        <div className="flex items-center gap-[2px]">
          <span className="text-[0.6em] font-bold">HP</span>
          <span className="text-[1.6em] font-black leading-none">{NEVER_FALLS.has(id) ? "∞" : MAX_HP[id]}</span>
          <span className="relative -left-[0.1em] -top-[0.1em] ml-[0.2em] text-[1.3em] leading-none"><ElementIcon element={CHARACTER_ELEMENT[id]} /></span>
        </div>
        <span className={`relative flex items-baseline gap-0.5 ${MP_COLOR[CHARACTER_ELEMENT[id]]} [text-shadow:0_1px_2px_rgb(0_0_0/0.85)]`} title="MP">
          {/* A black slash at 10% opacity (a vector line, no shadow): a short slash standing just left of MP, as tall as the MP row. */}
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute -left-[0.68em] -top-[0.11em] -z-10 h-[0.95em] w-[0.8em] overflow-visible [text-shadow:none]">
            <line x1="3" y1="97" x2="97" y2="3" stroke="black" strokeOpacity="0.1" strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="text-[0.5em] font-bold">{mode === "table" ? "能量" : "MP"}</span>
          <span className="text-[1.05em] font-black leading-none">{mode === "table" ? energyCap(id) : mpCap(id)}</span>
        </span>
      </div>
    </div>
  );
}

/** Passive, skills, weakness/resistance, verse and card number. */
function Body({ id, compact, rarity }: { id: CharacterId; compact?: boolean; rarity: Rarity }) {
  const t = useT();
  const mode = useContext(PoolModeContext);
  const element = CHARACTER_ELEMENT[id];
  // A card that never falls takes no damage, so it has no weakness or resistance to show.
  const weak = NEVER_FALLS.has(id) ? [] : ELEMENTS.filter((e) => elementMultiplier(e, element, true) > 1);
  const resist = NEVER_FALLS.has(id) ? [] : ELEMENTS.filter((e) => elementMultiplier(e, element, true) < 1);
  return (
    <>
      {(id === "david" || id === "abel" || id === "jonah" || id === "father" || id === "jesusUR" || id === "jamesZeb" || id === "lazarus" || id === "paul" || id === "dorcas" || id === "luke" || id === "josephArimathea" || id === "enoch") && (
        <div className="rounded-md border border-red-700/30 bg-red-50/70 px-[3%] py-[1.5%] text-[0.62em] leading-snug">
          <span className="mr-1 rounded bg-red-700 px-1 font-bold text-white">{t("v3.card.passive")}</span>
          {t(`v2.passive.${id}`)}
        </div>
      )}
      {/* Story bonus: what this character gains in their own Bible story */}
      {STORY[id] && (
        <div className="rounded-md border border-amber-600/40 bg-amber-50/70 px-[3%] py-[1.2%] text-[0.58em] leading-snug">
          <span className="mr-1 rounded bg-amber-600 px-1 font-bold text-white">{t("v3.story.label")}</span>
          {t(`v3.story.${id}`)}
        </div>
      )}

      <div className={`flex flex-col justify-center ${compact ? "gap-[1.5%]" : "flex-1 gap-[3%]"}`}>
        {CHARACTER_SKILLS[id].map((skill) => {
          const def = SKILLS[skill];
          const amount = def.damage ?? baseSupportAmount(skill);
          return (
            <div key={skill} className={`border-b border-stone-900/15 last:border-0 ${compact ? "pb-[1%]" : "pb-[2%]"}`}>
              <div className="flex items-center gap-[3%]">
                <span className="w-[22%] shrink-0 flex items-center gap-[0.2em]">
                  {Array.from({ length: def.cost }, (_, i) => (
                    <EnergyIcon key={i} kind={mode === "table" ? tableKind(skill) : def.kind} circle className="h-[0.9em] w-[0.9em]" />
                  ))}
                </span>
                <span className="flex-1 text-[0.95em] font-black">{t(`v2.skill.${skill}.name`)}</span>
                <span className="text-[1.15em] font-black">{def.damage ? amount : amount > 0 && `${skill === "mark" ? "↩" : "+"}${amount}`}</span>
              </div>
              <div className="pl-[25%] text-[0.58em] leading-snug opacity-75">{t(`v2.skill.${skill}.desc`, { n: amount })}</div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-between border-t border-stone-900/20 pt-[1.5%] text-[0.58em]">
        <span>
          {t("v3.card.weakness")}{" "}
          {weak.length
            ? weak.map((e) => (
                <span key={e} className="mr-1">
                  <ElementIcon element={e} />×{R.elements.strong}
                </span>
              ))
            : "—"}
        </span>
        <span>
          {t("v3.card.resistance")}{" "}
          {resist.length
            ? resist.map((e) => (
                <span key={e} className="mr-1">
                  <ElementIcon element={e} />×{R.elements.weak}
                </span>
              ))
            : "—"}
        </span>
      </div>

      <div className="rounded-md bg-stone-900/5 px-[3%] py-[1.5%] text-[0.55em] leading-snug">
        <span className="italic">{t(`v3.card.${id}.verse`)}</span>
        <span className="ml-1 font-semibold">— {t(`v3.card.${id}.ref`)}</span>
      </div>

      <div className="flex justify-between px-[8%] text-[0.45em] opacity-60">
        <span>Bible Quest</span>
        <span>
          BQ-{CARD_NO[baseCharacter(id)]} <b className={`font-black ${RARITY[rarity].mark}`}>{rarity}</b>
        </span>
      </div>
    </>
  );
}

/** rarity: print the card at another rarity than its own (the card demo previews every rarity). */
/**
 * 2.5D: the picture is drawn twice. The scene behind shifts with the card's tilt (HoloCard's --px/--py); a copy cut
 * down to the figure (a soft oval where it stands) barely moves, so the figure seems to stand in front of the scene.
 * Both copies are zoomed a little so the shifting scene never shows an edge.
 */
const PARALLAX_ZOOM = 1.08;
const shift = (k: number) => `translate(calc((50% - var(--px, 50%)) * ${k}), calc((50% - var(--py, 50%)) * ${k * 0.75})) scale(${PARALLAX_ZOOM})`;

/** A picture moved down on the face (see dropOf), with its own sky mirrored above it. */
function DroppedArt({ src, alt, figure }: { src: string; alt: string; figure: Figure }) {
  const stretch = skyStretchOf(figure);
  const ground = groundOf(figure);
  return (
    <div className="absolute inset-0" style={{ transform: `translateY(${dropOf(figure) * 100}%)` }}>
      {/* Reaches 1% under the picture: with less than a whole pixel on a small card, the frame shows through as a line. */}
      <div aria-hidden className="absolute inset-x-0 bottom-[99%] h-full" style={{ transform: `scaleY(${-stretch})`, transformOrigin: `50% ${100 / (1 + stretch)}%` }}>
        <CardPicture src={src} alt="" style={frameFigure(figure)} />
      </div>
      {/* Under a picture made smaller, its own ground goes on behind the card's text. */}
      {ground && (
        <div aria-hidden className="absolute inset-0" style={{ transform: "scaleY(-1)", transformOrigin: `50% ${ground * 100 - 0.1}%` }}>
          <CardPicture src={src} alt="" style={frameFigure(figure)} />
        </div>
      )}
      <CardPicture src={src} alt={alt} style={frameFigure(figure)} />
    </div>
  );
}

function ParallaxArt({ src, alt, figure }: { src: string; alt: string; figure: Figure }) {
  const f = figureOnFace(figure);
  const cut = `radial-gradient(ellipse 21% ${((f.bottom - f.top) / 2) * 115}% at ${f.x * 100}% ${((f.top + f.bottom) / 2) * 100}%, #000 0 68%, transparent 100%)`;
  return (
    <>
      <div className="absolute inset-0" style={{ transform: shift(0.08) }}>
        <CardPicture src={src} alt={alt} style={frameFigure(figure)} />
      </div>
      <div aria-hidden className="absolute inset-0" style={{ transform: shift(0.004), maskImage: cut, WebkitMaskImage: cut }}>
        {/* The same art, cut down to the figure */}
        <CardPicture src={src} alt="" style={frameFigure(figure)} />
      </div>
    </>
  );
}

/** Where a character's figure stands on its card face, so a foil texture can leave it uncovered (none without art). */
export function figureArea(id: CharacterId) {
  const art = ART[baseCharacter(id)];
  return art ? figureOnFace(art.figure) : undefined;
}

/** A character's printed card (a copy shows its card). */
export function CharacterCardFace({ id: shown, ornament, rarity: printed }: { id: CharacterId; ornament?: Ornament; rarity?: Rarity }) {
  const id = baseCharacter(shown);
  const rarity = printed ?? CARD_RARITY[id];
  const t = useT();
  const art = ART[id];
  const element = CHARACTER_ELEMENT[id];
  const theme = THEME[element];

  // Full-art card: the illustration fills the whole card; text sits on a fade at the top and bottom.
  if (art) {
    return (
      <>
        <CardFrame frame={theme.frame} rarity={rarity} ornament={ornament}>
        {/* overflow-clip, not hidden: the zoomed art spills past the face, and a hidden box can still be scrolled (by focus or scrollIntoView), which would lift the whole face. */}
        <div className="relative h-full overflow-clip rounded-[0.6%]">
          {/* Only UR gets the 2.5D parallax; the rest show the picture flat. */}
          {rarity === "UR" || rarity === "GR" ? (
            <ParallaxArt src={art.src} alt={t(`char.${id}.name`)} figure={art.figure} />
          ) : dropOf(art.figure) > 0 ? (
            <DroppedArt src={art.src} alt={t(`char.${id}.name`)} figure={art.figure} />
          ) : (
            <CardPicture src={art.src} alt={t(`char.${id}.name`)} style={frameFigure(art.figure)} />
          )}
          {/* Real art gets a light foil so the illustration stays readable. */}
          {RARITY[rarity].foil > 0 && <Foil element={element} strength={0.12} />}
          <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/55 via-black/25 to-transparent px-[3%] pb-[8%] pt-[5%]">
            <Header id={id} light />
          </div>
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-[1.5%] bg-gradient-to-b from-transparent via-amber-50/85 to-amber-50/95 px-[4%] pb-[3%] pt-[12%] text-stone-900">
            <Body id={id} compact rarity={rarity} />
          </div>
        </div>
        </CardFrame>
        <RarityMark rarity={rarity} element={element} className="left-[1.5%] top-[0.8%]" />
      </>
    );
  }

  return (
    <>
      <CardFrame frame={theme.frame} rarity={rarity} ornament={ornament}>
      <div className={`relative flex h-full flex-col gap-[2%] rounded-[0.6%] bg-gradient-to-b p-[3%] ${theme.panel}`}>
        <Header id={id} />

        {/* Art window (holo) */}
        <div className="relative aspect-[5/3.4] overflow-hidden rounded-[1%] border-[3px] border-yellow-100/80 shadow-inner" style={{ background: theme.art }}>
          <div
            aria-hidden
            className="absolute inset-0 opacity-50"
            style={{ background: "repeating-conic-gradient(from 0deg at 50% 38%, rgb(255 255 255 / 0.35) 0deg 6deg, transparent 6deg 18deg)" }}
          />
          <div className="absolute inset-0 flex items-center justify-center text-[4.2em] drop-shadow-[0_6px_10px_rgb(0_0_0/0.5)]">{PORTRAIT[id]}</div>
          {RARITY[rarity].foil > 0 && <Foil element={element} strength={0.8} />}
        </div>
        <div className="-mt-[1%] text-center text-[0.55em] italic opacity-70">{t(`v3.card.${id}.flavor`)}</div>

        <Body id={id} rarity={rarity} />
      </div>
      </CardFrame>
      <RarityMark rarity={rarity} element={element} className="left-[1.5%] top-[0.8%]" />
    </>
  );
}
