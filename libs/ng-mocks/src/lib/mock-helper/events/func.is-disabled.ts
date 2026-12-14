// Older DOM test runners disagree on :disabled for descendants of fieldsets.
const isFirstLegend = (child: Element): boolean => {
  if (child.tagName !== 'LEGEND') {
    return false;
  }
  for (let sibling = child.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
    if (sibling.tagName === 'LEGEND') {
      return false;
    }
  }
  return true;
};

export default (element: HTMLElement & { disabled?: boolean }): boolean => {
  if (element.disabled) {
    return true;
  }
  if (['INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'FIELDSET'].indexOf(element.tagName) === -1) {
    return false;
  }
  let child = element;
  while (child.parentElement) {
    const parent = child.parentElement;
    if (parent.tagName === 'FIELDSET' && (parent as HTMLFieldSetElement).disabled && !isFirstLegend(child)) {
      return true;
    }
    child = parent;
  }
  return false;
};
