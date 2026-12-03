export const GoogleSignin = {
  configure: jest.fn(),
  hasPlayServices: jest.fn(async () => true),
  signOut: jest.fn(async () => undefined),
  signIn: jest.fn(async () => ({type: 'cancelled'})),
};

export const isSuccessResponse = (response: {type?: string}) =>
  response.type === 'success';

export const isErrorWithCode = (error: unknown): error is {code: string} =>
  typeof error === 'object' && error !== null && 'code' in error;

export const statusCodes = {
  SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
  IN_PROGRESS: 'IN_PROGRESS',
  PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
};
