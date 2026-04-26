export interface Provider {
  id: number;
  name: string;
  api_url: string;
  api_key: string;
  status: string;
  latency_ms: number;
  error_rate: number;
  markup_pct: number;
  balance?: number;
  balance_currency?: string;
  is_intentionally_down?: boolean;
  metadata?: any;
  created_at?: string;
}

export interface Service {
  id: number;
  name: string;
  category: string;
  rate_per_1000_base: number;
  min_qty: number;
  max_qty: number;
  is_active: boolean;
  provider_id: number | null;
  provider_service_id: string;
  markup_pct: number;
  eta_hint: string | null;
  delivery_time: string | null;
  platform_id: number | null;
  category_id: number | null;
  icon?: string;
  sort_order?: number;
  description?: string;
  popularity?: number;
  has_refill?: boolean;
  refill_days?: number;
  is_price_locked?: boolean;
  has_cancel?: boolean;
  has_drip?: boolean;
  type?: string;
  extra_parameters?: Record<string, any>;
  field_labels?: Record<string, string>;
  field_descriptions?: Record<string, string>;
  required_fields?: string[];
  health_status?: 'Good' | 'Fair' | 'Poor' | 'Unknown';
  health_metrics?: {
    avg_completion_time: number;
    success_rate: number;
    sample_size: number;
    last_updated: string;
  };
  created_at?: string;
  providers?: Provider;
  categories?: Category & { platforms?: Platform };
  platforms?: Platform;
}

export interface Order {
  id: string;
  user_id: string;
  service_id: number;
  link: string;
  quantity: number;
  status: string;
  provider_order_id?: string;
  cost: number;
  charge?: number;
  currency: string;
  drip?: any;
  details?: Record<string, any>;
  start_count?: number;
  remaining?: number;
  notes?: string;
  refill_status?: string;
  refill_expiry?: string;
  created_at: string;
  updated_at: string;
  completed_at?: string;
  service?: Service;
  users?: { username: string } | { username: string }[];
}

export interface Platform {
  id: number;
  name: string;
  markup_pct: number;
  is_active: boolean;
  icon?: string;
  sort_order?: number;
  created_at?: string;
}

export interface Category {
  id: number;
  platform_id: number;
  name: string;
  markup_pct: number;
  is_active: boolean;
  icon?: string;
  sort_order?: number;
  default_sort?: string;
  created_at?: string;
}

export interface ProvidersClientProps {
  initialProviders: Provider[];
  platforms: Platform[];
  role?: string;
}

export interface SimpleProvider {
  id: number;
  name: string;
  markup_pct: number;
}

export interface ServicesClientProps {
  initialServices: Service[];
  providers: SimpleProvider[];
  platforms: Platform[];
  categories: Category[];
}
