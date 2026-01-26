module.exports = function (api) {
  api.cache(true);
  const isTest = process.env.NODE_ENV === 'test';

  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
      'nativewind/babel',
    ],
    plugins: [
      // Reanimated plugin must be last (skip in test environment)
      ...(!isTest ? ['react-native-reanimated/plugin'] : []),
    ],
  };
};
