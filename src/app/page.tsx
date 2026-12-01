export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b p-4">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded bg-muted text-xs">
            Logo
          </div>
          <span className="text-xl font-semibold">CCFLoans</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-4">
        <h1 className="mb-2 text-2xl font-bold">Apply for a loan</h1>
        <p className="mb-6 text-muted-foreground">
          The loan application form will appear here.
        </p>
      </main>

      <footer className="border-t p-4 text-center text-sm text-muted-foreground">
        © CCFLoans
      </footer>
    </div>
  );
}
