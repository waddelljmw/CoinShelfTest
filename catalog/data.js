// Coin Cabinet reference data.
// Metal content is the fine metal in troy ounces per coin.
// Copper content is also in troy ounces; the copper spot price is entered per pound
// and converted (1 troy oz = 0.0685714 lb).
"use strict";

const LB_PER_TROY_OZ = 0.0685714; // one troy ounce in avoirdupois pounds

const AG = {
  dime: 0.07234, quarter: 0.18084, half: 0.36169, half40: 0.14792,
  dollar: 0.77344, ike40: 0.31625, warNickel: 0.05626,
};
const CU = { cent: 0.09499, nickel: 0.12057, flyingEagle: 0.13213 };

// family = the filter chip a type belongs to.
// mints = the mint marks the type was struck at (P means no mint mark on most older coins).
const COIN_TYPES = [
  // Early copper and small odd coins (dates and mints checked against dealer and Mint pages, Nov 2026; no Red Book values yet)
  { id: "half-cent", name: "Half Cent", family: "Half cent", denom: "0.5C", face: 0.005, start: 1793, end: 1857, mints: ["P"], metal: "Copper", melt: "copper", oz: 0, ozByYear: [[1793, 1794, 0.21670], [1796, 1857, 0.17490]],
    note: "Made 1793–1797, 1800, 1802–1811, 1825–1826, 1828–1829, 1831–1836 and 1840–1857, all at Philadelphia. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "large-cent", name: "Large Cent", family: "Large cent", denom: "1C", face: 0.01, start: 1793, end: 1857, mints: ["P"], metal: "Copper", melt: "copper", oz: 0, ozByYear: [[1793, 1794, 0.43339], [1796, 1857, 0.35012]],
    note: "Flowing Hair, Liberty Cap, Draped Bust, Classic Head, Coronet and Braided Hair designs, all Philadelphia. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "two-cent", name: "Two-Cent Piece", family: "Two-cent piece", denom: "2C", face: 0.02, start: 1864, end: 1873, mints: ["P"], metal: "Copper", melt: "copper", oz: 0.18998,
    note: "The first coin with IN GOD WE TRUST. 1873 was made only as a collector proof." },
  { id: "three-cent-silver", name: "Three-Cent Silver (trime)", family: "Three-cent piece", denom: "3C", face: 0.03, start: 1851, end: 1873, mints: ["P", "O"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1851, 1853, 0.01929], [1854, 1873, 0.02170]],
    note: "The 1851 was also struck at New Orleans (O)." + " Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "three-cent-nickel", name: "Three-Cent Nickel", family: "Three-cent piece", denom: "3C", face: 0.03, start: 1865, end: 1889, mints: ["P"], metal: "Copper-nickel", melt: "copper", oz: 0.04678 },
  // Cents
  { id: "flying-eagle-cent", name: "Flying Eagle Cent", family: "Flying Eagle cent", denom: "1C", face: 0.01, start: 1856, end: 1858, mints: ["P"], metal: "Copper-nickel", melt: "copper", oz: CU.flyingEagle },
  { id: "indian-cent", name: "Indian Head Cent", family: "Indian Head cent", denom: "1C", face: 0.01, start: 1859, end: 1909, mints: ["P", "S"], metal: "Copper", melt: "copper", oz: CU.cent,
    metalByYear: { 1859: ["Copper-nickel", CU.flyingEagle], 1860: ["Copper-nickel", CU.flyingEagle], 1861: ["Copper-nickel", CU.flyingEagle], 1862: ["Copper-nickel", CU.flyingEagle], 1863: ["Copper-nickel", CU.flyingEagle] },
    note: "1859–1863 cents are copper-nickel (4.67 g), so the metal is set to Copper-nickel for those years. 1864 has both kinds: bronze (the default here) and a scarcer copper-nickel one; change the metal by hand if yours is the pale copper-nickel." },
  { id: "lincoln-wheat", name: "Lincoln Wheat Cent", family: "Lincoln cent", denom: "1C", face: 0.01, start: 1909, end: 1958, mints: ["P", "D", "S"], metal: "Copper", melt: "copper", oz: CU.cent, note: "1943 cents are zinc-coated steel, so the metal is set to Steel for 1943. 1922 cents were only struck in Denver (a 1922 with no D is a famous variety).",
    metalByYear: { 1943: ["Steel", 0] }, varieties: { "1909|": ["", "VDB"], "1909|S": ["", "VDB"] } },
  { id: "lincoln-memorial-copper", name: "Lincoln Memorial Cent (copper)", family: "Lincoln cent", denom: "1C", face: 0.01, start: 1959, end: 1982, mints: ["P", "D", "S"], metal: "Copper", melt: "copper", oz: CU.cent, note: "1982 was struck in both copper and zinc. Weigh it: copper is 3.1 g, zinc is 2.5 g." },
  { id: "lincoln-memorial-zinc", name: "Lincoln Memorial Cent (zinc)", family: "Lincoln cent", denom: "1C", face: 0.01, start: 1982, end: 2008, mints: ["P", "D", "S"], metal: "Zinc", melt: null, oz: 0 },
  { id: "lincoln-bicentennial", name: "Lincoln Bicentennial Cent (2009)", family: "Lincoln cent", denom: "1C", face: 0.01, start: 2009, end: 2009, mints: ["P", "D", "S"], metal: "Zinc", melt: null, oz: 0,
    note: "Four reverse designs, each struck at Philadelphia and Denver. Coins from 2009 Mint and Proof sets are 95% copper: set the metal to Copper for those." }, // designs: DESIGN_LISTS
  { id: "lincoln-shield", proofMints: ["S", "W"], name: "Lincoln Shield Cent", family: "Lincoln cent", denom: "1C", face: 0.01, start: 2010, end: 2026, mints: ["P", "D", "S", "W"], metal: "Zinc", melt: null, oz: 0,
    note: "The last cents for circulation were struck in 2025. 2026 cents (dated 1776–2026) come only in US Mint sets. 2017 Philadelphia cents carry a P mint mark." },
  // Nickels
  { id: "shield-nickel", name: "Shield Nickel", family: "Shield nickel", denom: "5C", face: 0.05, start: 1866, end: 1883, mints: ["P"], metal: "Copper-nickel", melt: "copper", oz: CU.nickel },
  { id: "liberty-nickel", name: "Liberty Head V Nickel", family: "Liberty nickel", denom: "5C", face: 0.05, start: 1883, end: 1912, mints: ["P", "D", "S"], metal: "Copper-nickel", melt: "copper", oz: CU.nickel },
  { id: "buffalo-nickel", name: "Buffalo Nickel", family: "Buffalo nickel", denom: "5C", face: 0.05, start: 1913, end: 1938, mints: ["P", "D", "S"], metal: "Copper-nickel", melt: "copper", oz: CU.nickel },
  { id: "jefferson-nickel", name: "Jefferson Nickel", family: "Jefferson nickel", denom: "5C", face: 0.05, start: 1938, end: 2026, mints: ["P", "D", "S"], metal: "Copper-nickel", melt: "copper", oz: CU.nickel },
  { id: "jefferson-westward", name: "Jefferson Westward Journey Nickel (2004–05)", family: "Jefferson nickel", denom: "5C", face: 0.05, start: 2004, end: 2005, mints: ["P", "D", "S"], metal: "Copper-nickel", melt: "copper", oz: CU.nickel,
    note: "Four designs: Peace Medal and Keelboat (2004), Bison and Ocean in View (2005). Philadelphia and Denver for circulation; S coins are proofs." },
  { id: "jefferson-war-nickel", name: "Jefferson War Nickel (35% silver)", family: "Jefferson nickel", denom: "5C", face: 0.05, start: 1942, end: 1945, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.warNickel, note: "War nickels have a large mint mark above Monticello, including P." },
  // Half dimes
  { id: "half-dime-early", name: "Half Dime (Flowing Hair / Draped Bust)", family: "Half dime", denom: "5C", face: 0.05, start: 1794, end: 1805, mints: ["P"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1794, 1805, 0.03873]], note: "Made 1794–1795 and 1796–1805." + " Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "half-dime-capped", name: "Capped Bust Half Dime", family: "Half dime", denom: "5C", face: 0.05, start: 1829, end: 1837, mints: ["P"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1829, 1837, 0.03873]], note: "Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "half-dime-seated", name: "Seated Liberty Half Dime", family: "Half dime", denom: "5C", face: 0.05, start: 1837, end: 1873, mints: ["P", "O", "S"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1837, 1852, 0.03877], [1854, 1873, 0.03588]], note: "Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  // Dimes
  { id: "draped-bust-dime", name: "Draped Bust Dime", family: "Early dime", denom: "10C", face: 0.10, start: 1796, end: 1807, mints: ["P"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1796, 1807, 0.07747]], note: "Made 1796–1798, 1800–1805 and 1807. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "capped-bust-dime", name: "Capped Bust Dime", family: "Capped Bust dime", denom: "10C", face: 0.10, start: 1809, end: 1837, mints: ["P"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1809, 1837, 0.07747]], note: "Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "seated-dime", name: "Seated Liberty Dime", family: "Seated Liberty dime", denom: "10C", face: 0.10, start: 1837, end: 1891, mints: ["P", "O", "S", "CC"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1837, 1852, 0.07726], [1854, 1872, 0.07205], [1874, 1891, AG.dime]], note: "Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "barber-dime", name: "Barber Dime", family: "Barber dime", denom: "10C", face: 0.10, start: 1892, end: 1916, mints: ["P", "O", "S", "D"], metal: "Silver", melt: "silver", oz: AG.dime },
  { id: "mercury-dime", name: "Mercury Dime", family: "Mercury dime", denom: "10C", face: 0.10, start: 1916, end: 1945, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.dime },
  { id: "roosevelt-silver", name: "Roosevelt Dime (silver)", family: "Roosevelt dime", denom: "10C", face: 0.10, start: 1946, end: 1964, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.dime },
  { id: "roosevelt-clad", goesOn: true, skipYears: [2026], name: "Roosevelt Dime (clad)", family: "Roosevelt dime", denom: "10C", face: 0.10, start: 1965, end: 2025, mints: ["P", "D", "S", "W"], metal: "Clad", melt: null, oz: 0 },
  { id: "emerging-liberty-dime", oneYear: true, name: "Emerging Liberty Dime (2026)", family: "Roosevelt dime", denom: "10C", face: 0.10, start: 2026, end: 2026, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0,
    note: "One year only: Liberty on the front, dated 1776 ~ 2026, in place of Roosevelt. In 2027 the dime goes back to Roosevelt. S mint marks are in US Mint proof sets." },
  // Quarters
  { id: "twenty-cent", name: "Twenty-Cent Piece", family: "Twenty-cent piece", denom: "20C", face: 0.20, start: 1875, end: 1878, mints: ["P", "CC", "S"], metal: "Silver", melt: "silver", oz: 0.14468,
    note: "Made for circulation only in 1875 and 1876; 1877 and 1878 are proofs." },
  { id: "draped-bust-quarter", name: "Draped Bust Quarter", family: "Early quarter", denom: "25C", face: 0.25, start: 1796, end: 1807, mints: ["P"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1796, 1807, 0.19338]], note: "Made 1796 and 1804–1807. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "capped-bust-quarter", name: "Capped Bust Quarter", family: "Capped Bust quarter", denom: "25C", face: 0.25, start: 1815, end: 1838, mints: ["P"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1815, 1838, 0.19338]], note: "Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "seated-quarter", name: "Seated Liberty Quarter", family: "Seated Liberty quarter", denom: "25C", face: 0.25, start: 1838, end: 1891, mints: ["P", "O", "S", "CC"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1838, 1852, 0.19329], [1854, 1872, 0.17998], [1874, 1891, AG.quarter]], note: "Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "barber-quarter", name: "Barber Quarter", family: "Barber quarter", denom: "25C", face: 0.25, start: 1892, end: 1916, mints: ["P", "O", "S", "D"], metal: "Silver", melt: "silver", oz: AG.quarter },
  { id: "standing-liberty-quarter", name: "Standing Liberty Quarter", family: "Standing Liberty quarter", denom: "25C", face: 0.25, start: 1916, end: 1930, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.quarter },
  { id: "washington-silver", name: "Washington Quarter (silver)", family: "Washington quarter", denom: "25C", face: 0.25, start: 1932, end: 1964, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.quarter },
  { id: "washington-clad", name: "Washington Quarter (clad)", family: "Washington quarter", denom: "25C", face: 0.25, start: 1965, end: 1998, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0 },
  { id: "dc-territories-quarter", name: "D.C. and U.S. Territories Quarter (2009)", family: "Washington quarter", denom: "25C", face: 0.25, start: 2009, end: 2009, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0 },
  { id: "state-quarter", name: "50 States Quarter", family: "Washington quarter", denom: "25C", face: 0.25, start: 1999, end: 2008, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0 },
  { id: "atb-quarter", name: "America the Beautiful Quarter", family: "Washington quarter", denom: "25C", face: 0.25, start: 2010, end: 2021, mints: ["P", "D", "S", "W"], metal: "Clad", melt: null, oz: 0 },
  { id: "women-quarter", name: "American Women Quarter", family: "Washington quarter", denom: "25C", face: 0.25, start: 2022, end: 2025, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0 },
  { id: "semiq-quarter", oneYear: true, name: "Semiquincentennial Quarter (2026)", family: "Washington quarter", denom: "25C", face: 0.25, start: 2026, end: 2026, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0,
    note: "One year only: five 2026 designs, dated 1776 ~ 2026. S mint marks are in US Mint proof sets." },
  { id: "youth-sports-quarter", name: "Youth Sports Quarter (2027 on)", family: "Washington quarter", denom: "25C", face: 0.25, start: 2027, end: 2027, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0,
    note: "Five designs a year, 2027 to 2030. Only the 2027 designs are listed so far. S mint marks are in US Mint proof sets." },
  // Halves
  { id: "early-half", name: "Early Half Dollar (Flowing Hair / Draped Bust)", family: "Early half", denom: "50C", face: 0.50, start: 1794, end: 1807, mints: ["P"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1794, 1807, 0.38676]], note: "Made 1794–1797, 1801–1803 and 1805–1807. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "capped-bust-half", name: "Capped Bust Half Dollar", family: "Capped Bust half", denom: "50C", face: 0.50, start: 1807, end: 1839, mints: ["P", "O"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1807, 1835, 0.38676], [1836, 1839, 0.38658]], note: "The O mint mark appears only on 1838 and 1839. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "seated-half", name: "Seated Liberty Half Dollar", family: "Seated Liberty half", denom: "50C", face: 0.50, start: 1839, end: 1891, mints: ["P", "O", "S", "CC"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1839, 1852, 0.38658], [1854, 1872, 0.35996], [1874, 1891, AG.half]], note: "Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "barber-half", name: "Barber Half Dollar", family: "Barber half", denom: "50C", face: 0.50, start: 1892, end: 1915, mints: ["P", "O", "S", "D"], metal: "Silver", melt: "silver", oz: AG.half },
  { id: "walking-liberty-half", name: "Walking Liberty Half Dollar", family: "Walking Liberty half", denom: "50C", face: 0.50, start: 1916, end: 1947, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.half },
  { id: "franklin-half", name: "Franklin Half Dollar", family: "Franklin half", denom: "50C", face: 0.50, start: 1948, end: 1963, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.half },
  { id: "kennedy-90", name: "Kennedy Half Dollar (90% silver)", family: "Kennedy half", denom: "50C", face: 0.50, start: 1964, end: 1964, mints: ["P", "D"], metal: "Silver", melt: "silver", oz: AG.half },
  { id: "kennedy-40", name: "Kennedy Half Dollar (40% silver)", family: "Kennedy half", denom: "50C", face: 0.50, start: 1965, end: 1970, mints: ["P", "D"], metal: "Silver", melt: "silver", oz: AG.half40 },
  { id: "kennedy-clad", goesOn: true, skipYears: [2026], name: "Kennedy Half Dollar (clad)", family: "Kennedy half", denom: "50C", face: 0.50, start: 1971, end: 2025, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0 },
  { id: "enduring-liberty-half", oneYear: true, name: "Enduring Liberty Half Dollar (2026)", family: "Kennedy half", denom: "50C", face: 0.50, start: 2026, end: 2026, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0,
    note: "One year only: Statue of Liberty design, dated 1776 ~ 2026, in place of Kennedy. Made for collectors; S mint marks are in US Mint proof sets." },
  // Dollars
  { id: "early-dollar", name: "Early Silver Dollar (Flowing Hair / Draped Bust)", family: "Early dollar", denom: "$1", face: 1, start: 1794, end: 1804, mints: ["P"], metal: "Silver", melt: "silver", oz: 0, ozByYear: [[1794, 1804, 0.77352]], note: "The 1804-dated dollars were struck years later and are great rarities. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "seated-dollar", name: "Seated Liberty Dollar", family: "Seated Liberty dollar", denom: "$1", face: 1, start: 1840, end: 1873, mints: ["P", "O", "S", "CC"], metal: "Silver", melt: "silver", oz: AG.dollar },
  { id: "trade-dollar", name: "Trade Dollar", family: "Trade dollar", denom: "$1", face: 1, start: 1873, end: 1885, mints: ["P", "CC", "S"], metal: "Silver", melt: "silver", oz: 0.7874,
    note: "Business strikes 1873–1878; 1879–1885 are proofs only. Weighs 420 grains, .900 silver." },
  { id: "morgan-dollar", name: "Morgan Dollar", family: "Morgan dollar", denom: "$1", face: 1, start: 1878, end: 1921, mints: ["P", "CC", "O", "S", "D"], metal: "Silver", melt: "silver", oz: AG.dollar },
  { id: "peace-dollar", name: "Peace Dollar", family: "Peace dollar", denom: "$1", face: 1, start: 1921, end: 1935, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.dollar },
  { id: "morgan-modern", proofMints: ["S", "P"], name: "Morgan Dollar (2021 on, .999 silver)", family: "Morgan dollar", denom: "$1", face: 1, start: 2021, end: 2026, mints: ["P", "D", "S", "O", "CC", "W"], metal: "Silver", melt: "silver", oz: 0.858,
    note: "US Mint legal-tender silver dollars. The 2021 O and CC are privy marks struck at Philadelphia. None were made in 2022. S coins from 2023 on are proofs." },
  { id: "peace-modern", proofMints: ["S", "P"], name: "Peace Dollar (2021 on, .999 silver)", family: "Peace dollar", denom: "$1", face: 1, start: 2021, end: 2026, mints: ["P", "S", "W"], metal: "Silver", melt: "silver", oz: 0.858,
    note: "US Mint legal-tender silver dollars. None were made in 2022. S coins from 2023 on are proofs." },
  { id: "ike-clad", name: "Eisenhower Dollar (clad)", family: "Eisenhower dollar", denom: "$1", face: 1, start: 1971, end: 1978, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0 },
  { id: "ike-40", name: "Eisenhower Dollar (40% silver)", family: "Eisenhower dollar", denom: "$1", face: 1, start: 1971, end: 1976, mints: ["S"], metal: "Silver", melt: "silver", oz: AG.ike40 },
  { id: "sba-dollar", name: "Susan B. Anthony Dollar", family: "Small dollar", denom: "$1", face: 1, start: 1979, end: 1999, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0 },
  { id: "sacagawea-dollar", name: "Sacagawea / Native American Dollar", family: "Small dollar", denom: "$1", face: 1, start: 2000, end: 2026, mints: ["P", "D", "S"], metal: "Other", melt: null, oz: 0 },
  { id: "presidential-dollar", name: "Presidential Dollar", family: "Small dollar", denom: "$1", face: 1, start: 2007, end: 2020, mints: ["P", "D", "S"], metal: "Other", melt: null, oz: 0 },
  { id: "innovation-dollar", name: "American Innovation Dollar", family: "Small dollar", denom: "$1", face: 1, start: 2018, end: 2026, mints: ["P", "D", "S"], metal: "Other", melt: null, oz: 0,
    note: "An introductory coin in 2018, then new designs each year. P and D are Mint-sold uncirculated coins; S coins are proofs and reverse proofs." },
  { id: "silver-commem-dollar", proofMints: ["P", "S", "W"], name: "Modern Commemorative Silver Dollar", family: "Commemorative", denom: "$1", face: 1, start: 1983, end: 2026, mints: ["P", "D", "S", "W"], metal: "Silver", melt: "silver", oz: AG.dollar },
  // Step 59 (12-02): more commemoratives and bullion sizes. Facts from U.S. Mint / PCGS CoinFacts / NGC pages, fact-checked twice; never the Red Book.
  { id: "commem-half-silver", proofMints: ["S"], name: "Modern Commemorative Half Dollar (silver)", family: "Commemorative", denom: "50C", face: 0.50, start: 1982, end: 1993, mints: ["D", "S", "W"], metal: "Silver", melt: "silver", oz: AG.half,
    note: "Only two: 1982 George Washington (D uncirculated, S proof) and 1993 Bill of Rights (W uncirculated, S proof). 90% silver." },
  { id: "commem-half-clad", proofMints: ["P", "S"], name: "Modern Commemorative Half Dollar (clad)", family: "Commemorative", denom: "50C", face: 0.50, start: 1986, end: 2026, mints: ["P", "D", "S"], metal: "Clad", melt: null, oz: 0,
    note: "Copper-nickel clad, from the 1986 Statue of Liberty half on. The 1982 and 1993 silver halves are their own type." },
  { id: "commem-gold-5", proofMints: ["W"], name: "Modern Commemorative $5 Gold", family: "Commemorative", denom: "$5", face: 5, start: 1986, end: 2026, mints: ["P", "W"], metal: "Gold", melt: "gold", oz: 0.24187,
    note: "90% gold. Almost all are W; the 2011 Army, 2011 Medal of Honor and 2013 Five-Star Generals uncirculated coins are P." },
  { id: "commem-gold-10", proofMints: ["P", "D", "S", "W"], name: "Modern Commemorative $10 Gold", family: "Commemorative", denom: "$10", face: 10, start: 1984, end: 2003, mints: ["P", "D", "S", "W"], metal: "Gold", melt: "gold", oz: 0.48375,
    note: "90% gold: 1984 Olympics (W uncirculated; proofs P, D, S, W) and 2003 First Flight (W). The 2000 Library of Congress gold-platinum $10 is not this type." },
  // Bullion
  { id: "silver-eagle", proofMints: ["P", "S", "W"], name: "American Silver Eagle", family: "American Silver Eagle", denom: "$1", face: 1, start: 1986, end: 2026, mints: ["P", "S", "W"], metal: "Silver", melt: "silver", oz: 1.0 },
  { id: "gold-eagle-1", proofMints: ["W"], name: "American Gold Eagle 1 oz", family: "American Gold Eagle", denom: "$50", face: 50, start: 1986, end: 2026, mints: ["P", "W"], metal: "Gold", melt: "gold", oz: 1.0 },
  { id: "gold-eagle-half", proofMints: ["W"], name: "American Gold Eagle 1/2 oz", family: "American Gold Eagle", denom: "$25", face: 25, start: 1986, end: 2026, mints: ["P", "W"], metal: "Gold", melt: "gold", oz: 0.5 },
  { id: "gold-eagle-quarter", proofMints: ["W"], name: "American Gold Eagle 1/4 oz", family: "American Gold Eagle", denom: "$10", face: 10, start: 1986, end: 2026, mints: ["P", "W"], metal: "Gold", melt: "gold", oz: 0.25 },
  { id: "gold-eagle-tenth", proofMints: ["W"], name: "American Gold Eagle 1/10 oz", family: "American Gold Eagle", denom: "$5", face: 5, start: 1986, end: 2026, mints: ["P", "W"], metal: "Gold", melt: "gold", oz: 0.1 },
  { id: "gold-buffalo", proofMints: ["W"], name: "American Gold Buffalo 1 oz", family: "American Gold Eagle", denom: "$50", face: 50, start: 2006, end: 2026, mints: ["P", "W"], metal: "Gold", melt: "gold", oz: 1.0 },
  { id: "platinum-eagle", proofMints: ["W"], name: "American Platinum Eagle 1 oz", family: "Platinum Eagle", denom: "$100", face: 100, start: 1997, end: 2026, mints: ["P", "W"], metal: "Platinum", melt: "platinum", oz: 1.0 },
  { id: "platinum-eagle-half", proofMints: ["W"], name: "American Platinum Eagle 1/2 oz", family: "Platinum Eagle", denom: "$50", face: 50, start: 1997, end: 2008, mints: ["P", "W"], metal: "Platinum", melt: "platinum", oz: 0.5, note: "Bullion coins have no mint mark (pick P). W: proofs, and 2006-2008 burnished coins. Made 1997-2008 only." },
  { id: "platinum-eagle-quarter", proofMints: ["W"], name: "American Platinum Eagle 1/4 oz", family: "Platinum Eagle", denom: "$25", face: 25, start: 1997, end: 2008, mints: ["P", "W"], metal: "Platinum", melt: "platinum", oz: 0.25, note: "Bullion coins have no mint mark (pick P). W: proofs, and 2006-2008 burnished coins. Made 1997-2008 only." },
  { id: "platinum-eagle-tenth", proofMints: ["W"], name: "American Platinum Eagle 1/10 oz", family: "Platinum Eagle", denom: "$10", face: 10, start: 1997, end: 2008, mints: ["P", "W"], metal: "Platinum", melt: "platinum", oz: 0.1, note: "Bullion coins have no mint mark (pick P). W: proofs, and 2006-2008 burnished coins. Made 1997-2008 only." },
  { id: "gold-buffalo-half", oneYear: true, proofMints: ["W"], name: "American Gold Buffalo 1/2 oz (2008)", family: "American Gold Eagle", denom: "$25", face: 25, start: 2008, end: 2008, mints: ["W"], metal: "Gold", melt: "gold", oz: 0.5, note: "2008 only, all W (proof and burnished). No bullion coins in this size." },
  { id: "gold-buffalo-quarter", oneYear: true, proofMints: ["W"], name: "American Gold Buffalo 1/4 oz (2008)", family: "American Gold Eagle", denom: "$10", face: 10, start: 2008, end: 2008, mints: ["W"], metal: "Gold", melt: "gold", oz: 0.25, note: "2008 only, all W (proof and burnished). No bullion coins in this size." },
  { id: "gold-buffalo-tenth", oneYear: true, proofMints: ["W"], name: "American Gold Buffalo 1/10 oz (2008)", family: "American Gold Eagle", denom: "$5", face: 5, start: 2008, end: 2008, mints: ["W"], metal: "Gold", melt: "gold", oz: 0.1, note: "2008 only, all W (proof and burnished). No bullion coins in this size." },
  { id: "first-spouse", proofMints: ["W"], name: "First Spouse $10 Gold (1/2 oz)", family: "First Spouse gold", denom: "$10", face: 10, start: 2007, end: 2016, mints: ["W"], metal: "Gold", melt: "gold", oz: 0.5, note: "24-karat (.9999) gold, all W (proof and uncirculated)." },
  { id: "atb-5oz", name: "America the Beautiful 5 oz Silver", family: "America the Beautiful 5 oz", denom: "25C", face: 0.25, start: 2010, end: 2021, mints: ["P"], metal: "Silver", melt: "silver", oz: 5.0, note: "5 oz of .999 silver. Bullion coins have no mint mark, collector coins have a P: pick P for both." },
  { id: "uhr-double-eagle", oneYear: true, name: "Ultra High Relief Double Eagle (2009)", family: "Classic gold", denom: "$20", face: 20, start: 2009, end: 2009, mints: ["P"], metal: "Gold", melt: "gold", oz: 1.0, note: "1 oz of 24-karat gold, dated MMIX. Struck at West Point but has no mint mark (pick P)." },
  // Classic gold
  { id: "gold-dollar", name: "Gold Dollar", family: "Classic gold", denom: "G$1", face: 1, start: 1849, end: 1889, mints: ["P", "C", "D", "O", "S"], metal: "Gold", melt: "gold", oz: 0.04837 },
  { id: "early-2-5", name: "Early $2.50 Gold (before 1840)", family: "Classic gold", denom: "$2.50", face: 2.5, start: 1796, end: 1839, mints: ["P", "C", "D", "O"], metal: "Gold", melt: "gold", oz: 0, ozByYear: [[1796, 1833, 0.12880], [1835, 1837, 0.12084], [1838, 1839, 0.12094]], note: "Draped Bust, Capped and Classic Head designs. The C, D and O mints struck them only in 1838–1839. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "gold-3", name: "$3 Gold (Indian Princess)", family: "Classic gold", denom: "$3", face: 3, start: 1854, end: 1889, mints: ["P", "D", "O", "S"], metal: "Gold", melt: "gold", oz: 0.14512, note: "D and O only in 1854. 1875 and 1876 are proofs only." },
  { id: "liberty-2-5", name: "Liberty Head $2.50 Gold", family: "Classic gold", denom: "$2.50", face: 2.5, start: 1840, end: 1907, mints: ["P", "C", "D", "O", "S"], metal: "Gold", melt: "gold", oz: 0.12094 },
  { id: "indian-2-5", name: "Indian Head $2.50 Gold", family: "Classic gold", denom: "$2.50", face: 2.5, start: 1908, end: 1929, mints: ["P", "D"], metal: "Gold", melt: "gold", oz: 0.12094 },
  { id: "early-5", name: "Early $5 Gold (before 1839)", family: "Classic gold", denom: "$5", face: 5, start: 1795, end: 1838, mints: ["P", "C", "D"], metal: "Gold", melt: "gold", oz: 0, ozByYear: [[1795, 1833, 0.25788], [1835, 1837, 0.24169], [1838, 1838, 0.24188]], note: "Capped Bust, Capped Head and Classic Head designs. The C and D mints struck them only in 1838. Melt is figured from the year you pick; years with two weight standards (such as 1853) are left blank." },
  { id: "liberty-5", name: "Liberty Head $5 Gold", family: "Classic gold", denom: "$5", face: 5, start: 1839, end: 1908, mints: ["P", "C", "CC", "D", "O", "S"], metal: "Gold", melt: "gold", oz: 0.24187 },
  { id: "indian-5", name: "Indian Head $5 Gold", family: "Classic gold", denom: "$5", face: 5, start: 1908, end: 1929, mints: ["P", "D", "O", "S"], metal: "Gold", melt: "gold", oz: 0.24187 },
  { id: "early-10", name: "Early $10 Gold (1795–1804)", family: "Classic gold", denom: "$10", face: 10, start: 1795, end: 1804, mints: ["P"], metal: "Gold", melt: "gold", oz: 0.51577, note: "Made 1795–1801 and 1803–1804. 22-karat gold." },
  { id: "liberty-10", name: "Liberty Head $10 Gold", family: "Classic gold", denom: "$10", face: 10, start: 1838, end: 1907, mints: ["P", "CC", "D", "O", "S"], metal: "Gold", melt: "gold", oz: 0.48375 },
  { id: "indian-10", name: "Indian Head $10 Gold", family: "Classic gold", denom: "$10", face: 10, start: 1907, end: 1933, mints: ["P", "D", "S"], metal: "Gold", melt: "gold", oz: 0.48375 },
  { id: "liberty-20", name: "Liberty Head $20 Gold", family: "Classic gold", denom: "$20", face: 20, start: 1850, end: 1907, mints: ["P", "CC", "O", "S", "D"], metal: "Gold", melt: "gold", oz: 0.96750 },
  { id: "saint-gaudens-20", name: "Saint-Gaudens $20 Gold", family: "Classic gold", denom: "$20", face: 20, start: 1907, end: 1933, mints: ["P", "D", "S"], metal: "Gold", melt: "gold", oz: 0.96750 },  // Classic commemoratives (step 59)
  { id: "classic-commem-half", name: "Classic Commemorative Half Dollar", family: "Classic commemorative", denom: "50C", face: 0.50, start: 1892, end: 1954, mints: ["P", "D", "S"], metal: "Silver", melt: "silver", oz: AG.half,
    note: "1892 Columbian to 1954 Carver/Washington: many designs, 90% silver. Not every year had one." },
  { id: "isabella-quarter", oneYear: true, name: "Isabella Quarter (1893)", family: "Classic commemorative", denom: "25C", face: 0.25, start: 1893, end: 1893, mints: ["P"], metal: "Silver", melt: "silver", oz: AG.quarter },
  { id: "lafayette-dollar", oneYear: true, name: "Lafayette Dollar (1900)", family: "Classic commemorative", denom: "$1", face: 1, start: 1900, end: 1900, mints: ["P"], metal: "Silver", melt: "silver", oz: AG.dollar },
  { id: "classic-commem-gold-1", name: "Classic Commemorative Gold Dollar", family: "Classic commemorative", denom: "$1", face: 1, start: 1903, end: 1922, mints: ["P", "S"], metal: "Gold", melt: "gold", oz: 0.04837,
    note: "1903 Louisiana Purchase to 1922 Grant. All Philadelphia (no mint mark) except the 1915-S Panama-Pacific." },
  { id: "classic-commem-2-5", name: "Classic Commemorative $2.50 Gold", family: "Classic commemorative", denom: "$2.50", face: 2.5, start: 1915, end: 1926, mints: ["P", "S"], metal: "Gold", melt: "gold", oz: 0.12094,
    note: "Only two: 1915-S Panama-Pacific and 1926 Sesquicentennial (no mint mark)." },
];

// Common types shown as filter chips even when the collection has none yet.
const COMMON_FAMILIES = [
  "Lincoln cent", "Indian Head cent", "Buffalo nickel", "Jefferson nickel",
  "Mercury dime", "Roosevelt dime", "Washington quarter", "Standing Liberty quarter",
  "Walking Liberty half", "Franklin half", "Kennedy half", "Morgan dollar",
  "Peace dollar", "Eisenhower dollar", "American Silver Eagle",
];

// Exact dates and mint marks for popular album series.
// Other series build every year × mint combination; remove slots that were never struck.
// Lincoln cents: the mints that struck regular (non-proof) cents each year. "P" means no mint mark.
const LINCOLN_SLOTS = (() => {
  const yrs = (a, b, m) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, m]);
  const wheat = [[1909, "P S"], [1910, "P S"], ...yrs(1911, 1920, "P D S"), [1921, "P S"], [1922, "D"], [1923, "P S"], ...yrs(1924, 1931, "P D S"),
    ...yrs(1932, 1934, "P D"), ...yrs(1935, 1955, "P D S"), ...yrs(1956, 1958, "P D")];
  const copper = [...yrs(1959, 1964, "P D"), ...yrs(1965, 1967, "P"), ...yrs(1968, 1974, "P D S"), ...yrs(1975, 1982, "P D")];
  const shield = yrs(2010, 2026, "P D");
  return { "lincoln-wheat": wheat, "lincoln-memorial-copper": copper, "lincoln-memorial-zinc": yrs(1982, 2008, "P D"), "lincoln-bicentennial": [[2009, "P D"]], "lincoln-shield": shield };
})();
const EXACT_SLOTS = {
  ...LINCOLN_SLOTS,
  "morgan-modern": [[2021, "P D S O CC"], [2023, "P S"], [2024, "P S"], [2025, "P S"], [2026, "P W"]],
  "sba-dollar": [[1979, "P D S"], [1980, "P D S"], [1981, "P D S"], [1999, "P D"]],
  "peace-modern": [[2021, "P"], [2023, "P S"], [2024, "P S"], [2025, "P S"], [2026, "P W"]],
  "morgan-dollar": [
    [1878, "P CC S"], [1879, "P CC O S"], [1880, "P CC O S"], [1881, "P CC O S"], [1882, "P CC O S"],
    [1883, "P CC O S"], [1884, "P CC O S"], [1885, "P CC O S"], [1886, "P O S"], [1887, "P O S"],
    [1888, "P O S"], [1889, "P CC O S"], [1890, "P CC O S"], [1891, "P CC O S"], [1892, "P CC O S"],
    [1893, "P CC O S"], [1894, "P O S"], [1895, "P O S"], [1896, "P O S"], [1897, "P O S"],
    [1898, "P O S"], [1899, "P O S"], [1900, "P O S"], [1901, "P O S"], [1902, "P O S"],
    [1903, "P O S"], [1904, "P O S"], [1921, "P D S"],
  ],
  "peace-dollar": [
    [1921, "P"], [1922, "P D S"], [1923, "P D S"], [1924, "P S"], [1925, "P S"], [1926, "P D S"],
    [1927, "P D S"], [1928, "P S"], [1934, "P D S"], [1935, "P S"],
  ],
  "walking-liberty-half": [
    [1916, "P D S"], [1917, "P D S"], [1918, "P D S"], [1919, "P D S"], [1920, "P D S"], [1921, "P D S"],
    [1923, "S"], [1927, "S"], [1928, "S"], [1929, "D S"], [1933, "S"], [1934, "P D S"], [1935, "P D S"],
    [1936, "P D S"], [1937, "P D S"], [1938, "P D"], [1939, "P D S"], [1940, "P S"], [1941, "P D S"],
    [1942, "P D S"], [1943, "P D S"], [1944, "P D S"], [1945, "P D S"], [1946, "P D S"], [1947, "P D"],
  ],
  "franklin-half": [
    [1948, "P D"], [1949, "P D S"], [1950, "P D"], [1951, "P D S"], [1952, "P D S"], [1953, "P D S"],
    [1954, "P D S"], [1955, "P"], [1956, "P"], [1957, "P D"], [1958, "P D"], [1959, "P D"],
    [1960, "P D"], [1961, "P D"], [1962, "P D"], [1963, "P D"],
  ],
  "mercury-dime": [
    [1916, "P D S"], [1917, "P D S"], [1918, "P D S"], [1919, "P D S"], [1920, "P D S"], [1921, "P D"],
    [1923, "P S"], [1924, "P D S"], [1925, "P D S"], [1926, "P D S"], [1927, "P D S"], [1928, "P D S"],
    [1929, "P D S"], [1930, "P S"], [1931, "P D S"], [1934, "P D"], [1935, "P D S"], [1936, "P D S"],
    [1937, "P D S"], [1938, "P D S"], [1939, "P D S"], [1940, "P D S"], [1941, "P D S"], [1942, "P D S"],
    [1943, "P D S"], [1944, "P D S"], [1945, "P D S"],
  ],
  "kennedy-90": [[1964, "P D"]],
};

