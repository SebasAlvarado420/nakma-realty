import { describe, it, expect } from "vitest";
import { alertMatches, parsePrice, type AlertProp } from "@/lib/alert-matching";

const base: AlertProp = {
  location: "Tamarindo",
  province: "Guanacaste",
  price: "$450,000",
  bedrooms: 3,
  property_type: "Home",
  archived: false,
  status: null,
};

const anyCriteria = {
  zones: null,
  types: null,
  min_price: null,
  max_price: null,
  bedrooms_min: null,
};

describe("parsePrice", () => {
  it("extrae el número de formatos con símbolos y comas", () => {
    expect(parsePrice("$450,000")).toBe(450000);
    expect(parsePrice("USD 1,250,000")).toBe(1250000);
    expect(parsePrice(null)).toBeNull();
    expect(parsePrice("Price Upon Request")).toBeNull();
  });
});

describe("alertMatches", () => {
  it("sin criterios: toda propiedad activa calza", () => {
    expect(alertMatches(anyCriteria, base)).toBe(true);
  });

  it("excluye archivadas, vendidas y alquiladas", () => {
    expect(alertMatches(anyCriteria, { ...base, archived: true })).toBe(false);
    expect(alertMatches(anyCriteria, { ...base, status: "sold" })).toBe(false);
    expect(alertMatches(anyCriteria, { ...base, status: "rented" })).toBe(false);
  });

  it("cruza zona contra location/province (slug con guiones incluido)", () => {
    expect(alertMatches({ ...anyCriteria, zones: ["tamarindo"] }, base)).toBe(true);
    expect(alertMatches({ ...anyCriteria, zones: ["escazu"] }, base)).toBe(false);
    const avellanas = { ...base, location: "Playa Avellanas" };
    expect(
      alertMatches({ ...anyCriteria, zones: ["playa-avellanas"] }, avellanas)
    ).toBe(true);
  });

  it("cruza tipo de propiedad sin importar mayúsculas", () => {
    expect(alertMatches({ ...anyCriteria, types: ["home"] }, base)).toBe(true);
    expect(alertMatches({ ...anyCriteria, types: ["land"] }, base)).toBe(false);
  });

  it("respeta el rango de precio y lo ignora si el precio no es numérico", () => {
    expect(alertMatches({ ...anyCriteria, max_price: 400000 }, base)).toBe(false);
    expect(alertMatches({ ...anyCriteria, min_price: 500000 }, base)).toBe(false);
    expect(
      alertMatches({ ...anyCriteria, min_price: 100000, max_price: 500000 }, base)
    ).toBe(true);
    const sinPrecio = { ...base, price: "Price Upon Request" };
    expect(alertMatches({ ...anyCriteria, max_price: 100 }, sinPrecio)).toBe(true);
  });

  it("respeta bedrooms_min", () => {
    expect(alertMatches({ ...anyCriteria, bedrooms_min: 4 }, base)).toBe(false);
    expect(alertMatches({ ...anyCriteria, bedrooms_min: 3 }, base)).toBe(true);
    expect(
      alertMatches({ ...anyCriteria, bedrooms_min: 1 }, { ...base, bedrooms: null })
    ).toBe(false);
  });
});
