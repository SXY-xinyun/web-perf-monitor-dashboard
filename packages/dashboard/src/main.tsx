import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from './App'
import { ErrorToaster } from './components/ErrorToaster'
import { installGlobalErrorCapture } from './lib/errorCapture'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 1,
      onError: (err) => {
        console.error('[tanstack-mutation]', err)
      },
    },
  },
})

function Root() {
  useEffect(() => installGlobalErrorCapture(), [])

  return (
    <>
      <App />
      <ErrorToaster />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Root />
    </QueryClientProvider>
  </StrictMode>,
)