// Step A3a: design names for years with several designs (or a new design each year), and the words collectors use.
// Names come from U.S. Mint public program pages only (usmint.gov), never the Red Book and never guessed.
// Every list carries its source. spots: the mint marks that get one album spot per design (only lists that already
// had spots before A3a; a list without spots changes no album).
const DESIGN_LISTS = {
  "lincoln-bicentennial": { source: "usmint.gov Lincoln Bicentennial One Cent Program (2009 reverse designs)", spots: ["P", "D", "S"],
    years: { 2009: ["Birth and Early Childhood", "Formative Years", "Professional Life", "Presidency"] } },
  "jefferson-westward": { source: "usmint.gov Westward Journey Nickels (learn/coins-and-medals/circulating-coins/nickel/westward-journey-nickels)",
    years: { 2004: ["Peace Medal", "Keelboat"], 2005: ["American Bison", "Ocean in View"] } },
  "state-quarter": { source: "usmint.gov 50 State Quarters Program (release order by year)", spots: ["P", "D"], years: {
    1999: ["Delaware", "Pennsylvania", "New Jersey", "Georgia", "Connecticut"], 2000: ["Massachusetts", "Maryland", "South Carolina", "New Hampshire", "Virginia"],
    2001: ["New York", "North Carolina", "Rhode Island", "Vermont", "Kentucky"], 2002: ["Tennessee", "Ohio", "Louisiana", "Indiana", "Mississippi"],
    2003: ["Illinois", "Alabama", "Maine", "Missouri", "Arkansas"], 2004: ["Michigan", "Florida", "Texas", "Iowa", "Wisconsin"],
    2005: ["California", "Minnesota", "Oregon", "Kansas", "West Virginia"], 2006: ["Nevada", "Nebraska", "Colorado", "North Dakota", "South Dakota"],
    2007: ["Montana", "Washington", "Idaho", "Wyoming", "Utah"], 2008: ["Oklahoma", "New Mexico", "Arizona", "Alaska", "Hawaii"] } },
  "dc-territories-quarter": { spots: ["P", "D"], source: "usmint.gov DC and US Territories Quarters Program (learn/coins-and-medals/circulating-coins/quarter/dc-and-us-territories-quarters); order from the 12-27-2007 press release",
    years: { 2009: ["District of Columbia", "Puerto Rico", "Guam", "American Samoa", "U.S. Virgin Islands", "Northern Mariana Islands"] } },
  "atb-quarter": { source: "usmint.gov America the Beautiful Quarters Program (site names, release order by year)", spots: ["P", "D"], spotsByYear: { 2019: ["P", "D", "W"], 2020: ["P", "D", "W"] }, years: {
    2010: ["Hot Springs", "Yellowstone", "Yosemite", "Grand Canyon", "Mount Hood"], 2011: ["Gettysburg", "Glacier", "Olympic", "Vicksburg", "Chickasaw"],
    2012: ["El Yunque", "Chaco Culture", "Acadia", "Hawaii Volcanoes", "Denali"], 2013: ["White Mountain", "Perry's Victory", "Great Basin", "Fort McHenry", "Mount Rushmore"],
    2014: ["Great Smoky Mountains", "Shenandoah", "Arches", "Great Sand Dunes", "Everglades"], 2015: ["Homestead", "Kisatchie", "Blue Ridge Parkway", "Bombay Hook", "Saratoga"],
    2016: ["Shawnee", "Cumberland Gap", "Harpers Ferry", "Theodore Roosevelt", "Fort Moultrie"], 2017: ["Effigy Mounds", "Frederick Douglass", "Ozark Riverways", "Ellis Island", "George Rogers Clark"],
    2018: ["Pictured Rocks", "Apostle Islands", "Voyageurs", "Cumberland Island", "Block Island"], 2019: ["Lowell", "American Memorial Park", "War in the Pacific", "San Antonio Missions", "Frank Church"],
    2020: ["American Samoa", "Weir Farm", "Salt River Bay", "Marsh-Billings-Rockefeller", "Tallgrass Prairie"], 2021: ["Tuskegee Airmen"] } },
  "women-quarter": { source: "usmint.gov American Women Quarters Program (honorees, release order by year)", spots: ["P", "D"], years: {
    2022: ["Maya Angelou", "Sally Ride", "Wilma Mankiller", "Nina Otero-Warren", "Anna May Wong"], 2023: ["Bessie Coleman", "Edith Kanaka'ole", "Eleanor Roosevelt", "Jovita Idar", "Maria Tallchief"],
    2024: ["Patsy Takemoto Mink", "Mary Edwards Walker", "Celia Cruz", "Zitkala-Sa", "Pauli Murray"], 2025: ["Ida B. Wells", "Juliette Gordon Low", "Vera Rubin", "Stacey Park Milbern", "Althea Gibson"] } },
  "semiq-quarter": { source: "usmint.gov Semiquincentennial Coin Program media kit and 2026 quarter rolls-and-bags pages", spots: ["P", "D"],
    years: { 2026: ["Mayflower Compact", "Revolutionary War", "Declaration of Independence", "U.S. Constitution", "Gettysburg Address"] } },
  "youth-sports-quarter": { source: "usmint.gov Youth Sports Coin Collection and two-roll set pages (2027 designs, P and D)", spots: ["P", "D"],
    years: { 2027: ["Baseball", "Golf", "Soccer", "Softball", "Snowboarding"] } },
  // One reverse a year from 2009 (2000-2008 all share the soaring eagle), so these name the coin rather than ask which.
  "sacagawea-dollar": { source: "usmint.gov Native American $1 Coin Program (learn/coins-and-medals/collectible-coins/native-american-dollar-coins), past coins + 2026", years: {
    2009: ["Three Sisters Agriculture"], 2010: ["Great Tree of Peace"], 2011: ["Wampanoag Treaty With Plymouth Bay"], 2012: ["Trade Routes in 17th Century"],
    2013: ["Delaware Treaty of 1778"], 2014: ["Native American Hospitality to Lewis & Clark"], 2015: ["Mohawk Ironworkers"], 2016: ["Code Talkers"],
    2017: ["Sequoyah"], 2018: ["Jim Thorpe"], 2019: ["American Indians in Space"], 2020: ["Elizabeth Peratrovich"],
    2021: ["Native Americans in the U.S. Military"], 2022: ["Ely Parker"], 2023: ["Maria Tallchief"], 2024: ["Indian Citizenship Act of 1924"],
    2025: ["Mary Kawena Pukui"], 2026: ["Polly Cooper and the Oneida Tribe at Valley Forge"] } },
  "presidential-dollar": { source: "usmint.gov Presidential $1 Coin Program (learn/coins-and-medals/collectible-coins/presidential-dollar-coins): order of service, four a year 2007-2015, three in 2016, Bush in 2020; Cleveland has two coins", years: {
    2007: ["George Washington", "John Adams", "Thomas Jefferson", "James Madison"], 2008: ["James Monroe", "John Quincy Adams", "Andrew Jackson", "Martin Van Buren"],
    2009: ["William Henry Harrison", "John Tyler", "James K. Polk", "Zachary Taylor"], 2010: ["Millard Fillmore", "Franklin Pierce", "James Buchanan", "Abraham Lincoln"],
    2011: ["Andrew Johnson", "Ulysses S. Grant", "Rutherford B. Hayes", "James Garfield"], 2012: ["Chester Arthur", "Grover Cleveland (first term)", "Benjamin Harrison", "Grover Cleveland (second term)"],
    2013: ["William McKinley", "Theodore Roosevelt", "William Howard Taft", "Woodrow Wilson"], 2014: ["Warren G. Harding", "Calvin Coolidge", "Herbert Hoover", "Franklin D. Roosevelt"],
    2015: ["Harry S. Truman", "Dwight D. Eisenhower", "John F. Kennedy", "Lyndon B. Johnson"], 2016: ["Richard M. Nixon", "Gerald R. Ford", "Ronald Reagan"],
    2020: ["George H.W. Bush"] } },
  "innovation-dollar": { source: "usmint.gov American Innovation $1 Coin Program (designs by year; 2025 and 2026 design press releases): one coin per state or territory, in ratification/admission order", years: {
    2018: ["Introductory coin"], 2019: ["Delaware", "Pennsylvania", "New Jersey", "Georgia"], 2020: ["Connecticut", "Massachusetts", "Maryland", "South Carolina"],
    2021: ["New Hampshire", "Virginia", "New York", "North Carolina"], 2022: ["Rhode Island", "Vermont", "Kentucky", "Tennessee"],
    2023: ["Ohio", "Louisiana", "Indiana", "Mississippi"], 2024: ["Illinois", "Alabama", "Maine", "Missouri"],
    2025: ["Arkansas", "Michigan", "Florida", "Texas"], 2026: ["Iowa", "Wisconsin", "California", "Minnesota"] } },
};
// Design names for one coin type and year ([] when the year has none listed).
const designNames = (typeId, year) => ((DESIGN_LISTS[typeId] || {}).years || {})[+year] || [];
// Step A3a (S2-C9): other words people type for a coin type: nicknames and common misspellings. Not coin facts.
// Read alongside NICKNAMES (step A3b wires it into search). Lower case, space separated.
const ALSO_CALLED = {
  "lincoln-wheat": "wheatie wheaty linclon lincon", "lincoln-memorial-copper": "linclon lincon", "lincoln-memorial-zinc": "linclon lincon",
  "lincoln-shield": "linclon lincon", "lincoln-bicentennial": "linclon lincon",
  "indian-cent": "indain", "buffalo-nickel": "bufalo buffallo", "jefferson-nickel": "jeferson", "jefferson-westward": "jeferson westward journey",
  "mercury-dime": "merc mercs mercury dime merkury", "roosevelt-silver": "rosevelt", "roosevelt-clad": "rosevelt",
  "barber-dime": "barbar", "barber-quarter": "barbar", "barber-half": "barbar",
  "standing-liberty-quarter": "standing lady", "washington-silver": "washinton", "washington-clad": "washinton",
  "state-quarter": "state quarter statehood", "atb-quarter": "america the beautiful parks quarter", "women-quarter": "women quarter womens quarter awq", "youth-sports-quarter": "youth sports quarter sports quarter",
  "walking-liberty-half": "walker walkers walkin liberty", "franklin-half": "frankie ben franklin franklyn",
  "kennedy-90": "kenedy kennedey kenndy", "kennedy-40": "kenedy kennedey kenndy", "kennedy-clad": "kenedy kennedey kenndy",
  "morgan-dollar": "morgen morgans morgon", "morgan-modern": "morgen morgon", "peace-dollar": "peice", "peace-modern": "peice",
  "ike-clad": "eisenhauer eisenhour", "ike-40": "eisenhauer eisenhour blue ike brown ike", "sba-dollar": "susie suzie anthony",
  "sacagawea-dollar": "sacajawea sacagewea", "presidential-dollar": "president dollar prez",
  "innovation-dollar": "innovation", "silver-eagle": "silver eagles", "saint-gaudens-20": "saint gaudens st gaudens",
};
// Step A3a (S2-OLD3): slab-label words that are not built from a variety name. Short forms that are (8TF from
// "8 Tail Feathers", DDO from "Doubled Die Obverse", RPM from "Repunched Mint Mark") are made from the names the app
// already has, so they are not typed here. means: what the word points to in the app.
const SLAB_WORDS = {
  FB: { means: "fbl", types: ["mercury-dime"], label: "Full Bands" },
  FBL: { means: "fbl", types: ["franklin-half"], label: "Full Bell Lines" },
  VAM: { means: "die variety number", types: ["morgan-dollar", "peace-dollar"], label: "a die variety number (the number after VAM is not a separate coin)" },
};
// Sheldon scale, lowest first. "Junk" sits before the lowest grade and is valued at melt.
// More exact dates and mint marks (regular strikes only; proofs are separate). Mint "P" means no mint mark.
(function () {
  const yrs = (a, b, m) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, m]);
  const only = (list, skip) => list.filter(([y]) => !skip.includes(y));
  Object.assign(EXACT_SLOTS, {
    "flying-eagle-cent": [[1856, "P"], [1857, "P"], [1858, "P"]],
    "indian-cent": [...yrs(1859, 1907, "P"), [1908, "P S"], [1909, "P S"]],
    "liberty-nickel": [...yrs(1883, 1911, "P"), [1912, "P D S"]],
    "buffalo-nickel": [[1913, "P D S"], ...yrs(1914, 1920, "P D S"), [1921, "P S"], [1923, "P S"], ...yrs(1924, 1929, "P D S"), [1930, "P S"], [1931, "S"], [1934, "P D"], ...yrs(1935, 1937, "P D S"), [1938, "D"]],
    "jefferson-nickel": [...yrs(1938, 1941, "P D S"), [1942, "P D"], ...yrs(1946, 1949, "P D S"), [1950, "P D"], ...yrs(1951, 1954, "P D S"), ...yrs(1955, 1964, "P D"), ...yrs(1965, 1967, "P"), ...yrs(1968, 1970, "D S"), ...yrs(1971, 2026, "P D")],
    "jefferson-war-nickel": [[1942, "P S"], [1943, "P D S"], [1944, "P D S"], [1945, "P D S"]],
    "barber-dime": [...yrs(1892, 1903, "P O S"), [1904, "P S"], [1905, "P O S"], ...yrs(1906, 1909, "P D O S"), ...yrs(1910, 1912, "P D S"), [1913, "P S"], [1914, "P D S"], [1915, "P S"], [1916, "P S"]],
    "barber-quarter": [...yrs(1892, 1903, "P O S"), [1904, "P O"], [1905, "P O S"], [1906, "P D O"], ...yrs(1907, 1909, "P D O S"), [1910, "P D"], [1911, "P D S"], [1912, "P S"], ...yrs(1913, 1915, "P D S"), [1916, "P D"]],
    "barber-half": [...yrs(1892, 1905, "P O S"), ...yrs(1906, 1908, "P D O S"), [1909, "P O S"], [1910, "P S"], ...yrs(1911, 1913, "P D S"), [1914, "P S"], [1915, "P D S"]],
    "standing-liberty-quarter": [[1916, "P"], [1917, "P D S"], [1918, "P D S"], [1919, "P D S"], [1920, "P D S"], [1921, "P"], [1923, "P S"], [1924, "P D S"], [1925, "P"], ...yrs(1926, 1929, "P D S"), [1930, "P S"]],
    "roosevelt-silver": [...yrs(1946, 1955, "P D S"), ...yrs(1956, 1964, "P D")],
    "roosevelt-clad": [...yrs(1965, 1967, "P"), ...yrs(1968, 1995, "P D"), [1996, "P D W"], ...yrs(1997, 2025, "P D")],
    "kennedy-40": [[1965, "P"], [1966, "P"], [1967, "P"], [1968, "D"], [1969, "D"], [1970, "D"]],
    "kennedy-clad": [...yrs(1971, 1974, "P D"), [1976, "P D S"], ...yrs(1977, 2025, "P D")],
    "ike-clad": [...yrs(1971, 1974, "P D"), ...yrs(1976, 1978, "P D")],
    "ike-40": [[1971, "S"], [1972, "S"], [1973, "S"], [1974, "S"], [1976, "S"]],
    "sacagawea-dollar": yrs(2000, 2026, "P D"),
    "state-quarter": yrs(1999, 2008, "P D"),
    "dc-territories-quarter": [[2009, "P D"]],
    "atb-quarter": [...yrs(2010, 2018, "P D"), [2019, "P D W"], [2020, "P D W"], [2021, "P D"]],
    "women-quarter": yrs(2022, 2025, "P D"),
    "semiq-quarter": [[2026, "P D"]], "youth-sports-quarter": [[2027, "P D"]], "emerging-liberty-dime": [[2026, "P D"]], "enduring-liberty-half": [[2026, "P D"]],
    // F7 early types: dates and mints checked against public coin sites, Nov 2026 (never the Red Book).
    "draped-bust-dime": [...yrs(1796, 1798, "P"), ...yrs(1800, 1805, "P"), [1807, "P"]],
    "draped-bust-quarter": [[1796, "P"], ...yrs(1804, 1807, "P")],
    "early-half": [...yrs(1794, 1797, "P"), ...yrs(1801, 1803, "P"), ...yrs(1805, 1807, "P")],
    "early-dollar": yrs(1794, 1804, "P"),
    "early-2-5": [...yrs(1796, 1798, "P"), [1802, "P"], ...yrs(1804, 1808, "P"), [1821, "P"], ...yrs(1824, 1827, "P"), ...yrs(1829, 1837, "P"), [1838, "P C"], [1839, "P C D O"]],
    "early-5": [...yrs(1795, 1800, "P"), ...yrs(1802, 1815, "P"), ...yrs(1818, 1837, "P"), [1838, "P C D"]],
    "early-10": [...yrs(1795, 1801, "P"), [1803, "P"], [1804, "P"]],
    "gold-3": [[1854, "P D O"], ...yrs(1855, 1857, "P S"), [1858, "P"], [1859, "P"], [1860, "P S"], ...yrs(1861, 1869, "P"), [1870, "P S"], ...yrs(1871, 1889, "P")],
  });
  // Spots that are one per design or variety (a year/mint key like "1999|D" lists the designs).
  const designs = (type, byYear, mints, extraMints) => {
    const t = COIN_TYPES.find((x) => x.id === type);
    t.varieties = t.varieties || {};
    Object.keys(byYear).forEach((y) => (extraMints && extraMints[y] || mints).forEach((m) => { t.varieties[y + "|" + (m === "P" ? "" : m)] = byYear[y]; }));
  };
  // Step A3a: the names live in DESIGN_LISTS (above); only lists with spots make album spots.
  Object.keys(DESIGN_LISTS).forEach((id) => { const d = DESIGN_LISTS[id]; if (d.spots) designs(id, d.years, d.spots, d.spotsByYear); });
  // Types with two kinds in one year (shown as separate spots).
  const two = (type, key, list) => { const t = COIN_TYPES.find((x) => x.id === type); t.varieties = t.varieties || {}; t.varieties[key] = list; };
  two("kennedy-clad", "1976|S", ["Silver Clad"]); // R13z-C: the 40% silver Bicentennial half has its own album spot
  two("liberty-nickel", "1883|", ["Without CENTS", "With CENTS"]);
  two("buffalo-nickel", "1913|", ["Type 1", "Type 2"]); two("buffalo-nickel", "1913|D", ["Type 1", "Type 2"]); two("buffalo-nickel", "1913|S", ["Type 1", "Type 2"]);
  two("standing-liberty-quarter", "1917|", ["Type 1", "Type 2"]); two("standing-liberty-quarter", "1917|D", ["Type 1", "Type 2"]); two("standing-liberty-quarter", "1917|S", ["Type 1", "Type 2"]);
  // Years the Mint made none of a type (even though they fall inside its dates).
  ["morgan-modern", "peace-modern"].forEach((id) => { COIN_TYPES.find((x) => x.id === id).skipYears = [2022]; });
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const skip = (id, years) => { COIN_TYPES.find((x) => x.id === id).skipYears = years; };
  skip("half-cent", [1798, 1799, 1801, ...range(1812, 1824), 1827, 1830, ...range(1837, 1839)]);
  skip("large-cent", [1815]);
  skip("jefferson-nickel", [1943, 1944, 1945]); // those years are the War Nickel (35% silver); 1942 has both kinds
  skip("half-dime-early", [1798, 1799, 1804]);
  skip("draped-bust-dime", [1799, 1806]);
  skip("draped-bust-quarter", range(1797, 1803));
  skip("early-half", [...range(1798, 1800), 1804]);
  skip("early-2-5", [...range(1799, 1801), 1803, ...range(1809, 1820), 1822, 1823, 1828]);
  skip("early-5", [1801, 1816, 1817]);
  skip("early-10", [1802]);
  skip("capped-bust-dime", [1810, 1812, 1813, ...range(1815, 1819), 1826]);
  skip("capped-bust-quarter", [1816, 1817, 1826, 1829, 1830]);
  skip("capped-bust-half", [1816]);
})();

