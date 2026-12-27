import { describe, expect, it } from "vitest";
import {
  detectCircularCalculations,
  evaluateFormula,
  extractDependencies,
} from "../calculation";
import { validateFieldValue, validateSchemaValues } from "../validation";
import { PAPER_SIZES_MM, toPx } from "../../print/paper-sizes";
import { cn } from "../../../../shared/utils/cn";
import type { FormField, FormSchema } from "../../types/schema";

describe("Form Builder calculation engine", () => {
  it("evaluates arithmetic expressions with field references safely", () => {
    const res = evaluateFormula("{qty} * {price} + 10", {
      qty: 3,
      price: 25,
    });
    expect(res.error).toBeUndefined();
    expect(res.value).toBe(85);
  });

  it("handles division by zero and invalid syntax safely without crashing", () => {
    const divZero = evaluateFormula("{a} / {b}", { a: 10, b: 0 });
    expect(divZero.value).toBe(0);
    const invalid = evaluateFormula("{a} + * 5", { a: 10 });
    expect(invalid.error).toBeDefined();
    expect(invalid.value).toBe(0);
  });

  it("extracts dependencies and detects circular formulas", () => {
    expect(extractDependencies("{subtotal} + {tax}")).toEqual([
      "subtotal",
      "tax",
    ]);
    expect(
      detectCircularCalculations({
        a: "{b} + 1",
        b: "{a} + 1",
      }),
    ).toBeTruthy();
    expect(
      detectCircularCalculations({
        total: "{price} * {qty}",
      }),
    ).toBeNull();
  });
});

describe("Form Builder validation engine", () => {
  const emailField: FormField = {
    id: "email",
    name: "email",
    type: "email",
    label: "Work Email",
    required: true,
  };

  it("validates required and email fields", () => {
    expect(validateFieldValue(emailField, "")).toContain("required");
    expect(validateFieldValue(emailField, "invalid-email")).toContain(
      "valid email",
    );
    expect(validateFieldValue(emailField, "user@example.com")).toBeNull();
  });

  it("skips validation for hidden fields in validateSchemaValues", () => {
    const schema: FormSchema = {
      id: "s1",
      title: "Test",
      version: 1,
      settings: {},
      logic: [],
      sections: [{ id: "sec1", title: "Step 1", fields: [emailField] }],
    };
    const errors = validateSchemaValues(
      schema,
      {},
      { email: { hidden: true } },
    );
    expect(errors).toEqual({});
  });
});

describe("Paper sizes & shared utilities", () => {
  it("converts mm and inches to CSS pixels accurately", () => {
    expect(toPx(1, "in")).toBe(96);
    expect(PAPER_SIZES_MM.A4.widthMm).toBe(210);
    expect(PAPER_SIZES_MM.A4.heightMm).toBe(297);
  });

  it("merges class names via cn()", () => {
    const isHidden = false;
    expect(cn("px-2", isHidden ? "hidden" : undefined, "py-1")).toBe(
      "px-2 py-1",
    );
  });
});
