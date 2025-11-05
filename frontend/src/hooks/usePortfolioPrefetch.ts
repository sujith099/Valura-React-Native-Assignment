import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getJSON } from '@/api/client';

type PortfolioPage = { page: number; pageSize: number; total: number; items: { id: number; symbol: string; shares: number }[] };

export function usePortfolioPrefetch() {
  const qc = useQueryClient();
  const q = useQuery<PortfolioPage>({
    queryKey: ['portfolio', 1],
    queryFn: () => getJSON('/portfolio?page=1'),
    staleTime: 30_000,
    cacheTime: 120_000,
    onSuccess: (data) => {
      const next = data.page + 1;
      if (next * data.pageSize <= data.total) {
        qc.prefetchQuery({ queryKey: ['portfolio', next], queryFn: () => getJSON(`/portfolio?page=${next}`) });
      }
    },
  });
  return q;
}