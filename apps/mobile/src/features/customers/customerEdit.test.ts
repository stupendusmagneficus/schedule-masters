import { describe, expect, it } from "vitest";
import { toCustomerUpdate, validateCustomerEdit } from "./customerEdit";

describe("validateCustomerEdit", () => {
  const valid = { email: "", name: "Anna Nováková", phone: "+420 777 123 456" };

  it("accepts a name with a phone or an email", () => {
    expect(validateCustomerEdit(valid)).toBeNull();
    expect(
      validateCustomerEdit({ ...valid, email: "anna@example.cz", phone: "" }),
    ).toBeNull();
  });

  it("rejects a missing name, missing contact and malformed contacts", () => {
    expect(validateCustomerEdit({ ...valid, name: "  " })).toBe("name");
    expect(validateCustomerEdit({ ...valid, phone: "" })).toBe("contact");
    expect(validateCustomerEdit({ ...valid, email: "anna@" })).toBe("email");
    expect(validateCustomerEdit({ ...valid, phone: "12345" })).toBe("phone");
    expect(validateCustomerEdit({ ...valid, phone: "777 abc 456" })).toBe(
      "phone",
    );
  });
});

describe("toCustomerUpdate", () => {
  it("trims, lower-cases the email and keeps normalized columns in step", () => {
    expect(
      toCustomerUpdate({
        email: " Anna@Example.CZ ",
        name: "  Anna   Nováková ",
        phone: " +420 777 123 456 ",
      }),
    ).toEqual({
      email: "anna@example.cz",
      name: "Anna Nováková",
      normalized_email: "anna@example.cz",
      normalized_phone: "+420 777 123 456",
      phone: "+420 777 123 456",
    });
    expect(toCustomerUpdate({ email: "", name: "Anna", phone: "" })).toEqual({
      email: null,
      name: "Anna",
      normalized_email: null,
      normalized_phone: null,
      phone: null,
    });
  });
});
