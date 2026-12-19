module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    /**
     * Styles are derived from the theme at render time (colours flip between
     * dark and light, accents follow a metric's band), so they cannot live in
     * a frozen StyleSheet. The rule would only push that logic one level away.
     */
    'react-native/no-inline-styles': 'off',
  },
  overrides: [
    {
      /**
       * Binary protocol code. Bit manipulation is the entire point of these
       * files; flagging every shift and mask buries real findings.
       */
      files: [
        'src/utils/format.ts',
        'src/constants/protocol.ts',
        'src/services/bluetooth/**/*.ts',
        'src/__tests__/cultFrame.test.ts',
      ],
      rules: { 'no-bitwise': 'off' },
    },
    {
      files: ['src/__tests__/**/*.ts'],
      env: { jest: true },
    },
  ],
};
