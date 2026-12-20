// Small original spot illustrations. The adjacent title carries the meaning.
const drawings = {
  u01: `<g transform="rotate(-16 50 50)"><circle cx="50" cy="50" r="36" fill="#fffdf6"/><path d="M37 45 50 35 64 45 59 61H42ZM39 16 50 24 61 16M16 39 27 41 22 55 14 53M84 39 73 41 78 55 86 53M27 77 32 67 44 76 41 85M73 77 68 67 56 76 59 85" fill="currentColor"/><path d="M50 24V35M27 41 37 45M73 41 64 45M32 67 42 61M68 67 59 61M22 55 32 67M78 55 68 67M44 76H56M27 41 39 16M73 41 61 16" stroke-width="2"/></g>`,
  u02: `<path d="M38 26V15Q50 6 62 15V26M25 51H15V78H33M75 51H85V78H68" fill="#ffcc57"/><rect x="22" y="21" width="56" height="65" rx="16" fill="#fc835b"/><path d="M23 41H77M66 41V49"/><rect x="32" y="55" width="36" height="23" rx="6" fill="#ffda69"/><path d="M33 63H67"/><path d="M46 30H55" stroke="#fff" stroke-width="5"/>`,
  u03: `<path d="M10 55 31 44 51 55V78L31 89 10 78Z" fill="#ffca4b"/><path d="M51 55 71 44 91 55V78L71 89 51 78Z" fill="#6ec7ea"/><path d="M30 22 51 11 72 22V45L51 56 30 45Z" fill="#fa815b"/><path d="M30 22 51 34 72 22M51 34V56M10 55 31 66 51 55 71 66 91 55M31 66V89M71 66V89"/><path d="M35 21 51 13 67 21 51 30Z" fill="#ffb28e" stroke="none"/>`,
  u04: `<g transform="rotate(32 50 50)"><path d="M23 12H49V72L36 92 23 72Z" fill="#ffd45c"/><path d="M23 72 36 92 49 72Z" fill="#fff5d5"/><path d="M31 85H41L36 92Z" fill="currentColor"/><rect x="23" y="9" width="26" height="16" rx="4" fill="#ff886a"/><path d="M23 32H49M36 34V69"/><rect x="57" y="18" width="21" height="68" rx="4" fill="#79d7c6"/><path d="M58 29H68M58 40H64M58 51H68M58 62H64M58 73H68"/></g>`,
  u05: `<circle cx="25" cy="30" r="13" fill="#ffaf48"/><circle cx="75" cy="30" r="13" fill="#ffaf48"/><path d="M50 18C7 17 2 82 50 83 98 82 93 17 50 18Z" fill="#ffac46"/><path d="M50 20V35M34 22 39 31M66 22 61 31M18 45 29 49M82 45 71 49M18 59 28 58M82 59 72 58" stroke-width="5"/><path d="M50 59C27 44 24 76 50 77 76 76 73 44 50 59" fill="#fff7d9"/><path d="M46 57H54L50 62Z" fill="currentColor"/><path d="M39 45V49M61 45V49" stroke-width="5"/>`,
  u06: `<g transform="rotate(-8 50 50)"><rect x="13" y="12" width="74" height="77" rx="5" fill="#fffcf4"/><path d="M20 20H80V73H20Z" fill="#a4dffc"/><path d="M21 71Q37 34 55 73M48 73Q62 42 79 72" fill="#ee8053"/><circle cx="37" cy="42" r="14" fill="#ffcc91"/><circle cx="63" cy="50" r="12" fill="#f3a268"/><path d="M23 40Q29 19 47 32L51 40 35 36 28 42Z" fill="currentColor"/><path d="M52 48Q57 31 73 41L75 48 65 43 57 48Z" fill="#965a3b"/><path d="M30 81H48"/></g>`,
  u07: `<path d="M14 66H86V76H14ZM24 76V88M76 76V88" fill="#eda16a"/><rect x="24" y="14" width="52" height="40" rx="5" fill="#fffef6"/><path d="M31 21H69V45H31Z" fill="#6cc9ed"/><path d="M45 54 42 65H58L55 54M37 34 43 28M43 40 55 28M74 66V56H84V66"/>`,
  u09:
    `<path d="M31 89 50 47 69 89M23 89H77"/><circle cx="50" cy="45" r="31" fill="#fff9df"/><path d="M50 14V76M19 45H81M28 23 72 67M28 67 72 23"/><circle cx="50" cy="45" r="9" fill="#ffcf4e"/>` +
    [
      [50, 14],
      [80, 40],
      [70, 69],
      [30, 69],
      [20, 40],
    ]
      .map(
        ([x, y], i) =>
          `<circle cx="${x}" cy="${y}" r="8" fill="${i % 2 ? "#63cdb4" : "#fa825b"}"/>`,
      )
      .join(""),
  u10: `<path d="M17 49 19 15 40 31Q50 27 60 31L81 15 83 49Q93 84 50 84 7 84 17 49" fill="#fff9ea"/><path d="M19 40 21 18 39 32 30 46Z" fill="#f39c50" stroke="none"/><path d="M36 50V55M64 50V55" stroke-width="5"/><path d="M46 60H54L50 64Z" fill="#ff9179"/><path d="M41 66Q45 73 50 65 55 73 59 66M27 60 8 56M26 67 9 70M73 60 92 56M74 67 91 70"/>`,
  u11: `<path d="M50 27V15M16 44H9V64H16M84 44H91V64H84"/><circle cx="50" cy="14" r="6" fill="#ff865b"/><rect x="16" y="26" width="68" height="56" rx="14" fill="#82d8dd"/><rect x="25" y="36" width="50" height="27" rx="10" fill="currentColor"/><path d="M38 47V53M62 47V53" stroke="#ffda52" stroke-width="6"/><path d="M40 71H60"/>`,
  u12: `<path d="M9 85H92M13 84V39H43V84" fill="#f57e57"/><path d="M37 84V16H69V84" fill="#fffcee"/><path d="M62 84V48H88V84" fill="#ffd15a"/><path d="M46 27H49M57 27H60M46 39H49M57 39H60M46 51H49M57 51H60M22 51H27M22 63H27M72 59H78M72 71H78" stroke-width="5"/><path d="M45 84V65H56V84" fill="#69cdbb"/>`,
  u13: `<path d="M19 44 50 17 81 44V85H19Z" fill="#fffbed"/><path d="M66 27V15H78V39M8 44 50 9 92 44 85 53 50 24 15 53Z" fill="#fb865a"/><path d="M33 85V58H50V85" fill="#55cbb2"/><path d="M59 57H73V71H59Z" fill="#90dbfc"/><circle cx="50" cy="41" r="6" fill="#ffda59"/>`,
};
export function art(id) {
  return `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${drawings[id] || drawings.u01}</svg>`;
}
const icons = {
  back: "M20 12H4m7-7-7 7 7 7",
  next: "M4 12h16m-7-7 7 7-7 7",
  sound: "M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14",
  check: "m4 12 5 5L20 6",
  book: "M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14",
  person: "M5 21v-2a7 6 0 0 1 14 0v2M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0",
  exit: "M6 6l12 12M6 18 18 6",
  again: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  share: "M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2",
  spark: "M12 2q2 9 10 10-8 1-10 10Q10 13 2 12 10 11 12 2Z",
};
export const icon = (name) =>
  `<svg width="20" height="20" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="${icons[name]}"/></svg>`;
