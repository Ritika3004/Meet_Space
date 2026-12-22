import { Construction } from "lucide-react";
import { Card } from "../components/ui";
import { useDocumentTitle } from "../lib/useDocumentTitle";

function ComingSoon({ title, phase }: { title: string; phase: number }) {
  useDocumentTitle(title);
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title" className="text-2xl font-bold tracking-tight">{title}</h1>
      <Card className="mt-6 flex items-center gap-3 text-fg-muted">
        <Construction aria-hidden className="size-5" />
        <p>This screen is built in Phase {phase}.</p>
      </Card>
    </section>
  );
}

export const FindRoomPage = () => <ComingSoon title="Find a room" phase={3} />;
export const CalendarPage = () => <ComingSoon title="Calendar" phase={4} />;
export const MyBookingsPage = () => <ComingSoon title="My bookings" phase={3} />;
export const AdminPage = () => <ComingSoon title="Admin" phase={5} />;