const GRADES = [
  "Junk", "PO-1", "FR-2", "AG-3", "G-4", "G-6", "VG-8", "VG-10", "F-12", "F-15",
  "VF-20", "VF-25", "VF-30", "VF-35", "XF-40", "XF-45", "AU-50", "AU-53", "AU-55", "AU-58",
  "MS-60", "MS-61", "MS-62", "MS-63", "MS-64", "MS-65", "MS-66", "MS-67", "MS-68", "MS-69", "MS-70",
  "PR-60", "PR-62", "PR-63", "PR-64", "PR-65", "PR-66", "PR-67", "PR-68", "PR-69", "PR-70",
];
const gradeWord = (g) => (g === "Junk" ? "Cull" : g); // shown word only; the saved grade stays "Junk"
const CERT_GRADES = GRADES.filter((g) => g !== "Junk");
// PCGS Photograde page codes (https://www.pcgs.com/photograde#/<Code>/Grades). Codes are PCGS's own; copied from the real pages.
// One code can cover several app types. Types not listed open the general Photograde page.
const PCGS_CODES = {
  "flying-eagle-cent": "Flying", "indian-cent": "Indian",
  "lincoln-wheat": "Lincoln", "lincoln-memorial-copper": "Lincoln", "lincoln-memorial-zinc": "Lincoln", "lincoln-bicentennial": "Lincoln", "lincoln-shield": "Lincoln",
  "shield-nickel": "ShieldNic", "liberty-nickel": "LibNic", "buffalo-nickel": "Buffalo", "jefferson-nickel": "Jefferson", "jefferson-war-nickel": "Jefferson",
  "barber-dime": "Barber10", "mercury-dime": "Mercury", "roosevelt-silver": "Roosevelt", "roosevelt-clad": "Roosevelt",
  "barber-quarter": "Barber25", "washington-silver": "Washington", "washington-clad": "Washington", "state-quarter": "Washington", "dc-territories-quarter": "Washington", "atb-quarter": "Washington", "women-quarter": "Washington", "semiq-quarter": "Washington", "youth-sports-quarter": "Washington", "emerging-liberty-dime": "Roosevelt", "enduring-liberty-half": "Kennedy",
  "barber-half": "Barber50", "walking-liberty-half": "Walker", "franklin-half": "Franklin", "kennedy-90": "Kennedy", "kennedy-40": "Kennedy", "kennedy-clad": "Kennedy",
  "morgan-dollar": "Morgan", "morgan-modern": "Morgan", "peace-dollar": "Peace", "peace-modern": "Peace",
  "ike-clad": "Ike", "ike-40": "Ike", "sba-dollar": "SBA", "sacagawea-dollar": "SAC",
  "indian-2-5": "2.5Ind",
};
// Standing Liberty has three PCGS pages, picked by year: 1916 Type 1; 1917 by design (Type 1 if none picked); 1918-1924 Type 2; 1925-1930 recessed date.
function pcgsCodeFor(typeId, year, variety) {
  if (typeId === "standing-liberty-quarter") {
    const y = Number(year);
    if (!y) return "SLQT1";
    if (y <= 1916) return "SLQT1";
    if (y === 1917) return variety === "Type 2" ? "SLQe" : "SLQT1";
    return y <= 1924 ? "SLQe" : "SLQ";
  }
  return PCGS_CODES[typeId] || "";
}
const SERVICES = ["PCGS", "NGC", "ANACS", "ICG", "CACG", "Other"];
const MINTS = ["", "P", "D", "S", "O", "CC", "W", "C"];
const METALS = ["Silver", "Gold", "Platinum", "Copper", "Copper-nickel", "Clad", "Zinc", "Steel", "Other"];
const MELT_OF_METAL = { Silver: "silver", Gold: "gold", Platinum: "platinum", Copper: "copper", "Copper-nickel": "copper" };
const SPOT_METALS = [
  { key: "gold", label: "Gold", unit: "oz" },
  { key: "silver", label: "Silver", unit: "oz" },
  { key: "platinum", label: "Platinum", unit: "oz" },
  { key: "copper", label: "Copper", unit: "lb" },
];
// U.S. Mint bullion coins: kept in My Coins, but My Stacks also shows their ounces (S2-ST1).
const BULLION_COIN_TYPES = ["silver-eagle", "atb-5oz", "gold-eagle-1", "gold-eagle-half", "gold-eagle-quarter", "gold-eagle-tenth", "gold-buffalo", "gold-buffalo-half", "gold-buffalo-quarter", "gold-buffalo-tenth", "platinum-eagle", "platinum-eagle-half", "platinum-eagle-quarter", "platinum-eagle-tenth"];
// Words shown for a saved coin type group; the saved key stays, so saved filters keep working (S2-ST10).
const FAMILY_LABELS = { "American Gold Eagle": "Gold Eagle and Buffalo" };
// How a coin is kept. "Album" and "Slab" are filled in on their own when a coin is in an album or certified.
const HOLDERS = ["Album", "Slab", "Hard case", "Capsule", "2x2 cardboard flip", "Plastic flip", "Plastic holder", "Mint box", "Envelope", "Bag", "Roll", "Loose", "GSA holder", "Other"];
// Older coins saved "2x2" and "Flip"; they are shown under the new names (the saved value changes only when the coin is edited).
const HOLDER_RENAMES = { "2x2": "2x2 cardboard flip", "Flip": "Plastic flip" };
const normHolder = (h) => HOLDER_RENAMES[h] || h || "";
// Colors for plastic storage boxes and for "Other" album spines: [key, label, color].
const BOX_COLORS = [["clear", "Clear", "#dfe9ee"], ["white", "White", "#f4f4f0"], ["red", "Red", "#9a2a2a"], ["dark blue", "Dark blue", "#1f3a66"], ["yellow", "Yellow", "#d8b72a"], ["dark green", "Dark green", "#1f5a38"], ["orange", "Orange", "#d07a22"], ["dark brown", "Dark brown", "#4a2f1c"], ["black", "Black", "#1c1c1c"]];
const colorHex = (k, dflt) => (BOX_COLORS.find((x) => x[0] === k) || BOX_COLORS.find((x) => x[0] === dflt) || BOX_COLORS[2])[2];
// Holders offered for sets and rolls.
const SET_HOLDERS = ["Hard plastic", "Cellophane", "Mint box", "Other"];
const ROLL_HOLDERS = ["Paper wrap", "Plastic tube", "Mint-sealed", "Other"];
// Roll condition, as dealers describe nicer rolls.
const ROLL_CONDS = ["Circulated", "AU", "UNC", "BU"];
// Holders that can hold several coins in one case (e.g. three steel cents).
const CASE_HOLDERS = ["Hard case", "Capsule", "Mint box", "Other"];
// Usual number of coins in a bank roll, by denomination (can be changed per roll).
const ROLL_COUNTS = { "1C": 50, "5C": 40, "10C": 50, "25C": 40, "50C": 20, "$1": 25 };
// Proof and mint sets. years: the years each kind was made.
const SET_KINDS = [
  { id: "proof", name: "Proof set", years: [[1936, 1942], [1950, 1964], [1968, 9999]] },
  { id: "silver-proof", name: "Silver proof set", years: [[1992, 9999]] },
  { id: "mint", name: "Mint set", years: [[1947, 1964], [1968, 1981], [1984, 9999]] },
  { id: "sms", name: "Special Mint Set", years: [[1965, 1967]] },
  { id: "bicentennial", name: "Bicentennial silver set (3 coins)", years: [[1976, 1976]] },
  { id: "other", name: "Other set", years: null },
];
const SET_BY_ID = Object.fromEntries(SET_KINDS.map((k) => [k.id, k]));
// Silver in a set, in troy ounces. null = not known here: type it from the box.
// 90% silver: dime 0.07234, quarter 0.18084, half 0.36169 (Numismatic News). 40% Kennedy half 0.14792.
// .999 silver from 2019: dime 0.079, quarter 0.199, half 0.399 (U.S. Mint specs). Bicentennial 40% quarter + half + dollar = 0.53797.
function setSilverOz(kind, y) {
  if (!y) return null;
  const set90 = (quarters) => +(0.07234 + 0.18084 * quarters + 0.36169).toFixed(5);
  const set999 = (quarters) => +(0.079 + 0.199 * quarters + 0.399).toFixed(3);
  if (kind === "proof") return y >= 1950 && y <= 1964 ? set90(1) : y >= 1968 && y <= 1970 ? 0.14792 : y >= 1971 ? 0 : null;
  if (kind === "silver-proof") {
    if (y >= 1992 && y <= 1998) return set90(1);
    if (y === 2009) return set90(6); // six D.C. and territories quarters
    if (y >= 1999 && y <= 2018) return set90(5); // five state / America the Beautiful quarters
    if ([2019, 2020, 2022, 2023, 2024, 2025].includes(y)) return set999(5);
    return null; // 2021 (two quarters) and newer years: type it from the box
  }
  if (kind === "sms") return 0.14792;
  if (kind === "bicentennial") return 0.53797;
  if (kind === "mint") return y >= 1971 ? 0 : null; // older mint sets vary by year: type it from the box
  return null;
}
function setYearProblem(kind, year) {
  const y = +year, k = SET_BY_ID[kind];
  if (!year || !k || !k.years) return "";
  if (k.years.some(([a, b]) => y >= a && y <= b)) return "";
  return k.name + "s weren't made in " + y + ".";
}
const SOURCE_DEFAULTS = ["Inherited", "Coin Shop", "Coin Show", "Pawn Shop", "eBay", "Whatnot", "U.S. Mint", "Online dealer", "Gift", "Antique store", "Yard sale", "Estate sale", "Pocket change", "Coin roll hunting"];
const ALBUM_BRANDS = ["Whitman", "Dansco", "H.E. Harris", "Littleton", "Other"];

