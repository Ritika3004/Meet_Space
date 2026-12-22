import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Page not found");
  return (
    <main id="main" className="grid min-h-screen place-items-center px-4 text-center">
      <div>
        <p className="text-sm font-semibold text-primary">404</p>
        <h1 className="mt-2 text-2xl font-bold">We couldn't find that page</h1>
        <Link to="/" className="mt-4 inline-block font-semibold text-primary hover:underline">Go to Find a room</Link>
      </div>
    </main>
  );
}
