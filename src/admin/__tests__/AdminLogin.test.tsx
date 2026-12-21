import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const authMocks = vi.hoisted(() => ({
  signInWithEmailAndPassword: vi.fn(),
}));

vi.mock('../../shared/firebaseAdmin', () => ({
  auth: { __mockAuth: true },
  signInWithEmailAndPassword: authMocks.signInWithEmailAndPassword,
}));

import { AdminLogin } from '../components/AdminLogin';

describe('AdminLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('trims email, disables button while submitting, and calls signInWithEmailAndPassword', async () => {
    const user = userEvent.setup();
    let resolveLogin!: () => void;
    authMocks.signInWithEmailAndPassword.mockImplementation(
      () => new Promise<void>((res) => (resolveLogin = res))
    );

    render(<AdminLogin />);

    await user.type(screen.getByLabelText(/adresse email/i), '  admin@lapizzajo.fr  ');
    await user.type(screen.getByLabelText(/mot de passe/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /se connecter/i }));

    expect(authMocks.signInWithEmailAndPassword).toHaveBeenCalledWith(
      { __mockAuth: true },
      'admin@lapizzajo.fr',
      'secret123'
    );
    expect(screen.getByRole('button', { name: /connexion en cours/i })).toBeDisabled();

    resolveLogin();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /se connecter/i })).toBeEnabled();
    });
  });

  it.each([
    ['auth/invalid-credential', 'Email ou mot de passe incorrect.'],
    ['auth/wrong-password', 'Email ou mot de passe incorrect.'],
    ['auth/user-not-found', 'Email ou mot de passe incorrect.'],
    [
      'auth/too-many-requests',
      'Trop de tentatives. Veuillez patienter quelques minutes avant de réessayer.',
    ],
    [
      'auth/network-request-failed',
      'Impossible de se connecter. Vérifiez votre connexion et vos identifiants.',
    ],
  ])('displays French error message for %s', async (code, expectedMessage) => {
    const user = userEvent.setup();
    authMocks.signInWithEmailAndPassword.mockRejectedValueOnce({ code });

    render(<AdminLogin />);
    await user.type(screen.getByLabelText(/adresse email/i), 'admin@lapizzajo.fr');
    await user.type(screen.getByLabelText(/mot de passe/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /se connecter/i }));

    expect(await screen.findByText(expectedMessage)).toBeInTheDocument();
  });
});
