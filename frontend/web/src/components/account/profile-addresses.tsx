'use client';

import type * as React from 'react';
import { SavedAddresses } from '@/components/account/saved-addresses';
import { useStorefrontAuth } from '@/components/providers/auth-provider';

/** "Saved addresses" card on the profile page; hidden while signed out (ProfileForm prompts sign-in). */
export function ProfileAddresses(): React.JSX.Element | null {
  const { user } = useStorefrontAuth();
  if (!user) return null;
  return (
    <section
      aria-labelledby="saved-addresses-heading"
      className="border-hairline bg-surface-elevated mt-6 rounded-[6px] border p-4 sm:p-6 lg:p-7"
    >
      <h2 id="saved-addresses-heading" className="text-brand text-lg font-semibold">
        Saved addresses
      </h2>
      <p className="text-secondary mt-1 mb-4 text-sm">
        Used to fill in checkout. Changing one here never changes an order already placed.
      </p>
      <SavedAddresses />
    </section>
  );
}
