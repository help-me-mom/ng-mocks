import detectTextNode from './detect-text-node';

export default (node: any, parent = false) => {
  if (!parent && detectTextNode(node)) {
    return undefined;
  }
  const { _tNode, _lView, elDef, view } = node.injector;
  const definition = parent ? _tNode?.parent || elDef?.parent : _tNode || elDef;
  if (!definition) {
    return undefined;
  }

  // Repeated views share definitions. Compare the instance in the owning view.
  let instance = _lView?.[definition.index] ?? view?.nodes[definition.nodeIndex];
  // Ivy can wrap the native node in a component view or a container.
  while (Array.isArray(instance)) {
    instance = instance[0];
  }
  return instance ?? definition;
};
