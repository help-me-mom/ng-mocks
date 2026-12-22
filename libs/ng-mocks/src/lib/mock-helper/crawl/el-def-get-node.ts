import detectTextNode from './detect-text-node';

// Ivy can wrap the native node in a component view or a container.
type WrappedNode<T> = T | Array<WrappedNode<T>>;
export const unwrapNode = <T>(instance: WrappedNode<T>): T => {
  while (Array.isArray(instance)) {
    instance = instance[0];
  }
  return instance;
};

export default (node: any, parent = false) => {
  if (!parent && detectTextNode(node)) {
    return undefined;
  }
  const { _tNode, _lView, elDef, view } = node.injector;
  // The text injector already belongs to an element. A root text node has no parent
  // in its own view and must fall back to the embedded view lookup.
  const definition = parent ? (_tNode || node._debugContext?.nodeDef || elDef)?.parent : _tNode || elDef;
  if (!definition) {
    // Ivy exposes elements created by innerHTML without a template definition.
    // Their native element identifies them across different debug wrappers.
    return !parent && node.nativeNode.nodeType === 1 ? node.nativeNode : undefined;
  }

  // Repeated views share definitions. Compare the instance in the owning view.
  const instance = _lView?.[definition.index] ?? view?.nodes[definition.nodeIndex];
  return unwrapNode(instance) ?? definition;
};
