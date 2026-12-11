import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from '../lib/api';
import { QueryState } from './QueryState';

afterEach(cleanup);

function Harness({ fn, empty }: { fn: () => Promise<string[]>; empty?: boolean }) {
  const [key] = useState(() => Math.random());
  const q = useQuery({ queryKey: ['t', key], queryFn: fn, retry: false });
  return (
    <QueryState query={q} loading={<p>loading…</p>} isEmpty={empty ? (d) => d.length === 0 : undefined} empty={<p>nothing here</p>}>
      {(d) => <p>items: {d.join(',')}</p>}
    </QueryState>
  );
}

const renderWith = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe('QueryState', () => {
  it('shows loading, then content', async () => {
    renderWith(<Harness fn={async () => ['a', 'b']} />);
    expect(screen.getByText('loading…')).toBeTruthy();
    expect(await screen.findByText('items: a,b')).toBeTruthy();
  });

  it('shows the empty state', async () => {
    renderWith(<Harness fn={async () => []} empty />);
    expect(await screen.findByText('nothing here')).toBeTruthy();
  });

  it('explains a rejected API key', async () => {
    renderWith(
      <Harness
        fn={async () => {
          throw new ApiError(502, 'UPSTREAM_UNAUTHORIZED', 'rejected');
        }}
      />,
    );
    expect(await screen.findByText('API key rejected')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('offers a retry for transient errors', async () => {
    renderWith(
      <Harness
        fn={async () => {
          throw new ApiError(504, 'UPSTREAM_TIMEOUT', 'slow');
        }}
      />,
    );
    expect(await screen.findByRole('button', { name: /try again/i })).toBeTruthy();
  });
});
