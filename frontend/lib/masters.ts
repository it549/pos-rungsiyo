// Small, stable reference data used to power dropdowns.

// Tax rates offered on the product form (Thai VAT).
export const TAX_RATES = [0, 7] as const;

// Unit codes that cover the units a general retail shop is likely to need.
export const UQC_UNITS: { code: string; name: string }[] = [
  { code: "BAG", name: "BAGS" },
  { code: "BAL", name: "BALE" },
  { code: "BDL", name: "BUNDLES" },
  { code: "BOX", name: "BOX" },
  { code: "BTL", name: "BOTTLES" },
  { code: "CAN", name: "CANS" },
  { code: "CTN", name: "CARTONS" },
  { code: "DOZ", name: "DOZENS" },
  { code: "DRM", name: "DRUMS" },
  { code: "GMS", name: "GRAMMES" },
  { code: "GRS", name: "GROSS" },
  { code: "KGS", name: "KILOGRAMS" },
  { code: "KLR", name: "KILOLITRE" },
  { code: "MLT", name: "MILLILITRE" },
  { code: "MTR", name: "METERS" },
  { code: "MTS", name: "METRIC TON" },
  { code: "NOS", name: "NUMBERS" },
  { code: "PAC", name: "PACKS" },
  { code: "PCS", name: "PIECES" },
  { code: "PRS", name: "PAIRS" },
  { code: "QTL", name: "QUINTAL" },
  { code: "ROL", name: "ROLLS" },
  { code: "SET", name: "SETS" },
  { code: "SQF", name: "SQUARE FEET" },
  { code: "SQM", name: "SQUARE METERS" },
  { code: "TBS", name: "TABLETS" },
  { code: "THD", name: "THOUSANDS" },
  { code: "TON", name: "TONNES" },
  { code: "TUB", name: "TUBES" },
  { code: "UNT", name: "UNITS" },
  { code: "YDS", name: "YARDS" },
  { code: "OTH", name: "OTHERS" },
];

// Generic starter categories offered as datalist suggestions on the product
// form — not authoritative, just common retail groupings to speed up data
// entry. The field stays free text; existing categories already in the
// catalog are suggested too (see ProductModal).
export const GENERIC_PRODUCT_CATEGORIES = [
  "Groceries",
  "Beverages",
  "Snacks",
  "Household",
  "Personal Care",
  "Stationery",
  "Electronics",
  "Clothing",
  "Footwear",
  "Toys",
  "Pharmacy",
  "Other",
] as const;
