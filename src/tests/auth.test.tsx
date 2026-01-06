/**
 * Basic auth flow tests for DevTrack Africa
 * These tests ensure the auth provider works correctly
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { SupabaseAuthProvider, useAuth } from '../contexts/SupabaseAuthContext';

// Mock Supabase
vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } }
      })),
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      getUser: vi.fn(),
      resend: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      exchangeCodeForSession: vi.fn()
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          single: vi.fn().mockResolvedValue({ data: null, error: null })
        }))
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          maybeSingle: vi.fn(),
          single: vi.fn()
        }))
      })),
      update: vi.fn(() => ({
        eq: vi.fn(() => ({
          select: vi.fn(() => ({
            maybeSingle: vi.fn(),
            single: vi.fn()
          }))
        }))
      })),
      upsert: vi.fn(() => ({
        select: vi.fn(() => ({
          maybeSingle: vi.fn()
        }))
      }))
    }))
  }
}));

// Test component to access auth context
function TestComponent() {
  const { user, loading, signIn, signUp } = useAuth();
  
  return (
    <div>
      <div data-testid="loading">{loading ? 'loading' : 'loaded'}</div>
      <div data-testid="authenticated">{user ? 'authenticated' : 'not authenticated'}</div>
      <div data-testid="user">{user?.email || 'no user'}</div>
      <button onClick={() => signIn('test@example.com', 'password')}>Sign In</button>
      <button onClick={() => signUp('test@example.com', 'password', 'Test User', 'Kenya', '+254700000000')}>Sign Up</button>
    </div>
  );
}

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render without crashing', async () => {
    render(
      <SupabaseAuthProvider>
        <TestComponent />
      </SupabaseAuthProvider>
    );
    
    expect(screen.getByTestId('loading')).toBeInTheDocument();
  });

  it('should initialize in loading state', async () => {
    render(
      <SupabaseAuthProvider>
        <TestComponent />
      </SupabaseAuthProvider>
    );
    
    // Initial state might be loading, but we need to wait for the effect to run
    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('loaded');
    });

    expect(screen.getByTestId('authenticated')).toHaveTextContent('not authenticated');
    expect(screen.getByTestId('user')).toHaveTextContent('no user');
  });

  it('should provide auth methods', async () => {
    render(
      <SupabaseAuthProvider>
        <TestComponent />
      </SupabaseAuthProvider>
    );
    
    await waitFor(() => {
        expect(screen.getByText('Sign In')).toBeInTheDocument();
        expect(screen.getByText('Sign Up')).toBeInTheDocument();
    })
  });

  it('should throw error when used outside provider', () => {
    // Suppress console.error for this test
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    expect(() => {
      render(<TestComponent />);
    }).toThrow('useAuth must be used within a SupabaseAuthProvider');

    consoleSpy.mockRestore();
  });
});

describe('Auth Flow Integration', () => {
  it('should handle sign up flow', async () => {
    const { supabase } = await import('../lib/supabaseClient');
    const signUpMock = vi.mocked(supabase.auth.signUp);
    
    signUpMock.mockResolvedValueOnce({
      data: { user: { id: '123', email: 'test@example.com' }, session: null },
      error: null
    } as any);

    render(
      <SupabaseAuthProvider>
        <TestComponent />
      </SupabaseAuthProvider>
    );

    await waitFor(() => expect(screen.getByText('Sign Up')).toBeInTheDocument());

    const signUpButton = screen.getByText('Sign Up');
    signUpButton.click();

    await waitFor(() => {
      expect(signUpMock).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password',
        options: {
          data: {
            full_name: 'Test User',
            country: 'Kenya',
            phone: '+254700000000'
          },
          emailRedirectTo: expect.any(String)
        }
      });
    });
  });

  it('should handle sign in flow', async () => {
    const { supabase } = await import('../lib/supabaseClient');
    const signInMock = vi.mocked(supabase.auth.signInWithPassword);
    
    signInMock.mockResolvedValueOnce({
      data: { user: { id: '123', email: 'test@example.com' }, session: { access_token: 'token' } },
      error: null
    } as any);

    render(
      <SupabaseAuthProvider>
        <TestComponent />
      </SupabaseAuthProvider>
    );

    await waitFor(() => expect(screen.getByText('Sign In')).toBeInTheDocument());

    const signInButton = screen.getByText('Sign In');
    signInButton.click();

    await waitFor(() => {
      expect(signInMock).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password'
      });
    });
  });
});
