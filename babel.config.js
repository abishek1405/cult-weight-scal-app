module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    // Must stay last: Reanimated 4 is driven by the worklets Babel plugin.
    'react-native-worklets/plugin',
  ],
};
