// Angular treats punctuation inside an attribute as part of its value.
export default (selector: string, visit?: (negative: string) => void): string =>
  selector.replace(/\[[^\]]*\]|:not\(((?:\[[^\]]*\]|[^[)])+)\)/g, (part, negative?: string) => {
    if (!negative) {
      return part;
    }
    visit?.(negative);
    return '';
  });
