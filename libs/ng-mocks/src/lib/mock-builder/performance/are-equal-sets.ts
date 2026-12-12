export default (source: Set<unknown>, destination: Set<unknown>): boolean => {
  if (!destination || destination.size !== source.size) {
    return false;
  }
  // Angular resolves providers in import order. Compilation callbacks also run in insertion order.
  const values = destination.values();
  for (const value of source) {
    if (value !== values.next().value) {
      return false;
    }
  }

  return true;
};
