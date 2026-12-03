// Anonymous usage and error measurement (ADR 0012). Import from here only.
export { captureError, initAnalytics, track } from './analytics';
export type {
  AnalyticsEventName,
  AnalyticsEvents,
  InstallOutcome,
  InstallSource,
  UsageContext,
} from './events';