// Short, plain-language grade guide (our own summary, not copied from any book).
const GRADE_GUIDE = [
  ["Junk", "Worn, damaged, cleaned or holed. Worth its metal only."],
  ["AG-3 About Good", "Very heavily worn. Date may be barely readable; rims worn into the design."],
  ["G-4 Good", "Heavily worn, but the main design outline and date are clear. Rims mostly complete."],
  ["VG-8 Very Good", "Well worn. Some inner detail starts to show; lettering readable."],
  ["F-12 Fine", "Moderate, even wear. All major details visible."],
  ["VF-20 Very Fine", "Light to moderate wear on the high points. Finer details sharp."],
  ["XF-40 Extremely Fine", "Light wear on the highest points only. Traces of mint luster may show."],
  ["AU-50 About Uncirculated", "Slight wear on the high points. Much of the luster remains."],
  ["MS-60 to MS-70 Mint State", "No wear at all. The number reflects marks, luster and eye appeal."],
  ["PR Proof", "Specially struck for collectors, usually with mirror fields."],
];

// Search words (nicknames) for coin types, so "wheat penny", "walker" or "V nickel" find the right type.
// Checked against dealer and glossary pages, Nov 2026. Words only, no coin facts.
const NICKNAMES = {
  "half-cent": "penny", "large-cent": "penny big cent", "flying-eagle-cent": "penny",
  "indian-cent": "penny indian head penny indian penny",
  "lincoln-wheat": "penny wheat penny wheaties wheat back wheatback lincoln",
  "lincoln-memorial-copper": "penny memorial penny lincoln", "lincoln-memorial-zinc": "penny memorial penny lincoln",
  "lincoln-bicentennial": "penny lincoln", "lincoln-shield": "penny shield penny lincoln",
  "liberty-nickel": "v nickel liberty nickel liberty head nickel", "buffalo-nickel": "buffalo indian head nickel indian nickel",
  "shield-nickel": "nickel", "jefferson-nickel": "jeff", "jefferson-westward": "jeff",
  "jefferson-war-nickel": "war nickel wartime nickel silver nickel jeff",
  "mercury-dime": "mercury winged liberty", "roosevelt-silver": "roosie", "roosevelt-clad": "roosie",
  "standing-liberty-quarter": "standing slq", "state-quarter": "state quarters 50 states", "dc-territories-quarter": "dc d.c. district of columbia territories territory duke ellington",
  "atb-quarter": "national park parks quarter atb", "walking-liberty-half": "walker walking liberty",
  "kennedy-90": "jfk", "kennedy-40": "jfk", "kennedy-clad": "jfk",
  "ike-clad": "ike eisenhower", "ike-40": "ike eisenhower", "sba-dollar": "sba susan b anthony",
  "sacagawea-dollar": "sac sacagawea native american golden dollar", "presidential-dollar": "presidents presidential dollar golden dollar george washington",
  "morgan-dollar": "morgan silver dollar", "peace-dollar": "peace silver dollar",
  "draped-bust-dime": "bust dime", "draped-bust-quarter": "bust quarter", "early-half": "bust half flowing hair draped", "early-dollar": "bust dollar flowing hair draped",
  "early-2-5": "quarter eagle", "early-5": "half eagle", "early-10": "ten dollar eagle", "gold-3": "three dollar princess",
  "silver-eagle": "ase eagle", "gold-eagle-1": "age gold eagle", "gold-eagle-half": "age gold eagle",
  "gold-eagle-quarter": "age gold eagle", "gold-eagle-tenth": "age gold eagle", "gold-buffalo": "agb",
  "commem-half-silver": "commem commemorative half", "commem-half-clad": "commem commemorative half", "commem-gold-5": "commem commemorative gold five half eagle",
  "commem-gold-10": "commem commemorative gold ten eagle", "classic-commem-half": "commem commemorative early classic half", "classic-commem-gold-1": "commem commemorative gold dollar",
  "classic-commem-2-5": "commem commemorative quarter eagle", "isabella-quarter": "commem commemorative columbian exposition", "lafayette-dollar": "commem commemorative silver dollar",
  "platinum-eagle-half": "ape platinum", "platinum-eagle-quarter": "ape platinum", "platinum-eagle-tenth": "ape platinum",
  "gold-buffalo-half": "agb buffalo", "gold-buffalo-quarter": "agb buffalo", "gold-buffalo-tenth": "agb buffalo",
  "first-spouse": "first lady spouse half ounce", "atb-5oz": "atb five ounce 5oz national park puck", "uhr-double-eagle": "uhr ultra high relief saint gaudens",
  "saint-gaudens-20": "saint double eagle", "liberty-20": "double eagle", "indian-10": "eagle", "liberty-10": "eagle",
};
// Words for one date only (a 1943 steel cent, the 1909 VDB, the 1976 Bicentennial coins).
const NICK_BY_YEAR = {
  "lincoln-wheat": { 1943: "steel steelie steelies war penny wartime", 1909: "vdb", 1922: "plain no d", 1955: "double die doubled ddo" },
  "washington-clad": { 1976: "bicentennial" }, "kennedy-clad": { 1976: "bicentennial" }, "kennedy-40": { 1976: "bicentennial" },
  "ike-clad": { 1976: "bicentennial" }, "ike-40": { 1976: "bicentennial" },
  "commem-half-silver": { 1982: "george washington 250th", 1993: "bill of rights james madison" },
  "commem-half-clad": { 1986: "statue of liberty", 2025: "marine corps", 2026: "fifa world cup" },
  "commem-gold-10": { 1984: "olympic olympics los angeles", 2003: "first flight wright" },
  "classic-commem-half": { 1892: "columbian", 1954: "carver washington" },
  "classic-commem-gold-1": { 1903: "louisiana purchase", 1922: "grant" },
  "classic-commem-2-5": { 1915: "panama pacific", 1926: "sesquicentennial" },
};
// R13z-C: coins dated two ways, by year. 2026 list: only coins usmint.gov (Semiquincentennial media kit) says read "1776 ~ 2026".
const DUAL_DATE = {
  1976: ["washington-clad", "kennedy-clad", "ike-clad", "ike-40"],
  2026: ["lincoln-shield", "jefferson-nickel", "emerging-liberty-dime", "semiq-quarter", "enduring-liberty-half", "morgan-modern", "peace-modern", "silver-eagle", "gold-eagle-1", "gold-eagle-half", "gold-eagle-quarter", "gold-eagle-tenth", "gold-buffalo"],
};
const isDualDate = (typeId, year) => (DUAL_DATE[+year] || []).includes(typeId);
// R13z-F: a name that starts with the year reads like the coin ("1776–1976-S ..."). Shown only: nothing saved changes.
const dualName = (typeId, year, name) => (isDualDate(typeId, year) ? String(name).replace(new RegExp("^" + +year + "(?=$|[- ])"), "1776\u2013" + +year) : name);
// Reads a search the way the coin reads: "1776-1976-S" is 1976-S, "1776" alone is both years, "bicentennial" alone is 1976.
// years is empty for a plain search, which is returned untouched. q holds years[0] where the dual date was.
function readDualDate(query) {
  let q = String(query || "").trim().toLowerCase(), years = [], word = false;
  // R13z-E: a half-typed date ("1776-", "1776-19", "1776-1976-") keeps listing while the rest is typed.
  if (/\b1776[\s\-\u2013\u2014~\/]/.test(q)) q = q.replace(/[\s\-\u2013\u2014~\/]+$/, "");
  q = q.replace(/\b1776[\s\-\u2013\u2014~\/]+(1|19|197|2|20|202)$/, (m, part) => { years = [1976, 2026].filter((y) => String(y).startsWith(part)); return String(years[0]); });
  q = q.replace(/\b1776[\s\-\u2013\u2014~\/]+(1976|2026)(?!\d)(?:\s*[\-\u2013\u2014]\s*(cc|p|d|s|o|w)(?![a-z]))?/, (m, y, mint) => { years = [+y]; return y + (mint ? "-" + mint : ""); });
  if (!years.length) q = q.replace(/(^|\s)1776(?=$|\s|-(?:cc|p|d|s|o|w)(?:\s|$))/, (m, gap) => { years = [1976, 2026]; return gap + "1976"; });
  if (!years.length && /\bbicentennial\b/.test(q) && !/\b(1[789]|20)\d\d|\b(lincoln|cent|penny)\b/.test(q)) { years = [1976]; word = true; q = ("1976 " + q.replace(/\bbicentennial\b/, "")).trim().replace(/\s+/g, " "); }
  return { q, years, word };
}
// All search words for a type (the type list), or for one coin when its year is given (the Coins list).
function nickWords(typeId, year) {
  const by = NICK_BY_YEAR[typeId] || {};
  // Step A3b: also-called words, slab words, and (for one year) that year's design names.
  const slab = Object.entries(SLAB_WORDS).filter(([, s]) => s.types.includes(typeId)).map(([k, s]) => k + " " + s.label).join(" ");
  return (NICKNAMES[typeId] || "") + " " + (ALSO_CALLED[typeId] || "") + " " + slab + " " + (year == null || year === "" ? Object.values(by).join(" ") : (by[year] || "") + " " + designNames(typeId, year).join(" "));
}
// Step A3b: short form of a variety name: number and initials ("8 Tail Feathers" is 8tf, "Doubled Die Obverse" is ddo).
const initialsOf = (name) => String(name).trim().split(/\s+/).filter(Boolean).map((w) => (/^\d+$/.test(w) ? w : w[0])).join("").toLowerCase();
// Does a design or variety name match a typed word (the name itself, or its short form)?
const designHas = (name, w) => String(name).toLowerCase().includes(w) || (w.length > 1 && initialsOf(name) === w);
// Warning (never a block) when the year or mint mark isn't one this series was struck with.
function mintWarning(typeId, year, mint) {
  const slots = EXACT_SLOTS[typeId], t = TYPE_BY_ID[typeId], y = +year;
  if (!slots || !t || !y || y < t.start || y > t.end) return "";
  const m = mint || "P", hit = slots.find((s) => s[0] === y);
  if (!hit) return t.name + " has no listing for " + y + " in this app's date list. Check the year (you can still save).";
  return hit[1].split(" ").includes(m) ? "" : "A " + y + " " + t.name + " was struck at " + hit[1].replace(/\bP\b/, "P (no mark)").split(" ").join(", ") + ", not " + m + ". Check the mint mark (you can still save).";
}
// Does a Philadelphia coin of this type and year carry a P? (usmint.gov: war nickels, the dollar from 1979,
// nickels and up from 1980, and the 2017 cent.)
const P_FROM_1980 = ["jefferson-nickel", "jefferson-westward", "roosevelt-clad", "emerging-liberty-dime", "washington-clad", "state-quarter", "dc-territories-quarter", "atb-quarter", "women-quarter", "semiq-quarter", "youth-sports-quarter", "kennedy-clad", "enduring-liberty-half", "sacagawea-dollar", "presidential-dollar", "innovation-dollar"];
const showsP = (typeId, year) => typeId === "jefferson-war-nickel" || typeId === "sba-dollar" || (P_FROM_1980.includes(typeId) && +year >= 1980) || (typeId === "lincoln-shield" && +year === 2017);
// Report 42 F1: was this typed mint mark never made? Used to leave it out of search and to untick it on spreadsheet import.
// Lenient where a real coin could exist: S from 1968 on and W may be proofs or collector coins that the date list leaves out.
// A blank mint or Can't tell is never flagged.
function neverMade(typeId, year, mint) {
  const t = TYPE_BY_ID[typeId], y = +year || 0;
  if (!t || !mint || mint === "?") return "";
  const hit = (EXACT_SLOTS[typeId] || []).find((s) => s[0] === y);
  const made = (hit ? hit[1].split(" ") : t.mints).includes(mint)
    || (!hit && proofMintsOf(t).includes(mint))
    || (y >= 1968 && ((mint === "S" && proofMintsOf(t).includes("S")) || (t.proofMints || []).includes(mint)));
  return made ? "" : "no " + (y ? y + " " : "") + t.name + " was made with the " + mint + " mint mark. Check the mint";
}

