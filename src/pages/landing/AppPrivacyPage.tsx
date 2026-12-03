/**
 * Privacy Policy without pricing: the public page at `/app-privacy`.
 *
 * The page the iOS app opens. `/privacy` (PrivacyPage) plus what the mobile app collects — mobile number, Google and
 * Apple sign-in, push notifications, Firebase crash and usage analytics, in-app account deletion — which Apple checks
 * against the App Privacy answers in App Store Connect. Shown standalone: no menu, footer or link back to the site.
 */
import LegalPage, { contactSection, type LegalSection } from './LegalPage';

const SECTIONS: LegalSection[] = [
  {
    title: 'Information We Collect',
    body: ['When you use our platform, we may collect:'],
    points: [
      'Name, email address, mobile number, and account details.',
      'If you sign in with Google or Apple, the name and email address that Google or Apple shares with us. With Sign in with Apple you may choose to hide your email address, in which case we receive a relay address from Apple.',
      'Selected examinations and learning preferences.',
      'Mock test attempts, scores, and performance information.',
      'Study plans, progress, and activity history.',
      'A device token used to send you push notifications in the mobile app.',
      'Crash reports and app usage information, collected through Firebase, to find and fix problems and to understand how the app is used.',
      'Basic technical information, such as device type, operating system, app version, browser, and website usage.',
    ],
  },
  {
    title: 'How We Use Your Information',
    body: ['We use this information to:'],
    points: [
      'Create and manage your account, and let you sign in with your mobile number, Google, or Apple.',
      'Provide mock tests and practice materials.',
      'Generate performance reports and personalized study plans.',
      'Track your learning progress.',
      'Send push notifications about your tests, study plan, and important service updates. You can turn notifications off at any time in your device settings.',
      'Monitor crashes and app performance, improve the platform, and provide customer support.',
      'Send important service-related updates.',
    ],
  },
  {
    title: 'Third-Party Services',
    body: [
      'We use the following services to run the website and mobile app. They process information on our behalf and under their own privacy policies:',
    ],
    points: [
      'Google Sign-In and Sign in with Apple, to sign you in.',
      'Firebase (by Google), for push notifications, crash reporting, and app usage analytics.',
    ],
  },
  {
    title: 'Data Protection',
    body: [
      'We use reasonable security measures to protect your information against unauthorized access, misuse, and disclosure.',
    ],
  },
  {
    title: 'Sharing of Information',
    body: [
      'We do not sell your personal information to advertisers.',
      'We may share necessary information with trusted service providers who help operate the platform, or when required by law.',
    ],
  },
  {
    title: 'Cookies',
    body: [
      'Our website may use cookies and similar technologies to maintain login sessions, remember preferences, and improve the user experience.',
    ],
  },
  {
    title: 'Data Retention',
    body: [
      'We retain personal information for as long as reasonably necessary to provide our services, meet legal obligations, and resolve disputes.',
    ],
  },
  {
    title: 'Your Rights',
    body: [
      'You can delete your account at any time from inside the mobile app. Deleting your account removes your personal information, except where we must keep some of it to meet legal obligations, as described under Data Retention.',
      'You may also contact us to request access to, correction of, or deletion of your personal information, subject to applicable laws.',
      'You may also contact us regarding consent, privacy concerns, or complaints.',
    ],
  },
  {
    title: "Children's Privacy",
    body: [
      'Where parental or guardian consent is required by applicable law, it must be obtained before a child uses the platform or provides personal information.',
    ],
  },
  {
    title: 'Changes to This Policy',
    body: ['We may update this Privacy Policy periodically. Any changes will be published on this page.'],
  },
  contactSection('For privacy-related questions or requests, please contact:', { plainWebsite: true }),
];

export default function AppPrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      effective="3 December 2026"
      lead="At MyGovExams, we respect your privacy and are committed to protecting your personal information. This policy covers our website and our mobile app."
      sections={SECTIONS}
      standalone
    />
  );
}
