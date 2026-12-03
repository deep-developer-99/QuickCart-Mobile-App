module.exports = {
  preset: '@react-native/jest-preset',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-native-async-storage|@react-navigation|@reduxjs/toolkit|immer|react-redux|redux)/)',
  ],
  moduleNameMapper: {
    '^@react-native-google-signin/google-signin$':
      '<rootDir>/__mocks__/googleSignin.ts',
  },
};
