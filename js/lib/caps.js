// What the host page can offer. Inside a Claude artifact window.claude gives shared rooms, a database, Claude and voices.
// On GitHub Pages none of that exists and each caller falls back (peer-to-peer rooms, local storage, browser voices).
export const inClaude = !!(window.claude && typeof window.claude.use === 'function');
const got = {};
export function cap(name) {
  if (!inClaude) return Promise.resolve(null);
  return (got[name] ??= Promise.race([Promise.resolve().then(() => window.claude.use(name)).catch(() => null), new Promise((r) => setTimeout(() => r(null), 65000))]));
}
