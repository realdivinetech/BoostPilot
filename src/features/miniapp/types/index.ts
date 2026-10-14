export interface User {
  id: string;
  telegram_id: number;
  username: string;
  first_name: string;
  last_name: string;
  photo_url: string;
  balance: number;
  spent_balance: number;
  total_spent_usd: number;
  currency: string;
  loyalty_tier: string;
  role?: string | null;
  email?: string | null;
  terms_accepted?: boolean;
  ndpr_consent?: boolean;
  consent_date?: string | null;
}

export interface Platform {
  id: number;
  name: string;
  markup_pct: number;
  is_active: boolean;
  icon?: string;
  sort_order?: number;
}

export interface Category {
  id: number;
  platform_id: number;
  name: string;
  markup_pct: number;
  is_active: boolean;
  default_sort?: string;
  icon?: string;
  sort_order?: number;
}

export interface Service {
  id: number;
  name: string;
  category: string;
  rate_per_1000_base: number;
  min_qty: number;
  max_qty: number;
  description: string;
  eta_hint?: string;
  markup_pct: number;
  has_refill: boolean;
  has_cancel: boolean;
  has_drip: boolean;
  is_active?: boolean;
  type?: string;
  extra_parameters?: Record<string, any>;
  field_labels?: Record<string, string>;
  field_descriptions?: Record<string, string>;
  required_fields?: string[];
  popularity?: number;
  health_status?: 'Good' | 'Fair' | 'Poor' | 'Unknown' | 'NEW' | 'READY' | 'New' | 'Ready' | 'POOR' | 'FAIR' | 'GOOD';
  health_metrics?: {
    avg_completion_time: number;
    success_rate: number;
    sample_size: number;
    last_updated: string;
  };
  categories?: Category;
  platforms?: Platform;
  providers?: { id: number; name: string; markup_pct: number; status?: string };
  icon?: string;
  sort_order?: number;
  platform_id?: number;
  category_id?: number;
}

export interface Order {
  id: string;
  service_id: number;
  link: string;
  quantity: number;
  status: string;
  provider_order_id?: string;
  refill_status?: string;
  refill_history?: any[];
  cost: number;
  charge: number;
  charge_usd?: number;
  currency: string;
  created_at: string;
  details?: Record<string, any>;
  start_count?: number;
  remaining?: number;
  service_name?: string;
  services: Service;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'success' | 'promotion';
  is_active?: boolean;
  created_at: string;
}

export interface Ticket {
  id: string;
  subject: string;
  status: string;
  category: string;
  created_at: string;
  ticket_messages: {
    id: string;
    sender: 'user' | 'admin';
    message: string;
    created_at: string;
  }[];
}

export interface Transaction {
  id: string;
  type: 'add_fund' | 'order_charge' | 'refund' | 'adjustment' | 'reward';
  amount: number;
  currency: string;
  status: 'pending' | 'success' | 'failed';
  reference?: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface Gateway {
  id: string;
  name: string;
  enabled: boolean;
  icon?: string;
  description?: string;
}

export interface Promo {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  discount_value: number;
  expires_at: string | null;
  is_active: boolean;
  min_order_amount?: number;
  max_uses?: number;
  per_user_limit?: number;
}

export type TabType = 'home' | 'services' | 'new_order' | 'orders' | 'notifications' | 'support' | 'account' | 'refills' | 'add_funds';

export const SERVICE_TYPE_FIELDS: Record<string, { label: string; key: string; type: string; placeholder?: string; options?: any }[]> = {
  'Default': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' }
  ],
  'Custom Comments': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Comments (one per line)', key: 'comments', type: 'textarea', placeholder: 'Enter comments...' }
  ],
  'Mentions Hashtag': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Hashtag', key: 'hashtag', type: 'text', placeholder: 'Enter hashtag' }
  ],
  'Mentions User Followers': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Username', key: 'username', type: 'text', placeholder: 'Enter username' }
  ],
  'Mentions Media Likers': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Media Link', key: 'media', type: 'url', placeholder: 'Enter media link' }
  ],
  'SEO': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Keywords (one per line)', key: 'keywords', type: 'textarea', placeholder: 'Enter keywords...' }
  ],
  'Subscriptions': [
    { label: 'Username', key: 'username', type: 'text', placeholder: 'Enter username' },
    { label: 'Min Quantity', key: 'min', type: 'number', placeholder: 'Min' },
    { label: 'Max Quantity', key: 'max', type: 'number', placeholder: 'Max' },
    { label: 'Delay (minutes)', key: 'delay', type: 'number', placeholder: 'Delay' },
    { label: 'Expiry Date', key: 'expiry', type: 'date', placeholder: 'Expiry' },
    { label: 'Posts Count', key: 'posts', type: 'number', placeholder: 'Posts' },
    { label: 'Old Posts', key: 'old_posts', type: 'number', placeholder: 'Old posts' }
  ],
  'Polls': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Answer Number', key: 'answer_number', type: 'number', placeholder: 'Answer number' }
  ],
  'Web Traffic': [
    { label: 'Target Link', key: 'link', type: 'url', placeholder: 'https://...' },
    { label: 'Quantity', key: 'quantity', type: 'number', placeholder: 'Enter quantity' },
    { label: 'Device', key: 'device', type: 'select', options: ['Desktop', 'Mobile', 'Tablet'] },
    { label: 'Country', key: 'country', type: 'text', placeholder: 'e.g. USA' },
    { label: 'Type of Traffic', key: 'type_of_traffic', type: 'text', placeholder: 'e.g. Social' },
    { label: 'Referring URL', key: 'referring_url', type: 'url', placeholder: 'https://...' },
    { label: 'Google Keyword', key: 'google_keyword', type: 'text', placeholder: 'Enter keyword' }
  ]
};
