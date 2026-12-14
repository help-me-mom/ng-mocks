// Older runtimes and patched toString implementations can reject callable proxies.
export default (value: object): string => {
  try {
    return Function.prototype.toString.call(value);
  } catch {
    return '';
  }
};
