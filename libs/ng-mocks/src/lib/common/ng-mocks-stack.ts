import { getGlobalState } from './ng-mocks-universe';

// Each frame records the declarations customized since MockInstance.remember().
const ngMocksStack = getGlobalState<unknown[][]>('reporter-stack', () => []);

export default ngMocksStack;
