'use client';

import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class AdminErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Admin Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[400px] p-8 text-center space-y-6 animate-in fade-in duration-500">
          <div className="p-4 bg-red-500/10 rounded-full">
            <AlertCircle className="w-12 h-12 text-red-500" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-black uppercase tracking-tight">Something went wrong</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto font-medium">
              An unexpected error occurred in the admin panel. Our team has been notified.
            </p>
            {this.state.error && (
              <div className="mt-4 p-3 bg-muted/50 rounded-lg text-left overflow-auto max-h-32 border border-border">
                <code className="text-[10px] font-mono text-red-600 dark:text-red-400">
                  {this.state.error.message}
                </code>
              </div>
            )}
          </div>
          <Button 
            onClick={() => window.location.reload()}
            variant="outline"
            className="flex items-center gap-2 font-bold uppercase text-[10px] tracking-widest px-6"
          >
            <RotateCcw size={14} />
            Reload Page
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
