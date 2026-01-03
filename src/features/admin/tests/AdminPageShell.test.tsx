import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import AdminPageShell from '../components/AdminPageShell';
import React from 'react';

describe('AdminPageShell', () => {
  it('renders title and children correctly', () => {
    render(
      <AdminPageShell title="Test Title">
        <div>Test Children</div>
      </AdminPageShell>
    );

    expect(screen.getByText('Test Title')).toBeInTheDocument();
    expect(screen.getByText('Test Children')).toBeInTheDocument();
  });

  it('renders subtitle when provided', () => {
    render(
      <AdminPageShell title="Title" subtitle="Test Subtitle">
        <div>Content</div>
      </AdminPageShell>
    );

    expect(screen.getByText('Test Subtitle')).toBeInTheDocument();
  });

  it('renders actions when provided', () => {
    render(
      <AdminPageShell 
        title="Title" 
        actions={<button>Action Button</button>}
      >
        <div>Content</div>
      </AdminPageShell>
    );

    expect(screen.getByRole('button', { name: /Action Button/i })).toBeInTheDocument();
  });

  it('applies custom className', () => {
    const { container } = render(
      <AdminPageShell title="Title" className="custom-class">
        <div>Content</div>
      </AdminPageShell>
    );

    expect(container.firstChild).toHaveClass('custom-class');
  });
});
