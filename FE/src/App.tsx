import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/contexts/AuthProvider';
import { queryClient } from '@/services/queryClient';
import { router } from '@/routes/router';

// Sonner tự đặt font hệ thống cho khung toast: gán lại Inter như font-sans của toàn ứng dụng.
const TOAST_FONT = '"Inter Variable", Inter, system-ui, sans-serif';

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <Toaster
          theme="dark"
          position="bottom-right"
          richColors
          closeButton
          style={{ fontFamily: TOAST_FONT }}
          toastOptions={{ style: { fontFamily: TOAST_FONT } }}
        />
      </AuthProvider>
    </QueryClientProvider>
  );
}
