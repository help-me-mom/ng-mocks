import helperExtractMethodsFromPrototype from './helper.extract-methods-from-prototype';

export default <T>(service: T): Array<string | symbol> => {
  const result: Array<string | symbol> = [];
  helperExtractMethodsFromPrototype(service, result);

  return result;
};
