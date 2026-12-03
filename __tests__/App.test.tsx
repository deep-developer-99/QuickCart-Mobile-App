/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {GoogleSignin} from '@react-native-google-signin/google-signin';

jest.mock('../src/navigation/RootNavigator', () => {
  const ReactModule = require('react');
  const {View} = require('react-native');

  return {
    __esModule: true,
    default: () => ReactModule.createElement(View, {testID: 'mock-root-navigator'}),
  };
});

jest.mock('../src/services/pushNotifications', () => ({
  configurePushNotifications: jest.fn(async () => jest.fn()),
  handleNotificationOpen: jest.fn(),
}));

import App from '../App';

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});

test('uses the test-only Google Sign-In native mock', () => {
  expect(jest.isMockFunction(GoogleSignin.signIn)).toBe(true);
});
