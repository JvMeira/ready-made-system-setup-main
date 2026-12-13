// Comparação por conteúdo; metadados de sincronização não são alterações do formulário.
const metadata = new Set(["updatedAt", "updatedBy", "syncedAt", "restoredAt", "restoredBy", "_docId", "revision", "mutationId"]);
const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
function equal(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => equal(x, b[i]));
  if (!object(a) || !object(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]));
}
export function sameSheet(a, b) {
  const clean = (x) => Object.fromEntries(Object.entries(x || {}).filter(([k]) => !metadata.has(k)));
  return equal(clean(a), clean(b));
}
// Preserva campos remotos que não foram editados localmente, inclusive atributos e haki.
export function mergeSheetChanges(latest, baseline, local) {
  const result = { ...(latest || {}) };
  for (const [key, value] of Object.entries(local || {})) {
    if (metadata.has(key) || equal(value, baseline?.[key])) continue;
    result[key] = object(value) && object(baseline?.[key])
      ? mergeSheetChanges(latest?.[key], baseline[key], value) : value;
  }
  return result;
}
