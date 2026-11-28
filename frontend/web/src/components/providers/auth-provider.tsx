'use client';

import * as React from 'react';
import {
  fetchCurrentCustomer,
  isAuthApiConfigured,
  logoutAllCustomerSessions,
  logoutCustomer,
  type CustomerSessionUser,
} from '@/lib/auth-client';

export interface StorefrontAuthContextValue {
  user: CustomerSessionUser | null;
  isLoading: boolean;
  isApiConfigured: boolean;
  setUser: (user: CustomerSessionUser | null) => void;
  refreshUser: () => Promise<CustomerSessionUser | null>;
  signOut: () => Promise<void>;
  signOutAllDevices: () => Promise<void>;
}

const defaultAuthContext: StorefrontAuthContextValue = {
  user: null,
  isLoading: false,
  isApiConfigured: false,
  setUser: () => {},
  refreshUser: async () => null,
  signOut: async () => {},
  signOutAllDevices: async () => {},
};

export const StorefrontAuthContext =
  React.createContext<StorefrontAuthContextValue>(defaultAuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const apiConfigured = isAuthApiConfigured();
  const [user, setUser] = React.useState<CustomerSessionUser | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(apiConfigured);

  const refreshUser = React.useCallback(async (): Promise<CustomerSessionUser | null> => {
    if (!isAuthApiConfigured()) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    setIsLoading(true);
    try {
      const current = await fetchCurrentCustomer();
      setUser(current);
      return current;
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!apiConfigured) {
      setIsLoading(false);
      return;
    }
    void refreshUser();
  }, [apiConfigured, refreshUser]);

  const signOut = React.useCallback(async (): Promise<void> => {
    try {
      if (isAuthApiConfigured()) {
        await logoutCustomer();
      }
    } finally {
      setUser(null);
    }
  }, []);

  const signOutAllDevices = React.useCallback(async (): Promise<void> => {
    try {
      if (isAuthApiConfigured()) {
        await logoutAllCustomerSessions();
      }
    } finally {
      setUser(null);
    }
  }, []);

  const value = React.useMemo<StorefrontAuthContextValue>(
    () => ({
      user,
      isLoading,
      isApiConfigured: apiConfigured,
      setUser,
      refreshUser,
      signOut,
      signOutAllDevices,
    }),
    [apiConfigured, isLoading, refreshUser, signOut, signOutAllDevices, user],
  );

  return <StorefrontAuthContext.Provider value={value}>{children}</StorefrontAuthContext.Provider>;
}

export function useStorefrontAuth(): StorefrontAuthContextValue {
  return React.useContext(StorefrontAuthContext);
}
