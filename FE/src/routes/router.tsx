import { Suspense, type ReactNode } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { PageLoader } from '@/components/PageLoader';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { ROLES } from '@/models/roles';
import { RouteError } from '@/pages/errors/RouteError';
import { CustomerRoute } from './CustomerRoute';
import { GuestRoute } from './GuestRoute';
import * as P from './lazyPages';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

const page = (node: ReactNode) => <Suspense fallback={<PageLoader />}>{node}</Suspense>;

const management = [ROLES.owner, ROLES.admin];

/** Cấu hình route (dùng chung cho ứng dụng và test dựng router trong bộ nhớ). */
export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          {
            // Staff/Owner/Admin không vào khu khách: chuyển về trang quản lý.
            element: <CustomerRoute />,
            children: [
              { index: true, element: page(<P.HomePage />) },
              { path: 'movies', element: page(<P.MoviesPage />) },
              { path: 'movies/:id', element: page(<P.MovieDetailPage />) },
              {
                element: <ProtectedRoute />,
                children: [
                  { path: 'booking/:showtimeId', element: page(<P.BookingPage />) },
                  { path: 'payment/result', element: page(<P.PaymentResultPage />) },
                  { path: 'tickets', element: page(<P.MyTicketsPage />) },
                  { path: 'tickets/:id', element: page(<P.TicketDetailPage />) },
                  { path: 'profile', element: page(<P.ProfilePage />) },
                ],
              },
            ],
          },
          { path: '403', element: page(<P.ForbiddenPage />) },
          { path: '*', element: page(<P.NotFoundPage />) },
        ],
      },
      {
        element: <GuestRoute />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: 'login', element: page(<P.LoginPage />) },
              { path: 'register', element: page(<P.RegisterPage />) },
            ],
          },
        ],
      },
      {
        element: (
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        ),
        children: [
          {
            element: <RoleRoute roles={management} />,
            children: [
              { path: 'dashboard', element: page(<P.DashboardPage />) },
              { path: 'manage/cinemas', element: page(<P.CinemasPage />) },
              { path: 'manage/showtimes', element: page(<P.ShowtimesPage />) },
              { path: 'manage/foods', element: page(<P.FoodsPage />) },
              { path: 'manage/discounts', element: page(<P.DiscountsPage />) },
            ],
          },
          {
            element: <RoleRoute roles={[ROLES.admin]} />,
            children: [
              { path: 'admin/users', element: page(<P.AdminUsersPage />) },
              { path: 'admin/movies', element: page(<P.AdminMoviesPage />) },
            ],
          },
          {
            element: <RoleRoute roles={[ROLES.staff, ...management]} />,
            children: [{ path: 'staff/check-in', element: page(<P.CheckInPage />) }],
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
