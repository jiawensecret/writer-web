module.exports = {
  extends: require.resolve('@umijs/max/stylelint'),
  overrides: [
    {
      files: ['src/pages/orbit/index.less'],
      // Stylelint 14.8 does not recognize CSS container queries or cqw.
      rules: {
        'at-rule-no-unknown': [true, { ignoreAtRules: ['value', 'container'] }],
        'unit-no-unknown': [true, { ignoreUnits: ['rpx', 'cqw'] }],
      },
    },
  ],
};
