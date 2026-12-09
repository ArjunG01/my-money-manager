import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AuthPage } from '../pages/AuthPage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    signIn: vi.fn().mockResolvedValue({ error: null }),
    signUp: vi.fn().mockResolvedValue({ error: null }),
    resetPassword: vi.fn().mockResolvedValue({ error: null }),
    configured: true,
  }),
}));

describe('AuthPage', () => {
  it('renders login form and switches to register mode', () => {
    render(<AuthPage />);
    expect(screen.getByText('My Money Manager')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(screen.getByRole('button', { name: 'Create Account' })).toBeInTheDocument();
  });
});
