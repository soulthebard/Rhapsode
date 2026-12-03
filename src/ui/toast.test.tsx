/** Markup checks for the toast region. Timing, hover, focus and layout are checked in a browser: tests/browser/toast.e2e.ts. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ToastRegion, TOAST_MS } from "./toast";

const nothing = () => undefined;

describe("the toast region", () => {
  test("is a live region that is always on the page, and empty when there is nothing to say", () => {
    const html = renderToStaticMarkup(<ToastRegion message={null} onDismiss={nothing} />);
    expect(html).toBe('<div class="toast-region" role="status"></div>');
  });

  test("shows the message with its tone, any action, and a named dismiss button", () => {
    const html = renderToStaticMarkup(<ToastRegion onDismiss={nothing}
      message={{ token: {}, tone: "success", children: <><span>Singer updated.</span><button type="button">Undo</button></> }} />);
    expect(html).toContain("note--success");
    expect(html).toContain("<span>Singer updated.</span>");
    expect(html).toContain(">Undo</button>");
    expect(html).toContain('aria-label="Dismiss notification"');
    // It takes no focus by itself: nothing in it is autofocused.
    expect(html).not.toContain("autofocus");
    expect(html).not.toContain("data-autofocus");
  });

  test("can sit above the dashboard's action bar", () => {
    expect(renderToStaticMarkup(<ToastRegion message={null} onDismiss={nothing} clearOfActions />)).toContain("toast-region--above-actions");
  });

  test("lasts about five seconds", () => {
    expect(TOAST_MS).toBe(5000);
  });
});
