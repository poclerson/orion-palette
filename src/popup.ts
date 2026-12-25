import { createPalette } from "./shared/palette";

const palette = createPalette(document.getElementById("app")!, {
  mode: "popup",
  onHide: () => window.close(),
});
palette.open();
