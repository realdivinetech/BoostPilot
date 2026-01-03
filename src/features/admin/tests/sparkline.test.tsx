import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import Sparkline from '../components/sparkline';
import React from 'react';

describe('Sparkline', () => {
  it('renders an empty svg when values are empty', () => {
    const { container } = render(<Sparkline values={[]} />);
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg?.querySelector('path')).not.toBeInTheDocument();
  });

  it('renders a path when values are provided', () => {
    const values = [10, 20, 15, 30, 25];
    const { container } = render(<Sparkline values={values} />);
    const path = container.querySelector('path');
    expect(path).toBeInTheDocument();
    
    const d = path?.getAttribute('d');
    expect(d).toContain('M');
    expect(d).toContain('L');
  });

  it('respects width and height props', () => {
    const { container } = render(<Sparkline values={[1, 2, 3]} width={200} height={50} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('width', '200');
    expect(svg).toHaveAttribute('height', '50');
  });

  it('handles single value correctly', () => {
    const { container } = render(<Sparkline values={[10]} />);
    const path = container.querySelector('path');
    expect(path).toBeInTheDocument();
  });
});
