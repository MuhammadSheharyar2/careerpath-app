// Privacy policy and terms of service (needed for Google sign-in)
import { Screen } from '../components/ui';

const Section = ({ title, children }) => (
  <div className="stack-sm"><h3>{title}</h3><p className="muted">{children}</p></div>
);

export function Privacy() {
  return (
    <Screen title="Privacy Policy">
      <h1>Privacy Policy</h1>
      <p className="muted small">CareerPath · Last updated: December 2026</p>
      <Section title="What we collect">
        Your name and email address (from registration or Google sign-in), and the information you enter in the app:
        academic marks, assessment answers, parent questionnaire answers and saved universities.
      </Section>
      <Section title="Why we use it">
        Only to show you career recommendations and university suggestions, and to let a linked parent see their
        child's progress. We do not sell or share your data, and we do not show ads.
      </Section>
      <Section title="Google sign-in">
        If you sign in with Google we receive only your name, email address and profile picture. We never see your
        Google password.
      </Section>
      <Section title="Who can see your data">
        You, a parent you have linked with your code, and the app administrator. Data is stored securely with
        Supabase and protected by access rules.
      </Section>
      <Section title="Deleting your data">
        Contact the app administrator through the email on the Google sign-in screen and your account and data will be
        deleted.
      </Section>
      <Section title="Note">
        CareerPath is a university project (Applied HCI). Recommendations are guidance, not a final decision.
      </Section>
    </Screen>
  );
}

export function Terms() {
  return (
    <Screen title="Terms of Service">
      <h1>Terms of Service</h1>
      <p className="muted small">CareerPath · Last updated: December 2026</p>
      <Section title="Using CareerPath">
        CareerPath is a free student project that suggests careers and universities based on your marks, an
        assessment and your parents' input. By creating an account you agree to use it honestly and respectfully.
      </Section>
      <Section title="Guidance only">
        Recommendations, university fees and merit values are for guidance and may be inaccurate. Always check
        official university websites before making decisions.
      </Section>
      <Section title="Your account">
        Keep your password private. Accounts that misuse the app may be removed by the administrator.
      </Section>
      <Section title="Changes">
        These terms may change as the project develops. Continued use means you accept the updated terms.
      </Section>
    </Screen>
  );
}
