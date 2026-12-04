// Include an empty category only while the customer is viewing it.
export function categoryEntries(types, typeCounts, activeType) {
  return typeCounts.length > 0
    ? typeCounts.filter((entry) => entry.count > 0 || entry.name === activeType)
    : types.map((name) => ({ name, count: null }));
}
