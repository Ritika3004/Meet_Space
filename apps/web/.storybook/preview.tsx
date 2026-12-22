import type { Preview } from "@storybook/react-vite";
import { ToastProvider } from "../src/components/ui";
import "../src/styles/index.css";

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Colour theme",
      toolbar: { title: "Theme", icon: "mirror", items: ["light", "dark"], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: "light" },
  decorators: [
    (Story, { globals }) => {
      document.documentElement.classList.toggle("dark", globals.theme === "dark");
      return (
        <ToastProvider>
          <div className="bg-canvas p-6 text-fg">
            <Story />
          </div>
        </ToastProvider>
      );
    },
  ],
  parameters: {
    layout: "fullscreen",
    // Accessibility violations fail the story in the a11y panel and in test runs.
    a11y: { test: "error" },
  },
};
export default preview;
