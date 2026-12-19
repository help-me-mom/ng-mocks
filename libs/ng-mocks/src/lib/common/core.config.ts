export default {
  flags: ['cacheModule', 'cacheComponent', 'cacheDirective', 'cacheProvider', 'correctModuleExports'],
  mockRenderCacheSize: 25,
  onMockBuilderMissingDependency: 'throw',
  onMockInstanceRestoreNeed: 'warn',
  onTestBedFlushNeed: 'warn',

  dependencies: [
    'declarations',
    'hostDirectives',
    'entryComponents',
    'bootstrap',
    'providers',
    'viewProviders',
    'imports',
    'exports',
  ] as const,
};
