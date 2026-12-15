import readNative, { isForm } from '../func.read-native';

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

export default (element: HTMLElement & { disabled?: unknown }): boolean => {
  const disabled = element.disabled;
  if (disabled && (typeof disabled !== 'object' || !isForm(element))) {
    return true;
  }
  if (element.tagName === 'OPTION') {
    // The option's disabled property reflects only its own attribute.
    const group = element.parentElement;
    return group?.tagName === 'OPTGROUP' && (group as HTMLOptGroupElement).disabled;
  }
  if (['INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'FIELDSET'].indexOf(element.tagName) === -1) {
    return false;
  }
  let child = element;
  for (let parent = readNative(child, 'parentElement'); parent; parent = readNative(child, 'parentElement')) {
    if (parent.tagName === 'FIELDSET' && (parent as HTMLFieldSetElement).disabled && !isFirstLegend(child)) {
      return true;
    }
    child = parent;
  }
  return false;
};
