/* Coin ID codes (Step 7.0). One short code per coin type; the ID is code + number, e.g. MD-012.
   Change any code here. Two letters/digits each, and every code must be different. */
const ID_CODES = {
  "flying-eagle-cent": "FE", "indian-cent": "IC", "lincoln-wheat": "LW", "lincoln-memorial-copper": "LM", "lincoln-memorial-zinc": "LZ",
  "lincoln-bicentennial": "LB", "lincoln-shield": "LS", "shield-nickel": "SN", "liberty-nickel": "LN", "buffalo-nickel": "BN",
  "jefferson-nickel": "JN", "jefferson-war-nickel": "JW", "barber-dime": "BD", "mercury-dime": "ME", "roosevelt-silver": "RS",
  "roosevelt-clad": "RC", "barber-quarter": "BQ", "standing-liberty-quarter": "SL", "washington-silver": "WS", "washington-clad": "WC",
  "state-quarter": "SQ", "dc-territories-quarter": "DC", "atb-quarter": "AQ", "women-quarter": "WQ", "semiq-quarter": "QS", "youth-sports-quarter": "YQ", "emerging-liberty-dime": "DE", "enduring-liberty-half": "EH", "barber-half": "BH", "walking-liberty-half": "WH",
  "franklin-half": "FH", "kennedy-90": "K9", "kennedy-40": "K4", "kennedy-clad": "KC", "morgan-dollar": "MD", "peace-dollar": "PD",
  "morgan-modern": "MM", "peace-modern": "PM", "ike-clad": "EC", "ike-40": "E4", "sba-dollar": "SB", "sacagawea-dollar": "SD",
  "presidential-dollar": "PR", "silver-commem-dollar": "CD", "silver-eagle": "SE", "gold-eagle-1": "G1", "gold-eagle-half": "G2",
  "gold-eagle-quarter": "G4", "gold-eagle-tenth": "GT", "gold-buffalo": "GB", "platinum-eagle": "PE", "gold-dollar": "GD",
  "early-2-5": "E2", "gold-3": "G3", "early-5": "E5", "early-10": "EX", "draped-bust-dime": "DM", "draped-bust-quarter": "DQ", "early-half": "FB", "early-dollar": "ED",
  "liberty-2-5": "L2", "indian-2-5": "I2", "liberty-5": "L5", "indian-5": "I5", "liberty-10": "LX", "indian-10": "IX",
  "liberty-20": "LT", "saint-gaudens-20": "SG",
  "half-cent": "HC", "large-cent": "LG", "two-cent": "2C", "three-cent-silver": "3S", "three-cent-nickel": "3N",
  "half-dime-early": "HE", "half-dime-capped": "HK", "half-dime-seated": "HS", "capped-bust-dime": "CM", "seated-dime": "XD",
  "twenty-cent": "TW", "capped-bust-quarter": "CQ", "seated-quarter": "XQ", "capped-bust-half": "CF", "seated-half": "XH",
  "seated-dollar": "XS", "trade-dollar": "TD", "jefferson-westward": "WJ", "innovation-dollar": "AI",
  "commem-half-silver": "CS", "commem-half-clad": "CH", "commem-gold-5": "C5", "commem-gold-10": "CX", "classic-commem-half": "KH",
  "isabella-quarter": "IQ", "lafayette-dollar": "LD", "classic-commem-gold-1": "K1", "classic-commem-2-5": "K2",
  "platinum-eagle-half": "P2", "platinum-eagle-quarter": "P4", "platinum-eagle-tenth": "PT", "gold-buffalo-half": "B2", "gold-buffalo-quarter": "B4",
  "gold-buffalo-tenth": "BT", "first-spouse": "FS", "atb-5oz": "A5", "uhr-double-eagle": "UH",
};
// Things that are not a catalog coin type.
const ID_CODES_OTHER = { bar: "BR", round: "RD", silverItem: "OS", goldNote: "GN", bullionCoin: "BC", set: "ST", roll: "RL", medal: "MT", foreign: "FC", coin: "OC" };
