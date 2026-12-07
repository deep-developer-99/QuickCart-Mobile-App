const PRODUCTION_API_BASE_URL = 'https://quickcart-bxod.onrender.com/api';

declare const process: {
  env: {
    QUICKCART_STAGING_ENABLED?: string;
    QUICKCART_STAGING_API_URL?: string;
    QUICKCART_STAGING_DISABLE_EXTERNALS?: string;
  };
};

const stagingEnabled =
  __DEV__ && process.env.QUICKCART_STAGING_ENABLED === 'true';

const stagingApiUrl = stagingEnabled
  ? process.env.QUICKCART_STAGING_API_URL?.trim()
  : undefined;

const normalizeApiBaseUrl = (value: string) => {
  const trimmed = value.replace(/\/+$/, '');
  return /\/api$/i.test(trimmed) ? trimmed : `${trimmed}/api`;
};

export const API_BASE_URL = stagingApiUrl
  ? normalizeApiBaseUrl(stagingApiUrl)
  : PRODUCTION_API_BASE_URL;

export const stagingExternalIntegrationsDisabled = stagingEnabled
  && process.env.QUICKCART_STAGING_DISABLE_EXTERNALS === 'true';
