/* eslint-disable max-lines-per-function */

import path from 'node:path';

import { Config } from 'karma';
import { executablePath } from 'puppeteer';
import { TsconfigPathsPlugin } from 'tsconfig-paths-webpack-plugin';

const suite: any[] = [];
if (!process.env.KARMA_SUITE) {
  suite.push(
    {
      pattern: './libs/ng-mocks/src/lib/**/*.ts',
      watched: false,
    },
    {
      pattern: './examples/**/*.ts',
      watched: false,
    },
    {
      pattern: './tests/**/*.ts',
      watched: false,
    },
  );
} else if (process.env.KARMA_SUITE === 'perf') {
  suite.push({
    pattern: './tests-performance/**/*.ts',
    watched: false,
  });
} else {
  suite.push({
    pattern: process.env.KARMA_SUITE,
    watched: false,
  });
}

export default async (config: Config) => {
  process.env.CHROME_BIN = await executablePath();

  config.set({
    autoWatch: false,
    browsers: ['ChromeCi'],
    client: {
      clearContext: false,
      jasmine: {
        random: false,
      },
    },
    colors: true,
    coverageReporter: {
      dir: './test-reports/coverage',
      reporters: [
        { type: 'lcovonly', subdir: '.', file: 'lcov.info' },
        { type: 'html', subdir: '.' },
      ],
    },
    customLaunchers: {
      ChromeCi: {
        base: 'ChromeHeadless',
        flags: [
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-infobars',
          '--disable-notifications',
          '--disable-translate',
          '--enable-logging=stderr',
          '--headless',
          '--mute-audio',
          '--no-sandbox',
          '--remote-debugging-address=0.0.0.0',
          '--remote-debugging-port=9222',
        ],
      },
    },
    exclude: [
      './tests/issue-1596/**/*.ts',
      './tests/issue-296/**/*.ts',
      './tests/issue-736/**/*.ts',
      './tests/issue-15340/component-factory-resolver.spec.ts',
      './tests/issue-15340/late-factory.spec.ts',
      './tests/ng-mocks-change/dynamic-listeners-factory.spec.ts',
      './tests/ng-mocks-crawl/factory-projection.spec.ts',
      './tests/ng-mocks-global-replace/owner-interpolation.spec.ts',
      './tests/issue-14898/experimental.spec.ts',
    ],
    files: [
      { pattern: './empty.ts', watched: false },
      { pattern: './test.ts', watched: false },
      {
        pattern: './libs/ng-mocks/src/index.ts',
        watched: false,
      },
      {
        pattern: './libs/ng-mocks/src/lib/**/!(*.spec|*.fixtures).ts',
        watched: false,
      },
      ...suite,
    ],
    frameworks: ['jasmine', 'webpack'],
    junitReporter: {
      outputDir: './test-reports',
      outputFile: 'specs-junit.xml',
      useBrowserName: false,
    },
    logLevel: config.LOG_INFO,
    port: 9876,
    preprocessors: {
      '**/*.ts': ['webpack', 'sourcemap'],
    },
    reporters: ['dots', ...(process.env.WITH_COVERAGE === undefined ? [] : ['junit', 'coverage'])],
    singleRun: true,
    webpack: {
      devtool: 'eval-source-map',
      module: {
        rules: [
          ...(process.env.WITH_COVERAGE === undefined
            ? []
            : [
                {
                  exclude: [/\.spec\.ts$/, /\.fixtures\.ts$/],
                  include: /\/libs\/ng-mocks\/src\//,
                  test: /\.tsx?$/,
                  use: {
                    loader: '@jsdevtools/coverage-istanbul-loader',
                  },
                },
              ]),
          {
            test: /\.tsx?$/,
            use: [
              {
                loader: 'ts-loader',
                options: {
                  configFile: path.resolve('./tsconfig.json'),
                  transpileOnly: true,
                },
              },
            ],
          },
        ],
      },
      resolve: {
        extensions: ['.js', '.cjs', '.mjs', '.ts', '.json'],
        plugins: [
          new TsconfigPathsPlugin({
            configFile: path.resolve('./tsconfig.json'),
          }),
        ],
      },
    },
    webpackMiddleware: {},
  });
};
