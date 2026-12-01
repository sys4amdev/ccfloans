import { ApplicationForm } from "@/components/forms/application-form";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b p-4">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded bg-muted text-xs">
            Logo
          </div>
          <span className="text-xl font-semibold">CCFLoans</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 p-4 py-8">
        <section className="space-y-2">
          <h1 className="text-2xl font-bold">Apply for a loan</h1>
          <p className="text-muted-foreground">
            Complete the form below to apply for a loan from CCFLoans. Each
            application is reviewed by a person.
          </p>
        </section>

        <section
          aria-labelledby="how-it-works"
          className="space-y-2 rounded-lg bg-muted p-4"
        >
          <h2 id="how-it-works" className="font-semibold">
            How it works
          </h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Fill in the form and check your bank details carefully.</li>
            <li>Tick the consent box and press Submit.</li>
            <li>
              We review your application and contact you by phone or email.
            </li>
          </ol>
          <p className="text-sm text-muted-foreground">
            Submitting an application does not guarantee approval.
          </p>
        </section>

        <ApplicationForm />

        <section
          id="privacy"
          aria-labelledby="privacy-heading"
          className="space-y-2 border-t pt-6 text-sm"
        >
          <h2 id="privacy-heading" className="text-lg font-semibold">
            Privacy notice
          </h2>
          <p>
            <strong>What we collect.</strong> The details you enter in this
            form, including your bank account details, so we can assess your
            application and, if it is approved, arrange payment. We never ask
            for PINs, internet banking passwords, card security codes or
            one-time codes. Never enter them.
          </p>
          <p>
            <strong>How we use it.</strong> Your application is sent by email to
            the CCFLoans administrator, who reviews it. We use your information
            only to assess your application and to contact you about it.
          </p>
          <p>
            <strong>Where it is kept.</strong> This website does not keep a copy
            of your application. It is held in the administrator’s email and, if
            you become a client, in CCFLoans’s records. Our email provider,
            Resend, delivers the message on our behalf.
          </p>
          <p>
            <strong>Your choices.</strong> Providing this information is
            voluntary. To ask about, correct or delete your information, contact
            CCFLoans using the contact details you were given.
          </p>
        </section>
      </main>

      <footer className="border-t p-4 text-center text-sm text-muted-foreground">
        Footer content
      </footer>
    </div>
  );
}
