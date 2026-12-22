const path = require('node:path');

const MinimizerPlugin = require('minimizer-webpack-plugin');
const { BannerPlugin, Compilation, DefinePlugin } = require('webpack');

class AngularImportOrderPlugin {
  apply(compiler) {
    const { filename } = compiler.options.output;
    compiler.hooks.thisCompilation.tap(AngularImportOrderPlugin.name, compilation => {
      compilation.hooks.processAssets.tap(
        {
          name: AngularImportOrderPlugin.name,
          stage: Compilation.PROCESS_ASSETS_STAGE_REPORT,
        },
        () => {
          const source = compilation.getAsset(filename)?.source.source().toString() ?? '';
          const coreTestingIndex = source.indexOf('@angular/core/testing');
          const commonIndex = source.indexOf('@angular/common');

          if (coreTestingIndex === -1 || commonIndex === -1 || coreTestingIndex > commonIndex) {
            throw new Error(`${filename} must load @angular/core/testing before @angular/common`);
          }
        },
      );
    });
  }
}

// Webpack can reorder externals. Angular testing must register the JIT facade
// before Angular common evaluates its partially compiled declarations.
const angularImportOrder = banner => [new BannerPlugin({ banner, raw: true }), new AngularImportOrderPlugin()];

const maxBundleSize = 5 * 1024 * 1024;
const performance = {
  hints: 'error',
  maxAssetSize: maxBundleSize,
  maxEntrypointSize: maxBundleSize,
};

// Development builds still discard unused helpers, while keeping names and formatting.
const developmentOptions = {
  compress: { defaults: false, dead_code: true, unused: true, side_effects: true },
  mangle: false,
  format: { beautify: true, comments: false, indent_level: 2 },
};

const optimization = (format = {}) => ({
  // Separate scopes let the minifier remove unused tslib helpers.
  concatenateModules: false,
  // Avoid repeating full module paths in development UMD imports too.
  moduleIds: 'deterministic',
  // Shorten internal export references without changing public names.
  mangleExports: 'deterministic',
  usedExports: true,
  // Webpack 5.114's default minifier shadows the loop initializer in MockInstance.restore().
  minimize: true,
  minimizer: [
    new MinimizerPlugin({
      minify: {
        implementation: MinimizerPlugin.terserMinify,
        options: process.env.MODE === 'development' ? developmentOptions : { compress: { passes: 2 }, format },
      },
    }),
  ],
});

module.exports = [
  {
    mode: process.env.MODE || 'production',
    devtool: !process.env.MODE && 'source-map',
    entry: './libs/ng-mocks/src/index.ts',
    target: ['web', 'es3'],
    output: {
      path: path.resolve(__dirname, './dist/libs/ng-mocks/'),
      filename: 'index.js',
      library: {
        type: 'umd',
      },
      globalObject: 'this',
    },
    externals: /^@angular\//,
    performance,
    optimization: optimization(),
    plugins: angularImportOrder(
      "if (typeof exports === 'object' && typeof module === 'object') require('@angular/core/testing');",
    ),
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          use: [
            {
              loader: 'ts-loader',
              options: {
                compilerOptions: {
                  downlevelIteration: true,
                  ignoreDeprecations: '6.0',
                  // Keep helper imports static so webpack can discard unused tslib exports.
                  module: 'ES2015',
                  moduleResolution: 'bundler',
                },
                configFile: path.resolve(__dirname, './libs/ng-mocks/tsconfig.json'),
                transpileOnly: true,
              },
            },
          ],
        },
      ],
    },
    resolve: {
      extensions: ['.js', '.cjs', '.mjs', '.ts', '.json'],
    },
  },
  {
    mode: process.env.MODE || 'production',
    devtool: !process.env.MODE && 'source-map',
    entry: './libs/ng-mocks/src/index.ts',
    target: ['web', 'es2015'],
    experiments: {
      outputModule: true,
    },
    output: {
      path: path.resolve(__dirname, './dist/libs/ng-mocks/'),
      filename: 'index.mjs',
      environment: {
        // Angular 14 can concatenate ESM package sources into one scope.
        // Generated lexical bindings would collide when the bundle is included more than once.
        const: false,
        let: false,
      },
      library: {
        type: 'module',
      },
      globalObject: 'this',
    },
    externals: /^@angular\//,
    performance,
    optimization: optimization({ preserve_annotations: true }),
    plugins: [
      ...angularImportOrder("import '@angular/core/testing';"),
      // Only native ESM can access Jest's registry through import.meta.
      new DefinePlugin({ ngMocksJestEsm: 'import.meta.jest' }),
    ],
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          use: [
            {
              loader: 'ts-loader',
              options: {
                configFile: path.resolve(__dirname, './libs/ng-mocks/tsconfig.json'),
                compilerOptions: {
                  module: 'ES2015',
                  moduleResolution: 'bundler',
                  target: 'ES2015',
                },
                transpileOnly: true,
              },
            },
          ],
        },
      ],
    },
    resolve: {
      extensions: ['.js', '.cjs', '.mjs', '.ts', '.json'],
    },
  },
];
