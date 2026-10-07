import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TicketDetail from '../components/TicketDetail';
import React from 'react';

// Mock server actions
vi.mock('@/features/tickets/actions', () => ({
  replyToTicket: vi.fn(() => Promise.resolve({ success: true })),
  updateTicketStatus: vi.fn(() => Promise.resolve({ success: true })),
}));

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: vi.fn(),
  }),
}));

describe('TicketDetail', () => {
  const mockTicket = {
    id: 'tick_1',
    subject: 'Test Subject',
    status: 'open',
    category: 'Billing',
    created_at: new Date().toISOString(),
    users: { username: 'testuser', telegram_id: 12345 },
    ticket_messages: [
      {
        id: 'msg_1',
        sender: 'user',
        message: 'Hello, I have a question.',
        created_at: new Date().toISOString(),
      },
      {
        id: 'msg_2',
        sender: 'admin',
        message: 'Sure, how can I help?',
        created_at: new Date().toISOString(),
      },
    ]
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders ticket details and messages correctly', () => {
    render(<TicketDetail ticket={mockTicket as any} />);

    expect(screen.getByText('Test Subject')).toBeInTheDocument();
    expect(screen.getByText('Billing')).toBeInTheDocument();
    expect(screen.getAllByText('@testuser').length).toBeGreaterThan(0);
    expect(screen.getByText('Hello, I have a question.')).toBeInTheDocument();
    expect(screen.getByText('Sure, how can I help?')).toBeInTheDocument();
  });

  it('changes ticket status', async () => {
    const { updateTicketStatus } = await import('@/features/tickets/actions');
    
    render(<TicketDetail ticket={mockTicket as any} />);

    const statusSelect = screen.getByRole('combobox');
    fireEvent.change(statusSelect, { target: { value: 'closed' } });

    await waitFor(() => {
      expect(updateTicketStatus).toHaveBeenCalledWith('tick_1', 'closed');
    });
  });

  it('sends a reply', async () => {
    const { replyToTicket } = await import('@/features/tickets/actions');
    
    render(<TicketDetail ticket={mockTicket as any} />);

    const textarea = screen.getByPlaceholderText(/Type your reply/i);
    fireEvent.change(textarea, { target: { value: 'This is my reply' } });

    const sendButton = screen.getByRole('button', { name: /send reply/i });
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(replyToTicket).toHaveBeenCalledWith('tick_1', 'This is my reply');
      expect(textarea).toHaveValue('');
    });
  });
});
