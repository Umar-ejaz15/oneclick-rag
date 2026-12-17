import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="font-display text-[64px] font-semibold leading-none">404</p>
        <p className="mt-3 text-muted-foreground">That page doesn't exist, or the project belongs to another account.</p>
        <Link href="/dashboard" className="mt-6 inline-flex h-10 items-center rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground">Go to your projects</Link>
      </div>
    </main>
  );
}
