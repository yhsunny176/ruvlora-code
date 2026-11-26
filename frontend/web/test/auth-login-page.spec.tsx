import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';

describe('Storefront /login UI', () => {
  it('renders unified email/phone identifier field, password toggle, remember me, and links', () => {
    const html = renderToStaticMarkup(
      <AuthShell
        title="Sign in"
        subtitle="Access your Ruvlora account."
        footer={<a href="/register">Create an account</a>}
      >
        <LoginForm nextPath="/account" />
      </AuthShell>,
    );

    expect(html).toContain('/logo/ruvlora-logo-primary.svg');
    expect(html).toContain('Back to store');
    expect(html).toContain('Email or Phone Number');
    expect(html).toContain('id="login-identifier"');
    expect(html).toContain('autoComplete="username"');
    expect(html).toContain('id="login-password"');
    expect(html).toContain('aria-label="Show password"');
    expect(html).toContain('Remember me for 30 days');
    expect(html).toContain('id="login-remember-me"');
    expect(html).toContain('href="/forgot-password"');
    expect(html).toContain('data-turnstile-slot="true"');
    expect(html).toContain('href="/register"');
    expect(html).toContain('h-11');
  });
});
