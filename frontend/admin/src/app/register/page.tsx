import { redirect } from 'next/navigation';

/**
 * Public admin registration does not exist; redirect directly to /login.
 */
export default function AdminRegisterRedirectPage(): never {
  redirect('/login');
}
