// Line icons, drawn on a 24 by 24 grid.
const PATHS = {
  buddy: 'M12 3l2.5 6 6.500.5-5 4.200 1.600 6.300L12 16.500 6.400 20 8 13.700 3 9.500 9.500 9z',
  build: 'M14 4h6v6L9 21l-3-3L17 7M5 14l5 5M4 20l2-2',
  tree: 'M12 21v-7M12 14L6 9M12 14l6-5M12 14V6M6 9a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM12 6a2 2 0 100-4 2 2 0 000 4z',
  numbers: 'M4 4h16v16H4zM4 10h16M10 4v16',
  story: 'M5 4h9a4 4 0 014 4v12H8a3 3 0 01-3-3zM9 9h5M9 13h5',
  skill: 'M12 3l7 6-7 12L5 9zM5 9h14',
  support: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v8M8 12h8',
  spirit: 'M12 3c4 5 6 7 6 11a6 6 0 01-12 0c0-4 2-6 6-11z',
  rune: 'M7 3h10l3 9-3 9H7l-3-9zM12 7v10M12 10l3-2M12 13l-3-2',
  item: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  paste: 'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4',
  uni: 'M4 18h16M4 18L3 7l5 4 4-7 4 7 5-4-1 11',
  photo: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z',
  level: 'M12 20V5M6 11l6-6 6 6',
  look: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5',
  orb: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8.500 9.500a4 4 0 013.500-2.500',
  drop: 'M9 3h6M10 3v5l-4 7a4 4 0 003.500 6h5a4 4 0 003.500-6l-4-7V3M8 15h8',
  omen: 'M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7zM12 15a3 3 0 100-6 3 3 0 000 6z',
  other: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14',
  ask: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5',
};
export const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
