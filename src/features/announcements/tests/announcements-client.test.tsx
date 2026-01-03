import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AnnouncementsClient from '../components/announcements-client';
import React from 'react';

// Mock server actions
vi.mock('@/features/announcements/actions', () => ({
  createAnnouncement: vi.fn(),
  updateAnnouncement: vi.fn(),
  deleteAnnouncement: vi.fn(),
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
  it('renders correctly and shows announcements', () => {
    render(<AnnouncementsClient initialAnnouncements={mockAnnouncements} />);
    
    expect(screen.getByText('Test Ann')).toBeInTheDocument();
    expect(screen.getByText('Test Content')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('opens add announcement modal', () => {
    render(<AnnouncementsClient initialAnnouncements={mockAnnouncements} />);
    
    const addButton = screen.getByRole('button', { name: /New Announcement/i });
    fireEvent.click(addButton);
    
    expect(screen.getByRole('heading', { name: /New Announcement/i })).toBeInTheDocument();
  });

  it('opens edit announcement modal', () => {
    render(<AnnouncementsClient initialAnnouncements={mockAnnouncements} />);
    
    // Find the edit button (pencil icon)
    const editButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('svg.lucide-pencil'));
    fireEvent.click(editButtons[0]);
    
    expect(screen.getByRole('heading', { name: /Edit Announcement/i })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Test Ann')).toBeInTheDocument();
  });

  it('calls deleteAnnouncement when delete button is clicked', async () => {
    const { deleteAnnouncement } = await import('@/features/announcements/actions');
    window.confirm = vi.fn(() => true);
    
    render(<AnnouncementsClient initialAnnouncements={mockAnnouncements} />);
    
    const deleteButtons = screen.getAllByRole('button').filter(btn => btn.querySelector('.lucide-trash2'));
    fireEvent.click(deleteButtons[0]);
    
    expect(window.confirm).toHaveBeenCalled();
    expect(deleteAnnouncement).toHaveBeenCalledWith('1');
  });
});
