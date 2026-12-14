import Link from 'next/link';
import { Lock } from 'lucide-react';

/** Shown instead of a page the admin opened by URL without its permission. */
export function NoAccess(): React.JSX.Element {
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-16 sm:px-8">
      <div className="border-strong bg-paper flex max-w-md flex-col items-center gap-3 rounded-lg border p-10 text-center">
        <Lock className="text-walnut h-8 w-8" aria-hidden="true" />
        <h1 className="text-espresso text-lg font-semibold">You don’t have access to this page</h1>
        <p className="text-walnut text-sm">
          Ask the owner to turn it on for your role in Roles &amp; Permissions.
        </p>
        <Link
          href="/"
          className="text-btn-blue focus-visible:ring-focus-ring rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
