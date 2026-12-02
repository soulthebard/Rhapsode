import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { softBreaks } from "./singer-surfaces";

const markup = (name: string) => renderToStaticMarkup(<span>{softBreaks(name)}</span>);
const text = (html: string) => html.replace(/<[^>]*>/g, "");

describe("soft breaks in long usernames", () => {
  test("a long username gets a place to wrap after each separator, and its text is unchanged", () => {
    const name = "thirty_two_character_username_01";
    expect(markup(name)).toBe("<span>thirty_<wbr/>two_<wbr/>character_<wbr/>username_<wbr/>01</span>");
    expect(text(markup(name))).toBe(name);
    expect(text(markup("marrowlark.tidewright.quill.nova"))).toBe("marrowlark.tidewright.quill.nova");
    expect(markup("marrowlark.tidewright.quill.nova")).toContain(".<wbr/>tidewright");
    expect(markup("ends-with-dash-")).toBe("<span>ends-<wbr/>with-<wbr/>dash-</span>");
  });

  test("a short username, and one with no separator, is left as plain text", () => {
    expect(markup("tidewright")).toBe("<span>tidewright</span>");
    expect(markup("quill_ember")).toBe("<span>quill_ember</span>");
    expect(markup("abcdefghijklmnopqrstuvwxyzabcdef")).toBe("<span>abcdefghijklmnopqrstuvwxyzabcdef</span>");
  });
});
