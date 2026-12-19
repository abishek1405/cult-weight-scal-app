export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Main: { tab?: 'dashboard' | 'analytics' | 'history' | 'settings' } | undefined;
  Scanner: { purpose?: 'measure' | 'manage' } | undefined;
  BleDebug: undefined;
  Measure: undefined;
  ManualEntry: undefined;
  MeasurementResult: { measurementId: string; isNew?: boolean };
  BodyComposition: { measurementId?: string } | undefined;
  MeasurementDetail: { measurementId: string };
  Compare: { aId: string; bId: string };
  Profile: { profileId?: string; mode?: 'edit' | 'create' } | undefined;
  About: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
