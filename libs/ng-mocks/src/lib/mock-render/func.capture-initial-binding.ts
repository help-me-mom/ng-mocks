// During the first transform Angular has cached this raw value. Later bindings still
// match the blueprint. Their order and slot count can differ from the input list.
export default (view: unknown[] | null, initial: unknown): (() => void) | undefined => {
  const template = view?.[1] as
    { bindingStartIndex: number; expandoStartIndex: number; blueprint: unknown[] } | undefined;
  if (!view || !template || !Array.isArray(template.blueprint)) {
    return undefined;
  }

  for (let slot = template.expandoStartIndex - 1; slot >= template.bindingStartIndex; slot -= 1) {
    if (view[slot] !== template.blueprint[slot]) {
      // The first explicit write must run the transform even if it matches the initializer.
      return () => {
        if (Object.is(view[slot], initial)) {
          view[slot] = template.blueprint[slot];
        }
      };
    }
  }

  return undefined;
};
