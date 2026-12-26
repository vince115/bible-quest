// The order cards are shown in: through the Bible's story, from creation to the early church.
// Card numbers (BQ-001…) stay as they are — this only decides where a card sits in a list.
// A new card goes into its period here; timeline.test.ts fails if any card is missing or listed twice.
import type { CharacterId, EnemyId } from "@/game/v2/types";

type Card = CharacterId | EnemyId;

/** Each period in story order; within a period, roughly in the order the people appear. */
export const TIMELINE_ERAS: { era: string; cards: Card[] }[] = [
  { era: "creation", cards: ["father", "adam", "eve", "serpent", "serpentTempter", "serpentP", "cain", "abel", "seth", "jabal", "jubal", "enoch", "noah", "noahFamily", "fountains", "flood", "windows"] },
  {
    era: "patriarchs",
    // Job is usually placed in the patriarchs' time.
    cards: ["terah", "melchizedek", "abraham", "sarah", "hagar", "lot", "isaac", "abrahamServant", "rebekah", "esau", "jacob", "leah", "rachel", "joseph", "cupbearer", "job"],
  },
  {
    era: "exodus",
    cards: ["hebrewMidwife", "jochebed", "pharaohDaughter", "moses", "zipporah", "pharaoh", "charioteer", "pharaohHost", "chariots", "chariotCaptain", "aaron", "miriam", "jethro", "mosesSinai", "mannaGatherer", "levite", "korah", "caleb", "balaam", "joshua", "jerichoSpy", "rahab", "jerichoKing", "walls", "wallGuard", "hornPriest", "achan"],
  },
  { era: "judges", cards: ["ehud", "shamgar", "deborah", "barak", "sisera", "jael", "gideon", "purah", "gideonWarrior", "jephthah", "delilah", "samson", "ruth", "naomi", "reaper", "boaz"] },
  {
    era: "kingdom",
    cards: ["eli", "hannah", "samuel", "israelShepherd", "saul", "israelWarrior", "jonathan", "armourBearer", "david", "goliath", "bearer", "archer", "michal", "abigail", "joab", "nathan", "bathsheba", "uriah", "mephibosheth", "absalom", "hiramKing", "solomon", "hiramSmith", "sheba", "rehoboam", "jeroboam"],
  },
  {
    era: "prophets",
    cards: ["elijah", "ahab", "jezebel", "baalProphet", "ahabKing", "baalProphets", "jezebelQueen", "zarephath", "elisha", "shunammite", "naaman", "maid", "gehazi", "fourLepers", "jehu", "jonah", "shipmaster", "ninevehKing", "sennacherib", "hezekiah", "isaiah", "hosea", "amos", "micah", "nahum", "habakkuk", "zephaniah", "josiah", "israelCraftsman", "jeremiah", "baruch", "ebedMelech", "zedekiah"],
  },
  // Joel and Obadiah are undated; their placement at the end of this group is thematic.
  { era: "exile", cards: ["ezekiel", "daniel", "danielSteward", "presidents", "princes", "lionRest", "lion", "lioness", "nebuchadnezzar", "threeFriends", "belshazzar", "darius", "cyrus", "zerubbabel", "haggai", "zechariahProphet", "ahasuerus", "vashti", "esther", "mordecai", "haman", "ezra", "artaxerxes", "nehemiah", "wallBuilder", "sanballat", "malachi", "joel", "obadiah"] },
  { era: "nativity", cards: ["gabriel", "zechariah", "elizabeth", "mary", "josephNaz", "augustus", "jesusInfant", "shepherds", "magi", "herodGreat", "simeon", "anna", "jesusChild", "templeTeachers", "johnBaptist", "romanSoldier", "herodias"] },
  {
    era: "ministry",
    cards: [
      "jesusUR", "holySpirit", "satanDisguised", "satan", "satanMan", "satanVeiled", "satanFoe", "roaringLion", "fieryDarts", "peter", "andrew", "jamesZeb", "johnApostle", "philipApostle", "nathanael", "matthew", "thomas", "jamesAlph", "thaddaeus", "simonZealot", "judas", "canaServant",
      "fisherman", "nicodemus", "samaritan", "centurion", "fourFriends", "uncleanSpirits", "legion", "swine", "legionFreed", "jairus", "hemWoman", "loavesBoy", "canaanite", "goodSamaritan", "prodigal", "maryMagdalene", "martha", "maryBethany",
      "lazarus", "richRuler", "bartimaeus", "zacchaeus", "widow",
    ],
  },
  { era: "passion", cards: ["malchus", "caiaphas", "chiefPriests", "pilate", "pilateWife", "herod", "barabbas", "simonCyrene", "thief", "mockingThief", "jesusCross", "romanCenturion", "galileeWomen", "josephArimathea", "tombGuard", "jesus", "cleopas"] },
  {
    era: "church",
    cards: [
      "matthias", "jamesJust", "sapphira", "stephen", "philip", "simonMagus", "ethiopian", "ananias", "paul", "romanSpearman", "romanArcher", "romanCavalry", "barnabas", "cornelius", "herodAgrippa", "rhoda", "dorcas", "johnMark", "silas", "lydia", "jailer",
      "loisEunice", "timothy", "priscilla", "aquila", "apollos", "eutychus", "paulNephew", "luke", "titus", "phoebe", "philemon", "onesimus",
    ],
  },
  { era: "revelation", cards: ["johnPatmos", "michael"] },
];

/** Every card in story order. */
export const TIMELINE: Card[] = TIMELINE_ERAS.flatMap((e) => e.cards);
