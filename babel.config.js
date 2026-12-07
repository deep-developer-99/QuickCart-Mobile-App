module.exports = api => {
  const stagingApiUrl = process.env.QUICKCART_STAGING_API_URL || '';
  const disableStagingExternals = process.env.QUICKCART_STAGING_DISABLE_EXTERNALS || '';
  api.cache.using(() => `${stagingApiUrl}|${disableStagingExternals}`);

  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [function quickCartStagingConfig({ types }) {
      return {
        visitor: {
          MemberExpression(path) {
            const expression = path.toString();
            if (expression === 'process.env.QUICKCART_STAGING_API_URL') {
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
