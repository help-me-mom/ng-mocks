import { DirectiveIo, DirectiveIoParsed } from './core.types';

const normalize = ({ name, alias, required, isSignal, transform }: DirectiveIoParsed): DirectiveIoParsed => {
  const metadata = {
    ...(required === undefined ? {} : { required }),
    ...(isSignal === undefined ? {} : { isSignal }),
    ...(transform === undefined ? {} : { transform }),
  };

  if (name === alias || !alias) {
    return { name, ...metadata };
  }

  return { name, alias, ...metadata };
};

export default function funcDirectiveIoParse(param: DirectiveIo): DirectiveIoParsed {
  if (typeof param === 'string') {
    const [name, alias] = param.split(':').map(v => v.trim());
    return normalize({ name, alias });
  }

  return normalize(param);
}

export const findBinding = (
  definitions: DirectiveIo[] = [],
  name: string,
  privateName = false,
): DirectiveIoParsed | undefined => {
  for (const definition of definitions) {
    const binding = funcDirectiveIoParse(definition);
    if ((privateName ? binding.name : binding.alias || binding.name) === name) {
      return binding;
    }
  }

  return undefined;
};
