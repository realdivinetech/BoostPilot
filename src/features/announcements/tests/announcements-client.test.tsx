import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AnnouncementsClient from '../components/AnnouncementsClient';
import React from 'react';

vi.mock('@/features/announcements/actions', () => ({
  createAnnouncement: vi.fn(),
  updateAnnouncement: vi.fn(),
  deleteAnnouncement: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const mockAnnouncements = [
  {
    id: '1',
    title: 'Test Ann',
    content: 'Test Content',
    type: 'info',
    is_active: true,
    created_at: '2023-01-01',
    updated_at: '2023-01-01'
  }
];

describe('AnnouncementsClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.confirm = vi.fn(() => true);
  });

  it('renders announcements', () => {
    render(<AnnouncementsClient initialAnnouncements={mockAnnouncements} />);

    expect(screen.getByText('Test Ann')).toBeInTheDocument();
    expect(screen.getByText('Test Content')).toBeInTheDocument();
    expect(screen.queryByText('Inactive')).not.toBeInTheDocument();
  });

  it('opens the create modal', () => {
    render(<AnnouncementsClient initialAnnouncements={mockAnnouncements} />);

    fireEvent.click(screen.getByRole('button', { name: /Create New/i }));

    expect(screen.getByRole('heading', { name: /New Broadcast/i })).toBeInTheDocument();
  });

  it('opens the edit modal with the announcement data', () => {
    render(<AnnouncementsClient initialAnnouncements={mockAnnouncements} />);

    fireEvent.click(screen.getByRole('button', { name: /Edit announcement Test Ann/i }));

    expect(screen.getByRole('heading', { name: /Edit Broadcast/i })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Test Ann')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Test Content')).toBeInTheDocument();
  });

  it('calls deleteAnnouncement when the delete button is clicked', async () => {
    const { deleteAnnouncement } = await import('@/features/announcements/actions');

    render(<AnnouncementsClient initialAnnouncements={mockAnnouncements} />);

    fireEvent.click(screen.getByRole('button', { name: /Delete announcement Test Ann/i }));

    expect(window.confirm).toHaveBeenCalled();
    expect(deleteAnnouncement).toHaveBeenCalledWith('1');
  });
});