import { useEffect } from "react";

/** Each page sets a unique title, which screen readers announce on navigation. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · MeetSpace`;
  }, [title]);
}
