import { describe, expect, it } from "vitest";
import { opensNewPage } from "./navigation-loading";

const at = "https://example.in/cars?fuel=petrol";

describe("opensNewPage", () => {
  it.each(["/vehicles", "/cars/swift", "/cars", "?fuel=diesel", "/cars?fuel=petrol&page=2", "https://example.in/"])("shows the loader for %s", (href) => {
    expect(opensNewPage(href, at)).toBe(true);
  });

  it.each([
    ["the current page", "/cars?fuel=petrol"],
    ["a section of this page", "#prices"],
    ["a section, written in full", "/cars?fuel=petrol#prices"],
    ["another site", "https://supabase.com/cars"],
    ["a phone number", "tel:+919999999999"],
    ["an email address", "mailto:hello@example.in"],
    ["a CSV export", "/api/admin/export?type=sales"],
    ["an invalid address", "http://["],
  ])("stays quiet for %s", (_, href) => {
    expect(opensNewPage(href, at)).toBe(false);
  });
});
