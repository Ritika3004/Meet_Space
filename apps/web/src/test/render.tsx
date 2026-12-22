import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { QueryClient } from "@tanstack/react-query";
import { Providers } from "../providers";
import { App } from "../App";

export function testQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}

/** Exposes the current URL so tests can assert on redirects. */
function LocationProbe() {
  const loc = useLocation();
  return <output data-testid="location">{loc.pathname + loc.search}</output>;
}

export function renderApp(path = "/") {
  const user = userEvent.setup();
  const utils = render(
    <Providers client={testQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Routes><Route path="*" element={<LocationProbe />} /></Routes>
      </MemoryRouter>
    </Providers>,
  );
  return { user, ...utils };
}

export function renderUi(ui: ReactElement) {
  const user = userEvent.setup();
  return { user, ...render(<Providers client={testQueryClient()}>{ui}</Providers>) };
}
