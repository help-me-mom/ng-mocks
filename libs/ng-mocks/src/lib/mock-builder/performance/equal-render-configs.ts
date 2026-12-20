import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';

import equalVariables, { CompareField, isObject } from './equal-variables';

type Compare = (previous: unknown, current: unknown) => boolean;

// Getters belong to the render phase. Their current values cannot establish cache equivalence.
const equalField = (previous: object, current: object, key: string, compare: Compare) => {
  const left = helperExtractPropertyDescriptor(previous, key);
  const right = helperExtractPropertyDescriptor(current, key);
  return !left?.get && !right?.get && compare(left?.value, right?.value);
};

const equalVariable: CompareField = (previous, current, key) => equalField(previous, current, key, Object.is);
const equalContextVariables: Compare = (previous, current) => equalVariables(previous, current, equalVariable);

const equalContext: Compare = (previous, current) =>
  Object.is(previous, current) ||
  (isObject(previous) &&
    isObject(current) &&
    equalField(previous, current, '$implicit', Object.is) &&
    equalField(previous, current, 'variables', equalContextVariables));

const equalBlock: CompareField = (previous, current, key) => equalField(previous, current, key, equalContext);

// A directive takes one context. A component takes a context per named template.
export default (previous: unknown, current: unknown): boolean =>
  equalContext(previous, current) && equalVariables(previous, current, equalBlock);
