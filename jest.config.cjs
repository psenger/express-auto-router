module.exports = {
  projects: [
    {
      displayName: 'unit',
      clearMocks: true,
      testEnvironment: 'node',
      coverageDirectory: 'coverage',
      coveragePathIgnorePatterns: [
        '/node_modules/',
        '/test/',
        '/dist/',
      ],
      collectCoverageFrom: [
        'src/**/*.js'
      ],
      testMatch: [
        '**/test/unit/**/*.spec.js'
      ],
      setupFilesAfterEnv: [
        '<rootDir>/test/unit/setup.js'
      ],
      coverageThreshold: {
        global: {
          branches: 90,
          functions: 90,
          lines: 90,
          statements: 90
        }
      }
    }
  ],
  reporters: [
    'default',
    ['./node_modules/jest-html-reporters', {
      publicPath: 'coverage',
      filename: 'index.html',
      openReport: false
    }]
  ]
}
