import type { Preview } from "@storybook/react-vite"
import "@xyflow/react/dist/base.css"
import "../src/styles.css"
import "../src/themes/catena.css"
import "../src/themes/rubix.css"

const preview: Preview = {
  parameters: { layout: "fullscreen" },
  globalTypes: {
    scheme: {
      description: "Colour scheme",
      toolbar: { title: "Scheme", items: ["dark", "light"], dynamicTitle: true },
    },
  },
  initialGlobals: { scheme: "dark" },
  decorators: [
    (Story) => (
      <div style={{ height: "100vh" }}>
        <Story />
      </div>
    ),
  ],
}
export default preview
