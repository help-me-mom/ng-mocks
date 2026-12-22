export default (value: any): value is HTMLElement => {
  return !!value && typeof value === 'object' && 'innerHTML' in value;
};
