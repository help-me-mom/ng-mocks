// A remaining :not() means that all its attributes matched the wrapper bindings.
export default (selector: string): string => selector.replace(/:not\([^)]+\)/g, '');
