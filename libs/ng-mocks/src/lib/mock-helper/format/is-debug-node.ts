import { MockedDebugNode } from '../../mock-render/types';

export default (value: any): value is MockedDebugNode & { nativeElement?: unknown } => {
  return !!value && typeof value === 'object' && !!(value.nativeElement || value.nativeNode);
};
