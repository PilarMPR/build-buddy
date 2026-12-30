// The state every module shares. Only this file creates it.
export const app = {
  S: { list: {}, cur: null }, // every saved build, and which one is open
  B: null, // the open build
  T: null, // its totals, worked out in strip()
  P: null, // its problems
  X: null, // extra game data: monsters, areas, essences and more
  LAST: null, // what changed last, so the ideas can follow on from it
  ACTS: [], // the changes behind the buttons on screen
  found: null, // the item or gem being checked
  craft: null, // the item open on Craft, see screens/craft.js
  shot: null, // the photo being read
  info: null, // the passive shown on the tree
  past: null, // the moment in the order shown on the tree, see screens/tree.js
  attr: 0, // what a new attribute passive gives
  mode: 'main', // which tree is shown
  treeUndo: [],
  cmp: '', // the build to compare with
  ready: false,
  dFail: false,
  gFail: false,
};
// Buttons say data-act="name". Each module adds the names it handles.
export const act = {};
