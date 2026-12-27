import React, { createContext, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const ApiContext = createContext(null);
export function DataProvider({ children, client, household, userId }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: Infinity, retry: false } },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <ApiContext.Provider value={{ client, household, userId, isDemo: !client }}>
        {children}
      </ApiContext.Provider>
    </QueryClientProvider>
  );
}
