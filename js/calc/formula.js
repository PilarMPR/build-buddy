// Spreadsheet formulas. Each one is written once as text, worked out here for the app, and exported to Excel unchanged.
// Allowed: numbers, row names, name.2 for the second column, + - * / ( ) and MIN MAX ROUND SQRT.
const FN = {
  MIN: Math.min,
  MAX: Math.max,
  SQRT: Math.sqrt,
  ROUND: (x, d) => Math.floor(x * 10 ** d + 0.5) / 10 ** d,
};
const cache = new Map();

function parse(text) {
  const tokens = text.match(/[A-Za-z_]\w*(?:\.\d)?|\d+(?:\.\d+)?|[-+*/(),]/g) || [];
  if (tokens.join('') !== text.replace(/\s/g, '')) throw new Error('Cannot read the formula ' + text);
  let i = 0;
  const take = (t) => {
    if (tokens[i++] !== t) throw new Error(`Expected ${t} in ${text}`);
  };
  function atom() {
    const t = tokens[i++];
    if (t === '-') {
      const a = atom();
      return (get) => -a(get);
    }
    if (t === '(') {
      const a = sum();
      take(')');
      return a;
    }
    if (/^\d/.test(t)) return () => +t;
    if (!/^[A-Za-z_]/.test(t || '')) throw new Error('Cannot read the formula ' + text);
    if (!FN[t]) return (get) => get(t);
    take('(');
    const args = [sum()];
    while (tokens[i] === ',') {
      i++;
      args.push(sum());
    }
    take(')');
    return (get) => FN[t](...args.map((a) => a(get)));
  }
  const chain = (part, ops) => () => {
    let a = part();
    while (ops[tokens[i]]) {
      const [op, l, r] = [ops[tokens[i++]], a, part()];
      a = (get) => op(l(get), r(get));
    }
    return a;
  };
  const product = chain(atom, { '*': (a, b) => a * b, '/': (a, b) => a / b });
  const sum = chain(product, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  const f = sum();
  if (i < tokens.length) throw new Error('Cannot read the end of ' + text);
  return f;
}
export function evaluate(text, get) {
  if (!cache.has(text)) cache.set(text, parse(text));
  return cache.get(text)(get);
}
// Row names become cell addresses
export const toExcel = (text, address) => text.replace(/[A-Za-z_]\w*(?:\.\d)?/g, (t) => (FN[t] ? t : address(t)));
