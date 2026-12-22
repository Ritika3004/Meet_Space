import { Route, Routes } from "react-router";
import { AppShell } from "./components/layout/AppShell";
import { GuestOnly, RequireAdmin, RequireAuth } from "./features/auth/guards";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { AdminPage } from "./pages/placeholders";
import { CalendarPage } from "./pages/CalendarPage";
import { FindRoomPage } from "./pages/FindRoomPage";
import { MyBookingsPage } from "./pages/MyBookingsPage";

export function App() {
  return (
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
  );
}
