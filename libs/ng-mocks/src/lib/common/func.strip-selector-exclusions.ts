export const selectorExclusion = /:not\(([^)]+)\)/g;

export default (selector: string): string => selector.replace(selectorExclusion, '');
