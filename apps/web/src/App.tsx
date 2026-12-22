import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { AppShell } from "./components/layout/AppShell";
import { Spinner } from "./components/ui";
import { GuestOnly, RequireAdmin, RequireAuth } from "./features/auth/guards";
import { LoginPage } from "./pages/LoginPage";
import { FindRoomPage } from "./pages/FindRoomPage";
import { NotFoundPage } from "./pages/NotFoundPage";

// The landing pages load with the app; the rest load on first visit (smaller first download).
const RegisterPage = lazy(() => import("./pages/RegisterPage").then((m) => ({ default: m.RegisterPage })));
const MyBookingsPage = lazy(() => import("./pages/MyBookingsPage").then((m) => ({ default: m.MyBookingsPage })));
const CalendarPage = lazy(() => import("./pages/CalendarPage").then((m) => ({ default: m.CalendarPage })));
const AdminPage = lazy(() => import("./pages/AdminPage").then((m) => ({ default: m.AdminPage })));

function PageLoading() {
  return (
    <div className="grid min-h-[40vh] place-items-center text-fg-muted">
      <Spinner className="size-6" label="Loading page" />
    </div>
  );
}

export function App() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
        <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
        <Route element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route index element={<FindRoomPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="bookings" element={<MyBookingsPage />} />
          <Route path="admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