// 12-17: the one non-proof mint that struck this type in this year, or "". Types with a year-by-year mint list
// (EXACT_SLOTS) have their own rule; the modern silver commemorative half struck only D in 1982 and W in 1993.
// A type that was only ever made at one mint (First Spouse, 2008 Gold Buffalo fractions: W) answers for every year.
const ONE_MINT_YEARS = { "commem-half-silver": { 1982: "D", 1993: "W" } };
function onlyMintFor(typeId, year) {
  const t = TYPE_BY_ID[typeId], y = +year;
  if (!t || !y || y < t.start || y > t.end || (EXACT_SLOTS[typeId] || []).some((s) => s[0] === y)) return "";
  const yr = ONE_MINT_YEARS[typeId]; if (yr) return yr[y] || "";
  return t.mints.length === 1 && t.mints[0] !== "P" ? t.mints[0] : "";
}

// Semi-key dates (step 33a): a short hand-checked list, "year|mint" (P = no mint mark). A date is here only when
// two public sources call it key or semi-key. The Key date tag (a mintage rule, coincard.js) wins over this one.
const SEMI_KEYS = {
  "morgan-dollar": ["1879|CC", "1892|S", "1893|CC"],
  "peace-dollar": ["1921|P", "1928|P"],
  "walking-liberty-half": ["1916|S", "1938|D"],
  "franklin-half": ["1949|D", "1953|P", "1955|P"],
  "barber-half": ["1913|P"],
  "barber-dime": ["1895|O"],
  "buffalo-nickel": ["1913|S", "1921|S", "1926|S"],
  "liberty-nickel": ["1886|P"],
  "lincoln-wheat": ["1909|S", "1922|D"],
};
