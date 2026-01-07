import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

declare global {
  interface Window {
    bpToast: {
      show: (message: string, type?: 'success' | 'error' | 'info') => void;
    }
  }
}

export const toast = {
  success: (message: string) => {
    if (typeof window !== 'undefined' && window.bpToast) {
      window.bpToast.show(message, 'success');
    }
  },
  error: (message: string) => {
    if (typeof window !== 'undefined' && window.bpToast) {
      window.bpToast.show(message, 'error');
    }
  },
  info: (message: string) => {
    if (typeof window !== 'undefined' && window.bpToast) {
      window.bpToast.show(message, 'info');
    }
  }
};
