module.exports = api => {
  const stagingEnabled = process.env.QUICKCART_STAGING_ENABLED || '';
  const stagingApiUrl = process.env.QUICKCART_STAGING_API_URL || '';
  const disableStagingExternals = process.env.QUICKCART_STAGING_DISABLE_EXTERNALS || '';
  api.cache.using(() => `${stagingEnabled}|${stagingApiUrl}|${disableStagingExternals}`);

  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [function quickCartStagingConfig({ types }) {
      return {
        visitor: {
          MemberExpression(path) {
            const expression = path.toString();
            if (expression === 'process.env.QUICKCART_STAGING_ENABLED') {
              path.replaceWith(types.stringLiteral(stagingEnabled));
            } else if (expression === 'process.env.QUICKCART_STAGING_API_URL') {
              path.replaceWith(types.stringLiteral(stagingApiUrl));
            } else if (expression === 'process.env.QUICKCART_STAGING_DISABLE_EXTERNALS') {
              path.replaceWith(types.stringLiteral(disableStagingExternals));
            }
          },
        },
      };
    }],
  };
};
