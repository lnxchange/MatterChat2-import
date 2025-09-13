import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { sanitizeInput, validateEmail, validatePassword } from '@/config/security';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false },
  },
});

// Mock form component for testing validation
const TestForm = ({ onSubmit }: { onSubmit: (data: any) => void }) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const email = sanitizeInput(formData.get('email') as string);
    const password = formData.get('password') as string;
    
    const emailValid = validateEmail(email);
    const passwordValidation = validatePassword(password);
    
    if (!emailValid) {
      alert('Invalid email format');
      return;
    }
    
    if (!passwordValidation.isValid) {
      alert(passwordValidation.errors[0]);
      return;
    }
    
    onSubmit({ email, password });
  };

  return (
    <form onSubmit={handleSubmit} data-testid="test-form">
      <input 
        name="email" 
        type="email" 
        placeholder="Email" 
        data-testid="email-input"
      />
      <input 
        name="password" 
        type="password" 
        placeholder="Password" 
        data-testid="password-input"
      />
      <button type="submit" data-testid="submit-button">
        Submit
      </button>
    </form>
  );
};

describe('Form Validation', () => {
  describe('Input Sanitization', () => {
    it('should remove script tags from input', () => {
      const maliciousInput = '<script>alert("xss")</script>hello';
      const sanitized = sanitizeInput(maliciousInput);
      
      expect(sanitized).not.toContain('<script>');
      expect(sanitized).not.toContain('</script>');
      expect(sanitized).toBe('hello');
    });

    it('should remove javascript protocol', () => {
      const maliciousInput = 'javascript:alert("xss")';
      const sanitized = sanitizeInput(maliciousInput);
      
      expect(sanitized).not.toContain('javascript:');
      expect(sanitized).toBe('alert("xss")');
    });

    it('should remove event handlers', () => {
      const maliciousInput = 'onclick="alert(1)" test';
      const sanitized = sanitizeInput(maliciousInput);
      
      expect(sanitized).not.toContain('onclick=');
      expect(sanitized).toBe(' test');
    });

    it('should limit input length', () => {
      const longInput = 'a'.repeat(2000);
      const sanitized = sanitizeInput(longInput);
      
      expect(sanitized.length).toBe(1000);
    });

    it('should trim whitespace', () => {
      const input = '  hello world  ';
      const sanitized = sanitizeInput(input);
      
      expect(sanitized).toBe('hello world');
    });
  });

  describe('Email Validation', () => {
    it('should validate correct email formats', () => {
      const validEmails = [
        'test@example.com',
        'user.name@domain.co.uk',
        'user+tag@example.org',
        'firstname.lastname@company.com',
      ];

      validEmails.forEach(email => {
        expect(validateEmail(email)).toBe(true);
      });
    });

    it('should reject invalid email formats', () => {
      const invalidEmails = [
        'invalid',
        '@domain.com',
        'user@',
        'user..name@domain.com',
        'user name@domain.com',
        '',
        'user@domain',
      ];

      invalidEmails.forEach(email => {
        expect(validateEmail(email)).toBe(false);
      });
    });

    it('should reject emails that are too long', () => {
      const longEmail = 'a'.repeat(250) + '@domain.com';
      expect(validateEmail(longEmail)).toBe(false);
    });
  });

  describe('Password Validation', () => {
    it('should accept strong passwords', () => {
      const strongPasswords = [
        'MyStr0ng!Password',
        'C0mplex&Secure',
        'Valid123!',
        'Another@Valid1',
      ];

      strongPasswords.forEach(password => {
        const result = validatePassword(password);
        expect(result.isValid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });
    });

    it('should reject passwords that are too short', () => {
      const shortPassword = 'Sh0rt!';
      const result = validatePassword(shortPassword);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must be at least 8 characters long');
    });

    it('should reject passwords without uppercase letters', () => {
      const password = 'lowercase123!';
      const result = validatePassword(password);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one uppercase letter');
    });

    it('should reject passwords without lowercase letters', () => {
      const password = 'UPPERCASE123!';
      const result = validatePassword(password);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one lowercase letter');
    });

    it('should reject passwords without numbers', () => {
      const password = 'NoNumbers!';
      const result = validatePassword(password);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one number');
    });

    it('should reject passwords without special characters', () => {
      const password = 'NoSpecialChars123';
      const result = validatePassword(password);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one special character');
    });

    it('should return multiple errors for very weak passwords', () => {
      const weakPassword = 'weak';
      const result = validatePassword(weakPassword);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
    });
  });

  describe('Form Integration', () => {
    it('should validate form submission with valid data', async () => {
      const mockSubmit = vi.fn();
      
      render(
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <TestForm onSubmit={mockSubmit} />
          </BrowserRouter>
        </QueryClientProvider>
      );

      const emailInput = screen.getByTestId('email-input');
      const passwordInput = screen.getByTestId('password-input');
      const submitButton = screen.getByTestId('submit-button');

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'StrongPass123!' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockSubmit).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'StrongPass123!'
        });
      });
    });

    it('should prevent submission with invalid email', async () => {
      const mockSubmit = vi.fn();
      window.alert = vi.fn();
      
      render(
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <TestForm onSubmit={mockSubmit} />
          </BrowserRouter>
        </QueryClientProvider>
      );

      const emailInput = screen.getByTestId('email-input');
      const passwordInput = screen.getByTestId('password-input');
      const submitButton = screen.getByTestId('submit-button');

      fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
      fireEvent.change(passwordInput, { target: { value: 'StrongPass123!' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(window.alert).toHaveBeenCalledWith('Invalid email format');
        expect(mockSubmit).not.toHaveBeenCalled();
      });
    });

    it('should prevent submission with weak password', async () => {
      const mockSubmit = vi.fn();
      window.alert = vi.fn();
      
      render(
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <TestForm onSubmit={mockSubmit} />
          </BrowserRouter>
        </QueryClientProvider>
      );

      const emailInput = screen.getByTestId('email-input');
      const passwordInput = screen.getByTestId('password-input');
      const submitButton = screen.getByTestId('submit-button');

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'weak' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(window.alert).toHaveBeenCalledWith('Password must be at least 8 characters long');
        expect(mockSubmit).not.toHaveBeenCalled();
      });
    });

    it('should sanitize malicious input before validation', async () => {
      const mockSubmit = vi.fn();
      
      render(
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <TestForm onSubmit={mockSubmit} />
          </BrowserRouter>
        </QueryClientProvider>
      );

      const emailInput = screen.getByTestId('email-input');
      const passwordInput = screen.getByTestId('password-input');
      const submitButton = screen.getByTestId('submit-button');

      fireEvent.change(emailInput, { 
        target: { value: '<script>alert("xss")</script>test@example.com' } 
      });
      fireEvent.change(passwordInput, { target: { value: 'StrongPass123!' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockSubmit).toHaveBeenCalledWith({
          email: 'test@example.com', // Should be sanitized
          password: 'StrongPass123!'
        });
      });
    });
  });
});