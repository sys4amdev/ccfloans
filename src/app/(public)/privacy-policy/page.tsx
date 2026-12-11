import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Privacy Notice",
  description:
    "How Capital Crest Finance, trading as CCFLoans, collects, uses, shares and protects the information you give us when you apply for a loan, and what happens if a loan is not repaid.",
  path: "/privacy-policy",
});

// Update this date whenever the notice changes
const LAST_UPDATED = "11 December 2026";

function Section({
  title,
  children,
  id,
}: {
  title: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="space-y-3">
      <h2 className="heading-h2 ">{title}</h2>
      {children}
    </section>
  );
}

const p = "text-base sm:text-lg leading-relaxed text-slate-700";
const ul =
  "list-disc space-y-1.5 pl-6 text-base sm:text-lg leading-relaxed text-slate-700";

export default function PrivacyPolicyPage() {
  const { legalName, tradingName } = site;

  return (
    <main
      id="privacy"
      className="mx-auto w-full max-w-3xl space-y-8 px-4 py-10 sm:py-16"
    >
      <header className="space-y-2">
        <h1 className="heading-h1">Privacy Notice</h1>
        <p className="text-sm text-slate-500">Last updated: {LAST_UPDATED}</p>
        <p className={p}>
          This notice explains what information {legalName}, trading as{" "}
          {tradingName}, collects when you apply for a loan, how we use and
          protect it, and what can happen if a loan is not repaid. Please read
          it before you submit an application or request.
        </p>
      </header>

      <Section title="1. Who we are">
        <p className={p}>
          {tradingName} is the trading name of <strong>{legalName}</strong>, a
          lending business operating in Papua New Guinea. {legalName} runs this
          website, makes the loans, and holds and looks after your information.
          In this notice, &ldquo;we&rdquo;, &ldquo;us&rdquo; and &ldquo;
          {tradingName}&rdquo; all mean {legalName}. Any loan agreement you make
          is with {legalName}.
        </p>
        <p className={p}>
          You can contact us using the details at the end of this notice.
        </p>
      </Section>

      <Section title="2. Information we collect">
        <p className={p}>If you apply as a new client, we ask for:</p>
        <ul className={ul}>
          <li>
            your full name, phone number, occupation, company you work for,
            location, address and, if you give them, your email and address;
          </li>
          <li>
            your bank name, account name, account number and, if you give it,
            your branch;
          </li>
          <li>
            the amount you want to borrow, and repay over or within 14 days
            (2weeks), what it is for, and any notes you add;
          </li>
          <li>a photo or PDF of your identification (ID).</li>
        </ul>
        <p className={p}>
          If you are an existing client, we ask for your account number and
          phone number to check against our records that you are registered with
          us, then your name, the amount requested, and any notes.
        </p>
        <p className={p}>
          If we lend to you, we also keep records of your loans, repayments,
          agreements, payment receipts and messages we send you about your loan.
        </p>
        <p className={p}>
          <strong className="text-red-500">
            We never ask for your PIN, internet banking password, card security
            code or one-time code. Never enter or share these with anyone.
          </strong>
        </p>
      </Section>

      <Section title="3. Why we use your information">
        <p className={p}>We use your information only to:</p>
        <ul className={ul}>
          <li>review your application and confirm who you are;</li>
          <li>
            decide whether to lend to you, and contact you about your
            application;
          </li>
          <li>
            pay out your loan, record repayments, and send you receipts,
            reminders and loan details;
          </li>
          <li>
            keep the records we need for our business, accounting and legal
            obligations;
          </li>
          <li>
            recover money owed to us if a loan is not repaid (see section 5).
          </li>
        </ul>
        <p className={p}>
          Submitting an application does not guarantee that a loan will be
          approved.
        </p>
      </Section>

      <Section title="4. Confidentiality and sharing">
        <p className={p}>
          Your information is kept confidential. We do not sell it, we do not
          rent it, and we do not use or share it for advertising or marketing.
        </p>
        <p className={p}>We share it only in these limited cases:</p>
        <ul className={ul}>
          <li>
            <strong>Service providers who help us run the business.</strong>{" "}
            These include providers of email delivery, secure online databases
            and hosting, private document storage, and the sign-in system our
            administrator uses. They handle your information only to provide
            those services to us, and some of them store data outside Papua New
            Guinea.
          </li>
          <li>
            <strong>When the law requires it</strong>, for example to a court, a
            regulator or the police.
          </li>
          <li>
            <strong>To recover an unpaid loan</strong>, to our lawyers, a court
            or other legal advisers, as set out in section 5.
          </li>
        </ul>
        <p className={p}>
          Within {legalName}, only the people who need your information to do
          their work can see it.
        </p>
      </Section>

      <Section title="5. Late payment and legal action">
        <p className={p}>
          By submitting a loan application or request to {legalName}, you agree
          that you have read and understood this section.
        </p>
        <ul className={ul}>
          <li>
            You must repay your loan in full by the due date agreed with us.
          </li>
          <li>
            If a payment is late, we will contact you first, using the phone
            number or email you gave us.
          </li>
          <li>
            If a loan remains unpaid for{" "}
            <strong>more than five fortnights (70 days)</strong> after its due
            date, {legalName} may take legal action to recover the money owed.
            To do this, we may give the details needed for the case, such as
            your identity, contact details and loan records, to our lawyers and
            to the court.
          </li>
          <li>
            Any change to your repayment, such as more time to pay, only applies
            if you and {legalName} have agreed to it.
          </li>
        </ul>
        <p className={p}>
          If you are having trouble paying, please contact us as early as you
          can, before the due date if possible, so that we can talk about it.
        </p>
      </Section>

      <Section title="6. How we protect your information">
        <p className={p}>
          Our website uses an encrypted connection. Access to client records is
          limited to our administrator, who signs in with a secure account. Your
          ID and any documents are kept in private storage that is not open to
          the public, and your bank account number is hidden on screen unless
          the administrator chooses to show it. No system is completely secure,
          but we take reasonable steps to protect your information.
        </p>
      </Section>

      <Section title="7. How long we keep your information">
        <p className={p}>
          We keep your information for as long as we need it to manage your
          loan, to meet our legal and accounting obligations, and to deal with
          any dispute or legal action. When we no longer need it, we delete it
          or make it anonymous.
        </p>
      </Section>
      <Section id="cookies" title="8. Cookies">
        <p className={p}>
          Cookies are small files that a website saves on your device. We use
          them as little as possible:
        </p>
        <ul className={ul}>
          <li>
            <strong>Essential cookies.</strong> Our sign-in system may save a
            small cookie so the site works securely. These are needed for the
            site to function, so they are always on.
          </li>
          <li>
            <strong>Your choice.</strong> We save one cookie, called
            ccf_cookie_consent, for 180 days to remember whether you accepted or
            declined optional cookies.
          </li>
          <li>
            <strong>Optional cookies.</strong> We do not currently use
            advertising, tracking or visitor-statistics cookies. If we add any,
            we will only use them if you have accepted.
          </li>
        </ul>
        <p className={p}>
          You can change your choice at any time using &ldquo;Cookie
          settings&rdquo; at the bottom of our pages. You can also block or
          delete cookies in your browser settings, but some parts of the site
          may then not work.
        </p>
      </Section>

      <Section title="9. Your choices">
        <p className={p}>
          Giving us your information is voluntary, but we cannot assess an
          application without it. You may ask us what information we hold about
          you, ask us to correct anything that is wrong, or ask us to delete
          your information. We may have to keep some records, for example those
          relating to a loan, for legal or accounting reasons, and we will tell
          you if we cannot delete something.
        </p>
      </Section>

      <Section title="10. Changes to this notice">
        <p className={p}>
          We may update this notice from time to time. The date at the top shows
          when it was last changed. The version in force when you apply is the
          one that applies to your application.
        </p>
      </Section>

      <Section title="11. Contact us">
        <p className={p}>
          {legalName}, trading as {tradingName}
          {site.registrationNumber
            ? ` (registration number ${site.registrationNumber})`
            : ""}
          . To ask about your information, or to talk about a loan, contact us:
        </p>
        <ul className={ul}>
          {site.email && <li>Email: {site.email}</li>}
          {site.phone && <li>Phone: {site.phone}</li>}
          {site.address.street && (
            <li>
              Address: {site.address.street}, {site.address.locality},{" "}
              {site.address.region}
            </li>
          )}
          {!site.email && !site.phone && !site.address.street && (
            <li>Please use the contact page on this website.</li>
          )}
        </ul>
      </Section>
    </main>
  );
}
