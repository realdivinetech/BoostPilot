export interface Provider {
  id: number;
  name: string;
  api_url: string;
  api_key: string;
  status: string;
  latency_ms: number;
  error_rate: number;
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
  description?: string;
  created_at?: string;
}

export interface ProvidersClientProps {
  initialProviders: Provider[];
}

export interface SimpleProvider {
  id: number;
  name: string;
}

export interface ServicesClientProps {
  initialServices: Service[];
  providers: SimpleProvider[];
}
