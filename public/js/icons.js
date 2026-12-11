// Set ikon flat duotone berwarna (SVG 24x24), pengganti emoji.
// Pakai di JS: ico('check') atau ico('star', { color: '#ff6f6f' }). Di HTML statis: <i data-ic="check"></i>.
// Warna: --c = warna utama ikon, --d = warna detail (default putih). Bagian sekunder = warna utama 35%.
(() => {
  const M = 'style="fill:var(--c)"';
  const S = 'style="fill:var(--c);opacity:.32"';
  const D = 'style="fill:var(--d,#fff)"';
  const DS = 'style="fill:none;stroke:var(--d,#fff);stroke-width:2;stroke-linecap:round;stroke-linejoin:round"';
  const MS = 'style="fill:none;stroke:var(--c);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round"';

  const BLUE = '#3d7bfd', MINT = '#20c39a', SUN = '#f5b000', CORAL = '#ff6f6f', GRAPE = '#8c6cf2',
    ORANGE = '#ff9a3d', PINK = '#e8559b', TEAL = '#14a3c7', GREEN = '#1d9e6c', SLATE = '#5b6b80';

  const ICONS = {
    check: [MINT, `<circle cx="12" cy="12" r="10" ${M}/><path d="M7.5 12.3l3 3 6-6.3" ${DS}/>`],
    close: [SLATE, `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" ${MS}/>`],
    plus: [BLUE, `<path d="M12 5v14M5 12h14" ${MS}/>`],
    eye: [BLUE, `<path d="M12 5C6.5 5 2.7 9.3 1.5 12c1.2 2.7 5 7 10.5 7s9.3-4.3 10.5-7C21.3 9.3 17.5 5 12 5z" ${S}/><circle cx="12" cy="12" r="4.3" ${M}/><circle cx="13.4" cy="10.6" r="1.4" ${D}/>`],
    eyeoff: [SLATE, `<path d="M12 5C6.5 5 2.7 9.3 1.5 12c1.2 2.7 5 7 10.5 7s9.3-4.3 10.5-7C21.3 9.3 17.5 5 12 5z" ${S}/><circle cx="12" cy="12" r="4.3" ${M}/><path d="M3.5 3.5l17 17" ${MS}/>`],
    download: [BLUE, `<path d="M2.5 14.5h5l1.5 2.5h6l1.5-2.5h5V18a3 3 0 01-3 3H5.5a3 3 0 01-3-3z" ${S}/><path d="M12 3v9.5M7.5 8.5L12 13l4.5-4.5" ${MS}/>`],
    upload: [MINT, `<path d="M2.5 14.5h5l1.5 2.5h6l1.5-2.5h5V18a3 3 0 01-3 3H5.5a3 3 0 01-3-3z" ${S}/><path d="M12 13V3.5M7.5 7.5L12 3l4.5 4.5" ${MS}/>`],
    pencil: [ORANGE, `<path d="M15.6 4.4a2.2 2.2 0 013.1 0l.9.9a2.2 2.2 0 010 3.1L9 19l-4.6 1.1a.5.5 0 01-.6-.6L5 15z" ${M}/><path d="M13.6 6.4l4 4" ${DS}/><path d="M3.8 19.5L5 15l4 4-4.6 1.1a.5.5 0 01-.6-.6z" ${S}/>`],
    pen: [ORANGE, `<rect x="2.5" y="2.5" width="13" height="19" rx="2.5" ${S}/><path d="M6 7.5h6M6 11h4" ${MS}/><path d="M18.7 7.6a1.7 1.7 0 012.4 0l.3.3a1.7 1.7 0 010 2.4L13 18.7l-3.6 1 1-3.6z" ${M}/>`],
    key: [SUN, `<circle cx="8" cy="12" r="5.5" ${M}/><circle cx="7" cy="12" r="1.9" ${D}/><path d="M12.5 10.5H21a.8.8 0 01.8.8v1.4h-2.3v2.6h-2.8v-2.6h-4.2z" ${M}/>`],
    lock: [GRAPE, `<path d="M8 10V7.5a4 4 0 018 0V10" ${MS}/><rect x="4" y="10" width="16" height="11.5" rx="3" ${M}/><circle cx="12" cy="15.2" r="1.7" ${D}/><path d="M12 16v2" ${DS}/>`],
    trash: [CORAL, `<rect x="3" y="4" width="18" height="3.2" rx="1.6" ${S}/><path d="M9.5 2.5h5" ${MS}/><path d="M5 7.2h14l-1.1 12a2 2 0 01-2 1.8H8.1a2 2 0 01-2-1.8z" ${M}/><path d="M10 11v6M14 11v6" ${DS}/>`],
    book: [BLUE, `<path d="M4 4.5A2.5 2.5 0 016.5 2H20v16H6.5A2.5 2.5 0 004 20.5z" ${M}/><path d="M4 20.5A2.5 2.5 0 016.5 18H20v4H6.5A2.5 2.5 0 014 20.5z" ${S}/><path d="M8.5 7h7M8.5 10.5h5" ${DS}/>`],
    bookopen: [BLUE, `<path d="M2 5c3-1.5 6.5-1.5 9.5.5V21c-3-2-6.5-2-9.5-.5z" ${M}/><path d="M22 5c-3-1.5-6.5-1.5-9.5.5V21c3-2 6.5-2 9.5-.5z" ${S}/>`],
    cap: [GRAPE, `<path d="M5.5 11v4.6c0 1.8 3 3.6 6.5 3.6s6.5-1.8 6.5-3.6V11L12 14.3z" ${S}/><path d="M12 3L1.5 8.5 12 14l10.5-5.5z" ${M}/><path d="M20.8 9.2V15" ${MS}/><circle cx="20.8" cy="16.3" r="1.4" ${M}/>`],
    teacher: [MINT, `<rect x="9.5" y="2.5" width="12.5" height="9.5" rx="1.8" ${S}/><path d="M13 6h5.5M13 8.8h3.5" ${MS}/><circle cx="6.5" cy="8" r="3.2" ${M}/><path d="M1.5 21.5v-3.4A4.8 4.8 0 016.3 13.3h.4a4.8 4.8 0 014.8 4.8v3.4z" ${M}/><path d="M10 14.8l3.8-2.3" ${MS}/>`],
    user: [BLUE, `<circle cx="12" cy="8" r="4.6" ${M}/><path d="M3.5 21.5a8.5 8.5 0 0117 0z" ${S}/>`],
    userplus: [MINT, `<circle cx="10" cy="8" r="4.2" ${M}/><path d="M2.5 21.5a7.5 7.5 0 0115 0z" ${S}/><path d="M19 6.5v6M16 9.5h6" ${MS}/>`],
    family: [ORANGE, `<path d="M2 20.5V16a5 5 0 0110 0v4.5z" ${S}/><path d="M12 20.5V16a5 5 0 0110 0v4.5z" ${S}/><circle cx="7" cy="6.5" r="3" ${M}/><circle cx="17" cy="6.5" r="3" ${M}/><circle cx="12" cy="13.3" r="2.4" ${M}/><path d="M8.3 21.5a3.7 3.7 0 017.4 0z" ${M}/>`],
    gender: [GRAPE, `<circle cx="7" cy="5" r="2.6" ${M}/><path d="M4.3 9h5.4l2 7H9.3v5.5H4.7V16H2.3z" ${M}/><circle cx="17" cy="5" r="2.6" ${S}/><rect x="13.8" y="9" width="6.4" height="7.5" rx="2" ${S}/><path d="M14.8 16h4.4v5.5h-4.4z" ${S}/>`],
    school: [ORANGE, `<rect x="3.5" y="8" width="17" height="13" ${S}/><path d="M12 2.5L1.8 8.5h20.4z" ${M}/><rect x="9.8" y="14" width="4.4" height="7" rx="1" ${M}/><path d="M6.5 11.8h1.8M15.7 11.8h1.8M6.5 16h1.8M15.7 16h1.8" ${MS}/>`],
    star: [SUN, `<path d="M12 2.3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.1l-5.8 3.1 1.1-6.5L2.6 9.1l6.5-.9z" ${M}/><path d="M12 6.5l1.4 2.9" ${DS}/>`],
    clipboard: [GRAPE, `<rect x="4" y="4" width="16" height="18" rx="2.5" ${S}/><rect x="8" y="2" width="8" height="4.6" rx="1.5" ${M}/><path d="M8 11h8M8 14.5h8M8 18h5" ${MS}/>`],
    copy: [BLUE, `<path d="M16 5.5V5a2 2 0 00-2-2H5a2 2 0 00-2 2v9a2 2 0 002 2h.5" ${MS}/><rect x="8" y="8" width="13" height="13" rx="2.5" ${M}/><path d="M11.5 13h6M11.5 16.5h4" ${DS}/>`],
    note: [TEAL, `<path d="M6 2h8l6 6v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2z" ${M}/><path d="M14 2l6 6h-4a2 2 0 01-2-2z" ${S}/><path d="M8 13h8M8 17h5" ${DS}/>`],
    file: [GRAPE, `<path d="M6 2h8l6 6v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2z" ${M}/><path d="M14 2l6 6h-4a2 2 0 01-2-2z" ${S}/><path d="M8 13h8M8 17h5" ${DS}/>`],
    gear: [GRAPE, `<path d="M10.3 2h3.4l.6 2.6 1.9.8 2.3-1.4 2.4 2.4-1.4 2.3.8 1.9 2.6.6v3.4l-2.6.6-.8 1.9 1.4 2.3-2.4 2.4-2.3-1.4-1.9.8-.6 2.6h-3.4l-.6-2.6-1.9-.8-2.3 1.4-2.4-2.4 1.4-2.3-.8-1.9L2 13.7v-3.4l2.6-.6.8-1.9L4 5.5l2.4-2.4 2.3 1.4 1.9-.8z" ${M}/><circle cx="12" cy="12" r="3.4" ${D}/>`],
    filter: [BLUE, `<path d="M3 4h18l-7 8.6v6.2l-4 2.2v-8.4z" ${M}/><path d="M3 4h18l-2.5 3h-13z" ${S}/>`],
    chart: [BLUE, `<rect x="3" y="11" width="4.2" height="10" rx="1.2" ${S}/><rect x="9.9" y="6" width="4.2" height="15" rx="1.2" ${M}/><rect x="16.8" y="2.5" width="4.2" height="18.5" rx="1.2" ${S}/>`],
    trend: [MINT, `<rect x="2" y="3" width="20" height="18" rx="3.5" ${S}/><path d="M5.5 16.5l4.5-4.5 3 3 5.5-6" ${MS}/><path d="M14.5 9h4v4" ${MS}/>`],
    sheet: [GREEN, `<rect x="3" y="3" width="18" height="18" rx="3" ${M}/><path d="M3 9h18M3 15h18M9.5 9v12" ${DS}/>`],
    tag: [ORANGE, `<path d="M2.5 4.5v6.3a2 2 0 00.6 1.4l8.7 8.7a2 2 0 002.8 0l6.3-6.3a2 2 0 000-2.8L12.2 3.1a2 2 0 00-1.4-.6H4.5a2 2 0 00-2 2z" ${M}/><circle cx="7.5" cy="7.5" r="1.9" ${D}/>`],
    phone: [MINT, `<path d="M6.6 2.5l2.6.4 1.3 4.3-2 1.6a12 12 0 006.7 6.7l1.6-2 4.3 1.3.4 2.6a3 3 0 01-3 3.1A16.5 16.5 0 013.5 5.5a3 3 0 013.1-3z" ${M}/>`],
    puzzle: [GRAPE, `<rect x="2.5" y="8.5" width="15" height="13" rx="2" ${S}/><path d="M2.5 10.5a2 2 0 012-2H7a3 3 0 016 0h2.5a2 2 0 012 2V13a3 3 0 010 6v.5a2 2 0 01-2 2h-11a2 2 0 01-2-2z" ${M}/><circle cx="8" cy="15" r="1.5" ${D}/>`],
    party: [CORAL, `<path d="M3 21l4.6-13.2 8.6 8.6z" ${M}/><path d="M5.6 13.6l4.8 4.8" ${DS}/><path d="M13.5 3.5c.6 2-1 3.2-1 3.2M20.5 10.5c-2-.6-3.2 1-3.2 1M17.5 3l-.6 2.6" ${MS}/><circle cx="10" cy="4.5" r="1.4" ${S}/><circle cx="20" cy="15" r="1.4" ${S}/><circle cx="21" cy="5" r="1.2" ${M}/>`],
    cake: [PINK, `<rect x="11" y="7" width="2" height="5" rx="1" ${S}/><path d="M12 2.5c1.3 1.4 1.3 2.7 0 3.6-1.3-.9-1.3-2.2 0-3.6z" ${M}/><rect x="3" y="12" width="18" height="9.5" rx="2.2" ${M}/><path d="M3.5 15.5c1.4 1.4 2.9 1.4 4.3 0s2.9-1.4 4.2 0 2.9 1.4 4.3 0 2.9-1.4 4.2 0" ${DS}/>`],
    sun: [SUN, `<circle cx="12" cy="12" r="5" ${M}/><path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7" ${MS}/>`],
    chat: [BLUE, `<path d="M4 3h16a2 2 0 012 2v11a2 2 0 01-2 2h-9l-5 4v-4H4a2 2 0 01-2-2V5a2 2 0 012-2z" ${M}/><circle cx="8" cy="10.5" r="1.3" ${D}/><circle cx="12" cy="10.5" r="1.3" ${D}/><circle cx="16" cy="10.5" r="1.3" ${D}/>`],
    thought: [TEAL, `<path d="M7 16a4.8 4.8 0 01-.7-9.6 6 6 0 0111.2 1.1A4.3 4.3 0 0117 16z" ${M}/><circle cx="6.5" cy="19" r="1.8" ${S}/><circle cx="3.2" cy="21.6" r="1.1" ${S}/>`],
    bag: [ORANGE, `<path d="M8.5 5.5V4.5a3.5 3.5 0 017 0v1" ${MS}/><rect x="4" y="5.5" width="16" height="16.5" rx="4" ${M}/><rect x="7.5" y="13" width="9" height="6" rx="1.6" ${S}/><path d="M7.5 15h9" ${DS}/>`],
    inbox: [BLUE, `<path d="M2 13l3-9h14l3 9v6a2 2 0 01-2 2H4a2 2 0 01-2-2z" ${S}/><path d="M2 13h6l1.5 3h5l1.5-3h6v6a2 2 0 01-2 2H4a2 2 0 01-2-2z" ${M}/>`],
    calendar: [GRAPE, `<rect x="3" y="4" width="18" height="18" rx="3" ${S}/><path d="M3 7a3 3 0 013-3h12a3 3 0 013 3v3H3z" ${M}/><path d="M8 2.2v3.6M16 2.2v3.6" ${MS}/><path d="M7.2 14h1.6M11.2 14h1.6M15.2 14h1.6M7.2 18h1.6M11.2 18h1.6" ${MS}/>`],
    bulb: [SUN, `<path d="M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z" ${M}/><rect x="8.5" y="18" width="7" height="2" rx="1" ${S}/><rect x="9.5" y="21" width="5" height="1.8" rx=".9" ${S}/><path d="M10 10.2l2 2 2-2" ${DS}/>`],
    flask: [TEAL, `<path d="M9 2.5h6M10 2.5v6L4.3 18.4A2.4 2.4 0 006.4 22h11.2a2.4 2.4 0 002.1-3.6L14 8.5v-6" ${MS}/><path d="M7.3 13.5h9.4l3 4.9a2.4 2.4 0 01-2.1 3.6H6.4a2.4 2.4 0 01-2.1-3.6z" ${M}/>`],
    login: [BLUE, `<path d="M14 3h4a3 3 0 013 3v12a3 3 0 01-3 3h-4" ${MS}/><path d="M3 12h11M10 7.5l4.5 4.5-4.5 4.5" ${MS}/>`],
    logout: [SLATE, `<path d="M10 3H6a3 3 0 00-3 3v12a3 3 0 003 3h4" ${MS}/><path d="M9 12h12M17 7.5l4.5 4.5-4.5 4.5" ${MS}/>`],
    search: [BLUE, `<circle cx="10.5" cy="10.5" r="7" ${S}/><circle cx="10.5" cy="10.5" r="7" ${MS}/><path d="M15.8 15.8l5.5 5.5" ${MS}/>`],
    back: [SLATE, `<path d="M19 12H5M11 5.5L4.5 12l6.5 6.5" ${MS}/>`],
    hand: [ORANGE, `<rect x="5.8" y="8.5" width="3.2" height="8.5" rx="1.6" ${M}/><rect x="8.9" y="3" width="3.2" height="11" rx="1.6" ${M}/><rect x="12" y="2" width="3.2" height="12" rx="1.6" ${M}/><rect x="15.1" y="4" width="3.2" height="10" rx="1.6" ${M}/><path d="M5.8 13h12.5v3.4a5.6 5.6 0 01-5.6 5.6h-1.3a5.6 5.6 0 01-5.6-5.6z" ${M}/><path d="M17.6 15l2.2-3.3a1.6 1.6 0 012.6 1.8L19 18.5" ${M}/><path d="M2.5 6.5c.4-1.6 1.4-2.8 2.8-3.5M2 10c0-.8.1-1.5.4-2.2" ${S.replace('fill:var(--c);opacity:.32', 'fill:none;stroke:var(--c);stroke-width:1.8;stroke-linecap:round;opacity:.5')}/>`],
    sparkle: [SUN, `<path d="M10 2l1.8 5.2L17 9l-5.2 1.8L10 16l-1.8-5.2L3 9l5.2-1.8z" ${M}/><path d="M18 13l.9 2.6 2.6.9-2.6.9L18 20l-.9-2.6-2.6-.9 2.6-.9z" ${S}/>`],
    printer: [BLUE, `<rect x="6" y="2.5" width="12" height="6" rx="1.2" ${S}/><rect x="2" y="8" width="20" height="10" rx="2.5" ${M}/><rect x="6" y="14" width="12" height="7.5" rx="1.2" ${D}/><path d="M8.5 17h7M8.5 19.5h4" ${MS}/><circle cx="18" cy="11" r="1" ${D}/>`],
    idcard: [BLUE, `<rect x="2" y="4.5" width="20" height="15" rx="3" ${M}/><circle cx="8" cy="10.5" r="2.4" ${D}/><path d="M4.6 16.5a3.4 3.4 0 016.8 0z" ${D}/><path d="M14 10h5M14 13.5h3.5" ${DS}/>`],
    trophy: [SUN, `<path d="M7 5H3.5v1.5A3.5 3.5 0 007 10M17 5h3.5v1.5A3.5 3.5 0 0117 10" ${MS}/><path d="M7 3h10v5a5 5 0 01-10 0z" ${M}/><rect x="10.5" y="12.5" width="3" height="4.5" ${S}/><rect x="7" y="17" width="10" height="4.5" rx="1.5" ${M}/>`],
    dice: [GRAPE, `<rect x="3" y="3" width="18" height="18" rx="4.5" ${M}/><circle cx="8" cy="8" r="1.6" ${D}/><circle cx="16" cy="8" r="1.6" ${D}/><circle cx="12" cy="12" r="1.6" ${D}/><circle cx="8" cy="16" r="1.6" ${D}/><circle cx="16" cy="16" r="1.6" ${D}/>`],
    home: [ORANGE, `<path d="M12 2.8l9.7 8.2h-3.2v10h-13V11H2.3z" ${M}/><rect x="10" y="14.5" width="4" height="6.5" rx="1" ${D}/>`],
    mail: [CORAL, `<rect x="2" y="4.5" width="20" height="15" rx="3" ${M}/><path d="M3.5 7l8.5 6 8.5-6" ${DS}/>`],
    image: [MINT, `<rect x="2" y="3.5" width="20" height="17" rx="3" ${S}/><circle cx="8" cy="9" r="2.2" ${M}/><path d="M2 17l6-5.5 4.5 4 3.5-3 6 5v0a3 3 0 01-3 3H5a3 3 0 01-3-3z" ${M}/>`],
    camera: [BLUE, `<path d="M8.5 4h7l1.5 2.5H20a2 2 0 012 2V18a2 2 0 01-2 2H4a2 2 0 01-2-2V8.5a2 2 0 012-2h3z" ${M}/><circle cx="12" cy="13" r="4.2" ${D}/><circle cx="12" cy="13" r="2.2" ${S}/>`],
    external: [BLUE, `<path d="M14 3h7v7M21 3l-9 9" ${MS}/><path d="M18 14v4a3 3 0 01-3 3H6a3 3 0 01-3-3V9a3 3 0 013-3h4" ${MS}/>`],
    headphones: [BLUE, `<path d="M3.5 15v-3a8.5 8.5 0 0117 0v3" ${MS}/><rect x="2" y="13" width="5.5" height="8.5" rx="2.5" ${M}/><rect x="16.5" y="13" width="5.5" height="8.5" rx="2.5" ${M}/>`],
    speak: [CORAL, `<circle cx="9" cy="8" r="4.5" ${M}/><path d="M1.5 21.5a7.5 7.5 0 0115 0z" ${S}/><path d="M16.5 5.5a4 4 0 010 5M19.5 3a7.5 7.5 0 010 10" ${MS}/>`],
    speaker: [TEAL, `<path d="M3 10v4a1.5 1.5 0 001.5 1.5H7l7 5V3.5l-7 5H4.5A1.5 1.5 0 003 10z" ${M}/><path d="M17.5 8.5a5 5 0 010 7M20 6a8.5 8.5 0 010 12" ${MS}/>`],
    letters: [GRAPE, `<rect x="2" y="3" width="20" height="18" rx="4" ${M}/><text x="12" y="16.3" text-anchor="middle" font-size="9.5" font-weight="800" font-family="Arial, Helvetica, sans-serif" ${D}>Abc</text>`],
    brain: [PINK, `<path d="M11 3.5A3.5 3.5 0 004.5 5.5 3.5 3.5 0 002.5 11a3.5 3.5 0 001.5 5 3.5 3.5 0 005 4.5 2.6 2.6 0 002-.5z" ${M}/><path d="M13 3.5a3.5 3.5 0 016.5 2 3.5 3.5 0 012 5.5 3.5 3.5 0 01-1.5 5 3.5 3.5 0 01-5 4.5 2.6 2.6 0 01-2-.5z" ${S}/><path d="M7 9.5c1.2 0 2 .8 2 2M6.5 15c1 0 1.8-.6 2-1.5" ${DS}/>`],
    smile: [SUN, `<circle cx="12" cy="12" r="10" ${M}/><circle cx="8.6" cy="10" r="1.4" ${D}/><circle cx="15.4" cy="10" r="1.4" ${D}/><path d="M8 14.5a4.6 4.6 0 008 0" ${DS}/>`],
    question: [CORAL, `<circle cx="12" cy="12" r="10" ${M}/><path d="M9.3 9.3a2.8 2.8 0 115 1.8c-.9.9-2.3 1.3-2.3 2.9" ${DS}/><circle cx="12" cy="17.3" r="1.3" ${D}/>`],
    mic: [GRAPE, `<rect x="8.5" y="2" width="7" height="12.5" rx="3.5" ${M}/><path d="M5 11a7 7 0 0014 0M12 18v3.5M8.5 21.5h7" ${MS}/>`],
    refresh: [BLUE, `<path d="M20 11a8 8 0 00-14.3-4.6L3.5 9M4 13a8 8 0 0014.3 4.6l2.2-2.6" ${MS}/><path d="M3.5 4v5h5M20.5 20v-5h-5" ${MS}/>`],
    warning: [ORANGE, `<path d="M10.3 3.5a2 2 0 013.4 0l8.5 15a2 2 0 01-1.7 3H3.5a2 2 0 01-1.7-3z" ${M}/><path d="M12 9v5" ${DS}/><circle cx="12" cy="17.5" r="1.3" ${D}/>`],
    folder: [SUN, `<path d="M2 6a2 2 0 012-2h5.5l2 2.5H20a2 2 0 012 2V18a2 2 0 01-2 2H4a2 2 0 01-2-2z" ${S}/><path d="M2 9.5h20V18a2 2 0 01-2 2H4a2 2 0 01-2-2z" ${M}/>`],
    spin: [BLUE, `<circle cx="12" cy="12" r="9" style="fill:none;stroke:var(--c);stroke-width:3;opacity:.25"/><path d="M21 12a9 9 0 00-9-9" style="fill:none;stroke:var(--c);stroke-width:3;stroke-linecap:round"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur=".8s" repeatCount="indefinite"/></path>`],
  };

  // ico(nama, { color, cls, title }) -> string SVG
  window.ico = function ico(name, o = {}) {
    const d = ICONS[name] || ICONS.star;
    const label = o.title ? ` role="img" aria-label="${String(o.title).replace(/"/g, '&quot;')}"` : ' aria-hidden="true"';
    return `<svg class="ico ico-${ICONS[name] ? name : 'star'}${o.cls ? ' ' + o.cls : ''}" viewBox="0 0 24 24"${label} focusable="false" style="--c:${o.color || d[0]}">${d[1]}</svg>`;
  };
  window.ICON_NAMES = Object.keys(ICONS);

  // Ganti <i data-ic="nama"></i> di HTML statis dengan SVG
  window.hydrateIcons = function hydrateIcons(root = document) {
    root.querySelectorAll('i[data-ic]').forEach((el) => {
      const span = document.createElement('span');
      span.innerHTML = window.ico(el.dataset.ic, { color: el.dataset.color });
      el.replaceWith(span.firstChild);
    });
  };
  // Script dimuat di akhir <body>, jadi HTML di atasnya sudah ada: render sekarang, dan sekali lagi saat DOM siap
  window.hydrateIcons();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => window.hydrateIcons());
})();
