// editor/src/utils/previewFrame.js

/** Screens the preview can imitate; null follows the panel's own size. */
export const DEVICES = {
  fit: null,
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  phone: { width: 375, height: 667 },
};

const MARGIN = 20; // around a tablet or phone

/**
 * Size and place the page inside the preview panel. A screen wider than the
 * panel is laid out at its real width and scaled down, so the page's own
 * breakpoints apply.
 *
 * @param {string} device - Key of DEVICES
 * @param {{ width: number, height: number }} panel
 * @returns {{ width: number, height: number, scale: number, x: number, y: number }}
 */
export function previewFrame(device, panel) {
  const screen = DEVICES[device];
  if (!screen) return { ...panel, scale: 1, x: 0, y: 0 };

  const y = device === 'desktop' ? 0 : MARGIN;
  const scale = Math.min(1, Math.max(0, panel.width - y * 2) / screen.width);
  const room = scale && Math.max(0, panel.height - y * 2) / scale;
  return {
    width: screen.width,
    // A desktop window fills the panel; the others keep their shape.
    height: device === 'desktop' ? room : Math.min(screen.height, room),
    scale,
    x: (panel.width - screen.width * scale) / 2,
    y,
  };
}
