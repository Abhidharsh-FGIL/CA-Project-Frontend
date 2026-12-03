/**
 * The shared page for the site's legal texts — Terms and Conditions, Privacy Policy.
 *
 * The same chrome as the landing page (header, footer, `mge-` styling). The wording is the
 * business's; each page keeps it as a list of `LegalSection`s so a change to it is a change to
 * text, not to markup.
 */
import { useEffect, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ButtonLink, LandingFooter, LandingHeader } from './LandingShell';
import { useSupport } from '@/content/support';
import { LogoFull } from '@/components/brand/Brand';
import './landing.css';

export const WEBSITE = 'www.mygovexams.com';

export interface LegalSection {
  title: string;
  /** Paragraphs, shown before any `points`. */
  body?: ReactNode[];
  /** A bulleted list. */
  points?: string[];
}

/** The support email or phone, as the admin has set it (Site content → Support contact). */
function SupportLine({ kind }: { kind: 'email' | 'phone' }) {
  const support = useSupport();
  return kind === 'email' ? (
    <>
      <strong>Email:</strong> <a href={`mailto:${support.email}`}>{support.email}</a>
    </>
  ) : (
    <>
      <strong>Phone:</strong> <a href={`tel:${support.phoneLink}`}>{support.phone}</a>
    </>
  );
}

/**
 * The closing "Contact Us" section — the same address and website on every legal page.
 *
 * `plainWebsite`: the website as text, not a link. The pages the mobile app opens (`/app-terms`, `/app-privacy`)
 * must not lead to the site, whose home page sells plans.
 */
export function contactSection(intro: string, { plainWebsite = false }: { plainWebsite?: boolean } = {}): LegalSection {
  return {
    title: 'Contact Us',
    body: [
      intro,
      <SupportLine kind="email" />,
      <SupportLine kind="phone" />,
      <>
        <strong>Website:</strong>{' '}
        {plainWebsite ? (
          WEBSITE
        ) : (
          <a href={`https://${WEBSITE}`} target="_blank" rel="noopener noreferrer">
            {WEBSITE}
          </a>
        )}
      </>,
    ],
  };
}

interface LegalPageProps {
  title: string;
  /** Shown as "Effective Date: …". */
  effective: string;
  /** The opening paragraph, before the first numbered section. */
  lead: string;
  sections: LegalSection[];
  /**
   * The pages the mobile app opens (`/app-terms`, `/app-privacy`): the logo, the text and the contact details only —
   * no menu, no footer links, no "Back to Home". Nothing on them may lead to the site, whose home page sells plans
   * (an App Store reviewer must not be a tap or two from a web purchase).
   */
  standalone?: boolean;
}

export default function LegalPage({ title, effective, lead, sections, standalone = false }: LegalPageProps) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | MyGovExams`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  return (
    <div className="mge">
      {standalone ? (
        <header className="mge-header">
          <div className="mge-container mge-nav">
            <span className="mge-logo">
              <LogoFull className="mge-logo-full" />
            </span>
          </div>
        </header>
      ) : (
        <LandingHeader onLanding={false} />
      )}
      <main className="mge-legal-main">
        <div className="mge-container">
          <article className="mge-legal">
            <h1>{title}</h1>
            <p className="mge-legal-date">Effective Date: {effective}</p>
            <p className="mge-legal-lead">{lead}</p>
            {sections.map((s, i) => (
              <section key={s.title}>
                <h2>
                  {i + 1}. {s.title}
                </h2>
                {s.body?.map((p, j) => <p key={j}>{p}</p>)}
                {s.points && (
                  <ul>
                    {s.points.map(p => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
            {!standalone && (
              <div className="mge-legal-back">
                <ButtonLink to="/" secondary>
                  <ArrowLeft size={18} /> Back to Home
                </ButtonLink>
              </div>
            )}
          </article>
        </div>
      </main>
      {!standalone && <LandingFooter onLanding={false} />}
    </div>
  );
}
