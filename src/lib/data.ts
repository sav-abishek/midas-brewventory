import type { AgeBucket, Benefit, Category, CategoryKey, CategoryScope, CategorySignals, Material, MaterialFilter, MaterialInputs, Scenario, ScenarioSnapshot, SpendPoint, TrendPoint, Zone } from './domain.ts';

// Wholly fictional demonstration fixture. Provenance and limitations are in
// public/scenario-manifest.json. All money is USD integer cents. No system action
// or Finance recognition follows from these precomputed demonstration values.
export const categories: readonly Category[] = [
  {
    "key": "raw",
    "name": "Raw materials",
    "stockCents": 720000000,
    "normalReceiptsCents": 120000000,
    "riskReceiptsCents": 240000000,
    "consumptionCents": 120000000
  },
  {
    "key": "packaging",
    "name": "Packaging",
    "stockCents": 560000000,
    "normalReceiptsCents": 140000000,
    "riskReceiptsCents": 280000000,
    "consumptionCents": 140000000
  },
  {
    "key": "spares",
    "name": "Spare parts",
    "stockCents": 840000000,
    "normalReceiptsCents": 100000000,
    "riskReceiptsCents": 200000000,
    "consumptionCents": 100000000
  },
  {
    "key": "finished",
    "name": "Finished goods",
    "stockCents": 360000000,
    "normalReceiptsCents": 60000000,
    "riskReceiptsCents": 120000000,
    "consumptionCents": 60000000
  }
];

export const materials: readonly Material[] = [
  {
    "id": "motor-15kw",
    "code": "EU-SP-4101",
    "name": "Drive motor, 15 kW",
    "category": "spares",
    "plant": "Harbor Plant",
    "sourcePlant": "Cedar Plant",
    "action": "move",
    "stage": "Request approved",
    "unit": "motor",
    "stockQuantity": 32,
    "requiredQuantity": 20,
    "proposedQuantity": 20,
    "unitPriceCents": 600000,
    "costsCents": 650000,
    "bookValueCents": 19200000,
    "ageDays": 540,
    "coverDays": 480,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "An incoming purchase duplicates 20 unallocated motors at Cedar Plant.",
    "recommendation": "Review moving 20 matching motors and reducing the linked purchase by 20.",
    "evidence": [
      "requirement EU-REQ-101: 20 motors at $6,000 each.",
      "stock check: 32 motors, including 12 protected for maintenance; only 20 are available.",
      "specification check: voltage, shaft and rating match the receiving requirement.",
      "Estimated transfer and handling cost: $6,500. Human approval remains pending."
    ],
    "blockers": [],
    "protectedQuantity": 12
  },
  {
    "id": "bearing-set",
    "code": "EU-SP-4102",
    "name": "Sealed bearing set",
    "category": "spares",
    "plant": "Cedar Plant",
    "sourcePlant": null,
    "action": "buy-less",
    "stage": "Request made",
    "unit": "set",
    "stockQuantity": 120,
    "requiredQuantity": 40,
    "proposedQuantity": 40,
    "unitPriceCents": 200000,
    "costsCents": 200000,
    "bookValueCents": 24000000,
    "ageDays": 740,
    "coverDays": 720,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "A planned purchase can be covered by matching unallocated stock already on site.",
    "recommendation": "Review using 40 on-site sets before placing the linked purchase.",
    "evidence": [
      "requirement EU-REQ-102: 40 sets at $2,000 each.",
      "store check: 120 sets on hand; 40 matching sets are unallocated and usable.",
      "Estimated inspection and handling cost: $2,000. Human approval remains pending."
    ],
    "blockers": [],
    "protectedQuantity": 80
  },
  {
    "id": "pilsner-malt",
    "code": "EU-RM-2101",
    "name": "Pilsner malt",
    "category": "raw",
    "plant": "Harbor Plant",
    "sourcePlant": "Cedar Plant",
    "action": "move",
    "stage": "Order placed",
    "unit": "kg",
    "stockQuantity": 360000,
    "requiredQuantity": 300000,
    "proposedQuantity": 300000,
    "unitPriceCents": 200,
    "costsCents": 2400000,
    "bookValueCents": 72000000,
    "ageDays": 105,
    "coverDays": 92,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "Incoming malt will add stock while the network has an unallocated matching batch.",
    "recommendation": "Review moving 300,000 kg and reducing the matching external requirement.",
    "evidence": [
      "requirement EU-REQ-103: 300,000 kg at $2.00 per kg.",
      "batch check: matching specification, quality release and remaining life fit the receiving schedule.",
      "source plan preserves 60,000 kg for local demand.",
      "Estimated freight and handling cost: $24,000. Human approval remains pending."
    ],
    "blockers": [],
    "protectedQuantity": 60000,
    "procurementException": "Order quantity exceeds the requirement after available stock is considered."
  },
  {
    "id": "maize-grits",
    "code": "EU-RM-2102",
    "name": "Brewing maize grits",
    "category": "raw",
    "plant": "Cedar Plant",
    "sourcePlant": "Linden Plant",
    "action": "move",
    "stage": "Request approved",
    "unit": "kg",
    "stockQuantity": 220000,
    "requiredQuantity": 150000,
    "proposedQuantity": 150000,
    "unitPriceCents": 200,
    "costsCents": 1200000,
    "bookValueCents": 44000000,
    "ageDays": 130,
    "coverDays": 110,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "A matching network batch can cover the upcoming maize purchase.",
    "recommendation": "Move 150,000 kg and reduce the linked purchase after the required reviews.",
    "evidence": [
      "Requirement EU-REQ-104: 150,000 kg at $2.00 per kg.",
      "Batch and demand checks: 150,000 kg is usable, unallocated and needed at Cedar.",
      "Freight and handling quote: $12,000."
    ],
    "blockers": [],
    "protectedQuantity": 70000,
    "procurementException": "An earlier consumption spike carried into the next purchase schedule."
  },
  {
    "id": "amber-bottle",
    "code": "EU-PK-3101",
    "name": "Amber glass bottle, 330 ml",
    "category": "packaging",
    "plant": "Harbor Plant",
    "sourcePlant": "Cedar Plant",
    "action": "move",
    "stage": "Request approved",
    "unit": "bottle",
    "stockQuantity": 1500000,
    "requiredQuantity": 1200000,
    "proposedQuantity": 1200000,
    "unitPriceCents": 50,
    "costsCents": 3100000,
    "bookValueCents": 75000000,
    "ageDays": 210,
    "coverDays": 170,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "Matching bottles at Cedar can cover part of Harbor’s incoming requirement.",
    "recommendation": "Review moving 1,200,000 bottles and reducing the linked purchase by the same quantity.",
    "evidence": [
      "requirement EU-REQ-105: 1,200,000 bottles at $0.50 each.",
      "technical check: neck finish, bottle specification and line compatibility match.",
      "allocation leaves 300,000 bottles for source demand.",
      "Estimated freight, inspection and handling cost: $31,000. Human approval remains pending."
    ],
    "blockers": [],
    "protectedQuantity": 300000,
    "formatCompatibility": "330 ml amber glass; compatible neck finish and filling line"
  },
  {
    "id": "printed-carton",
    "code": "EU-PK-3102",
    "name": "Printed carton, 24-pack",
    "category": "packaging",
    "plant": "Linden Plant",
    "sourcePlant": null,
    "action": "buy-less",
    "stage": "Order placed",
    "unit": "carton",
    "stockQuantity": 460000,
    "requiredQuantity": 300000,
    "proposedQuantity": 300000,
    "unitPriceCents": 100,
    "costsCents": 900000,
    "bookValueCents": 46000000,
    "ageDays": 400,
    "coverDays": 320,
    "readiness": "review",
    "avoidsPurchase": true,
    "issue": "An open purchase overlaps with usable cartons already held at Linden.",
    "recommendation": "Ask the buyer to confirm a 300,000-carton reduction before the supplier releases the order.",
    "evidence": [
      "requirement EU-REQ-106: 300,000 cartons at $1.00 each.",
      "artwork and condition checks match the receiving production plan.",
      "Estimated change and handling cost: $9,000, conditional on buyer confirmation."
    ],
    "blockers": [
      "Buyer must confirm that the supplier can reduce the open order before release."
    ],
    "protectedQuantity": 160000,
    "formatCompatibility": "24-pack carton; current receiving artwork approved"
  },
  {
    "id": "gold-crown",
    "code": "EU-PK-3103",
    "name": "Gold crown, 26 mm",
    "category": "packaging",
    "plant": "Cedar Plant",
    "sourcePlant": "Harbor Plant",
    "action": "move",
    "stage": "Request made",
    "unit": "crown",
    "stockQuantity": 2800000,
    "requiredQuantity": 2000000,
    "proposedQuantity": 2000000,
    "unitPriceCents": 20,
    "costsCents": 1800000,
    "bookValueCents": 56000000,
    "ageDays": 240,
    "coverDays": 220,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "The planned crown purchase duplicates compatible unallocated stock at Harbor.",
    "recommendation": "Review moving 2,000,000 crowns and reducing the corresponding external purchase.",
    "evidence": [
      "requirement EU-REQ-107: 2,000,000 crowns at $0.20 each.",
      "technical check: liner, diameter and artwork match the required specification.",
      "source allocation preserves 800,000 crowns for local demand.",
      "Estimated freight and handling cost: $18,000. Human approval remains pending."
    ],
    "blockers": [],
    "protectedQuantity": 800000,
    "formatCompatibility": "26 mm crown; matching liner and closure specification"
  },
  {
    "id": "lager-cases",
    "code": "EU-FG-5101",
    "name": "Amber lager, 24-pack",
    "category": "finished",
    "plant": "Linden Plant",
    "sourcePlant": "Harbor Plant",
    "action": "move",
    "stage": "In stock",
    "unit": "case",
    "stockQuantity": 18000,
    "requiredQuantity": 8000,
    "proposedQuantity": 8000,
    "unitPriceCents": 2500,
    "costsCents": 1400000,
    "bookValueCents": 45000000,
    "ageDays": 70,
    "coverDays": 45,
    "readiness": "blocked",
    "avoidsPurchase": false,
    "issue": "The apparent surplus is already reserved for confirmed customer dispatches.",
    "recommendation": "Keep the protected stock in place. Reassess only if the stock owner releases an allocation.",
    "evidence": [
      "source stock: 18,000 cases; all 18,000 are protected for dispatch.",
      "The requested 8,000 cases have a $200,000 stock valuation, not a purchase-avoidance benefit.",
      "No linked external purchase exists. An internal move would not reduce total network stock."
    ],
    "blockers": [
      "All source stock is protected. There is no eligible quantity to move."
    ],
    "protectedQuantity": 18000,
    "remainingLifeDays": 180
  },
  {
    "id": "recovery-lot",
    "code": "EU-FG-5102",
    "name": "Returned end-of-line finished-goods cases",
    "category": "finished",
    "plant": "Cedar Plant",
    "sourcePlant": null,
    "action": "recover",
    "stage": "Delivered",
    "unit": "case",
    "stockQuantity": 12000,
    "requiredQuantity": 0,
    "proposedQuantity": 12000,
    "unitPriceCents": 350,
    "costsCents": 600000,
    "bookValueCents": 18000000,
    "ageDays": 390,
    "coverDays": null,
    "readiness": "review",
    "avoidsPurchase": false,
    "issue": "Customer returns have been received back at Cedar after delivery; no receiving use is established.",
    "recommendation": "Review recovery of the returned stock and confirm the quote before disposition.",
    "evidence": [
      "All 12,000 cases were received back into plant stock after customer delivery; Delivered describes the original customer fulfilment stage.",
      "Indicative recovery quote: 12,000 cases at $3.50 per case; this is a recovery price, not a purchase price.",
      "Gross recovery estimate: $42,000; collection and handling cost: $6,000.",
      "The $180,000 book value remains separate from recovery proceeds."
    ],
    "blockers": [
      "Recovery quote and the disposition owner’s decision remain pending."
    ],
    "protectedQuantity": 0,
    "remainingLifeDays": 35
  },
  {
    "id": "seal-kit",
    "code": "EU-SP-4103",
    "name": "Sanitary seal kit",
    "category": "spares",
    "plant": "Linden Plant",
    "sourcePlant": "Cedar Plant",
    "action": "move",
    "stage": "Stock received",
    "unit": "kit",
    "stockQuantity": 100,
    "requiredQuantity": 30,
    "proposedQuantity": 30,
    "unitPriceCents": 45000,
    "costsCents": 140000,
    "bookValueCents": 4500000,
    "ageDays": 180,
    "coverDays": 240,
    "issue": "Recently received seal kits can support the next maintenance window at Linden.",
    "recommendation": "Move 30 compatible kits to the receiving maintenance team.",
    "readiness": "ready",
    "evidence": [
      "Thirty kits are available after source maintenance requirements.",
      "Seal dimensions and material compatibility match.",
      "Transport and handling quote: $1,400."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 70
  },
  {
    "id": "obsolete-labels",
    "code": "EU-PK-3104",
    "name": "Superseded paper labels",
    "category": "packaging",
    "plant": "Cedar Plant",
    "sourcePlant": null,
    "action": "recover",
    "stage": "Invoice received",
    "unit": "label",
    "stockQuantity": 90000,
    "requiredQuantity": 0,
    "proposedQuantity": 90000,
    "unitPriceCents": 8,
    "costsCents": 25000,
    "bookValueCents": 1800000,
    "ageDays": 680,
    "coverDays": null,
    "issue": "Artwork has changed and no receiving line needs the previous label format.",
    "recommendation": "Review paper recovery for the superseded label stock.",
    "readiness": "ready",
    "evidence": [
      "Artwork revision and available stock checked.",
      "Recovery quote: $0.08 per label; collection cost: $250.",
      "Stock book value is separate from recovery proceeds."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 0,
    "formatCompatibility": "Superseded artwork; no compatible current production format"
  },
  {
    "id": "pallet-return",
    "code": "EU-PK-3105",
    "name": "Reusable shipping pallets",
    "category": "packaging",
    "plant": "Linden Plant",
    "sourcePlant": null,
    "action": "recover",
    "stage": "Paid",
    "unit": "pallet",
    "stockQuantity": 6000,
    "requiredQuantity": 0,
    "proposedQuantity": 4000,
    "unitPriceCents": 500,
    "costsCents": 160000,
    "bookValueCents": 4800000,
    "ageDays": 365,
    "coverDays": null,
    "issue": "Reusable pallets exceed the shipping buffer after seasonal demand ended.",
    "recommendation": "Return 4,000 pallets through the available recovery arrangement.",
    "readiness": "ready",
    "evidence": [
      "Two thousand pallets remain for planned dispatches.",
      "Recovery quote: $5 per pallet; collection and sorting: $1,600."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 2000,
    "formatCompatibility": "Standard reusable shipping pallet; compatible handling footprint"
  },
  {
    "id": "repairable-pumps",
    "code": "EU-SP-4104",
    "name": "Repairable process pump cores",
    "category": "spares",
    "plant": "Harbor Plant",
    "sourcePlant": null,
    "action": "recover",
    "stage": "Stock already here",
    "unit": "pump",
    "stockQuantity": 8,
    "requiredQuantity": 0,
    "proposedQuantity": 5,
    "unitPriceCents": 90000,
    "costsCents": null,
    "bookValueCents": 2400000,
    "ageDays": 1900,
    "coverDays": null,
    "issue": "Five retired pump cores have a recovery offer; collection costs remain open.",
    "recommendation": "Obtain a collection quote before confirming recovery.",
    "readiness": "review",
    "evidence": [
      "Five cores are available and excluded from protected maintenance stock.",
      "Indicative recovery price: $900 per core.",
      "Collection quote missing; net value cannot be evaluated."
    ],
    "blockers": [
      "Collection quote missing; net value cannot be evaluated."
    ],
    "avoidsPurchase": false,
    "protectedQuantity": 3
  },
  {
    "id": "seasonal-cases",
    "code": "EU-FG-5103",
    "name": "Seasonal lager, 24-pack",
    "category": "finished",
    "plant": "Linden Plant",
    "sourcePlant": "Cedar Plant",
    "action": "move",
    "stage": "Made",
    "unit": "case",
    "stockQuantity": 12000,
    "requiredQuantity": 8000,
    "proposedQuantity": 8000,
    "unitPriceCents": 2400,
    "costsCents": 950000,
    "bookValueCents": 28800000,
    "ageDays": 24,
    "coverDays": 68,
    "issue": "Freshly made stock is above Cedar’s sales requirement while Linden has demand.",
    "recommendation": "Reallocate 8,000 cases to Linden’s upcoming dispatch plan.",
    "readiness": "ready",
    "evidence": [
      "Receiving demand: 8,000 cases in the next dispatch window.",
      "Batch condition and delivery compatibility checked.",
      "Freight and handling quote: $9,500."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 4000,
    "remainingLifeDays": 240
  },
  {
    "id": "export-lager",
    "code": "EU-FG-5104",
    "name": "Export lager, 12-pack",
    "category": "finished",
    "plant": "Harbor Plant",
    "sourcePlant": "Linden Plant",
    "action": "move",
    "stage": "Sent",
    "unit": "case",
    "stockQuantity": 6000,
    "requiredQuantity": 2000,
    "proposedQuantity": 2000,
    "unitPriceCents": 3000,
    "costsCents": 210000,
    "bookValueCents": 18000000,
    "ageDays": 35,
    "coverDays": 50,
    "issue": "A source-owned in-transit shipment includes 2,000 unallocated cases that fit Harbor demand.",
    "recommendation": "Review routing the remaining 2,000 cases to Harbor before delivery.",
    "readiness": "ready",
    "evidence": [
      "The 6,000 cases are source-owned in-transit inventory, not stock physically available in the source warehouse.",
      "Four thousand cases retain their original destination; 2,000 can be reassigned before delivery.",
      "Receiving order, route and temperature requirements match.",
      "Rerouting and handling quote: $2,100."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 4000,
    "remainingLifeDays": 190
  }
];

export const plants: readonly string[] = ['Cedar Plant', 'Harbor Plant', 'Linden Plant'];
const saCategories: readonly Category[] = [
  {
    "key": "raw",
    "name": "Raw materials",
    "stockCents": 468000000,
    "normalReceiptsCents": 78000000,
    "riskReceiptsCents": 156000000,
    "consumptionCents": 78000000
  },
  {
    "key": "packaging",
    "name": "Packaging",
    "stockCents": 364000000,
    "normalReceiptsCents": 91000000,
    "riskReceiptsCents": 182000000,
    "consumptionCents": 91000000
  },
  {
    "key": "spares",
    "name": "Spare parts",
    "stockCents": 546000000,
    "normalReceiptsCents": 65000000,
    "riskReceiptsCents": 130000000,
    "consumptionCents": 65000000
  },
  {
    "key": "finished",
    "name": "Finished goods",
    "stockCents": 234000000,
    "normalReceiptsCents": 39000000,
    "riskReceiptsCents": 78000000,
    "consumptionCents": 39000000
  }
];
const saMaterials: readonly Material[] = [
  {
    "id": "sa-motor-15kw",
    "code": "SA-SP-4101",
    "name": "Drive motor, 15 kW",
    "category": "spares",
    "plant": "Fynbos Plant",
    "sourcePlant": "Kestrel Plant",
    "action": "move",
    "stage": "Request approved",
    "unit": "motor",
    "stockQuantity": 25,
    "requiredQuantity": 16,
    "proposedQuantity": 16,
    "unitPriceCents": 480000,
    "costsCents": 455000,
    "bookValueCents": 12288000,
    "ageDays": 568,
    "coverDays": 432,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "Available matching stock can cover part of the upcoming purchase.",
    "recommendation": "Review moving 16 motor and reducing the linked external purchase.",
    "evidence": [
      "16 motor at $4,800.00 per motor.",
      "Stock and specification checks cover the proposed 16 motor.",
      "Incremental handling and movement costs: $4,550.00."
    ],
    "blockers": [],
    "protectedQuantity": 9
  },
  {
    "id": "sa-bearing-set",
    "code": "SA-SP-4102",
    "name": "Sealed bearing set",
    "category": "spares",
    "plant": "Kestrel Plant",
    "sourcePlant": null,
    "action": "buy-less",
    "stage": "Request made",
    "unit": "set",
    "stockQuantity": 96,
    "requiredQuantity": 32,
    "proposedQuantity": 32,
    "unitPriceCents": 160000,
    "costsCents": 140000,
    "bookValueCents": 15360000,
    "ageDays": 768,
    "coverDays": 648,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "Available matching stock can cover part of the upcoming purchase.",
    "recommendation": "Review using 32 set and reducing the linked external purchase.",
    "evidence": [
      "32 set at $1,600.00 per set.",
      "Stock and specification checks cover the proposed 32 set.",
      "Incremental handling and movement costs: $1,400.00."
    ],
    "blockers": [],
    "protectedQuantity": 64
  },
  {
    "id": "sa-pilsner-malt",
    "code": "SA-RM-2101",
    "name": "Pilsner malt",
    "category": "raw",
    "plant": "Fynbos Plant",
    "sourcePlant": "Kestrel Plant",
    "action": "move",
    "stage": "Order placed",
    "unit": "kg",
    "stockQuantity": 288000,
    "requiredQuantity": 240000,
    "proposedQuantity": 240000,
    "unitPriceCents": 160,
    "costsCents": 1680000,
    "bookValueCents": 46080000,
    "ageDays": 133,
    "coverDays": 83,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "Available matching stock can cover part of the upcoming purchase.",
    "recommendation": "Review moving 240,000 kg and reducing the linked external purchase.",
    "evidence": [
      "240,000 kg at $1.60 per kg.",
      "Stock and specification checks cover the proposed 240,000 kg.",
      "Incremental handling and movement costs: $16,800.00."
    ],
    "blockers": [],
    "protectedQuantity": 48000,
    "procurementException": "Order quantity exceeds the requirement after available stock is considered."
  },
  {
    "id": "sa-maize-grits",
    "code": "SA-RM-2102",
    "name": "Brewing maize grits",
    "category": "raw",
    "plant": "Kestrel Plant",
    "sourcePlant": "Karoo Plant",
    "action": "move",
    "stage": "Request approved",
    "unit": "kg",
    "stockQuantity": 176000,
    "requiredQuantity": 120000,
    "proposedQuantity": 120000,
    "unitPriceCents": 160,
    "costsCents": 840000,
    "bookValueCents": 28160000,
    "ageDays": 158,
    "coverDays": 99,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "Available matching stock can cover part of the upcoming purchase.",
    "recommendation": "Review moving 120,000 kg and reducing the linked external purchase.",
    "evidence": [
      "120,000 kg at $1.60 per kg.",
      "Stock and specification checks cover the proposed 120,000 kg.",
      "Incremental handling and movement costs: $8,400.00."
    ],
    "blockers": [],
    "protectedQuantity": 56000,
    "procurementException": "An earlier consumption spike carried into the next purchase schedule."
  },
  {
    "id": "sa-amber-bottle",
    "code": "SA-PK-3101",
    "name": "Amber glass bottle, 330 ml",
    "category": "packaging",
    "plant": "Fynbos Plant",
    "sourcePlant": "Kestrel Plant",
    "action": "move",
    "stage": "Request approved",
    "unit": "bottle",
    "stockQuantity": 1200000,
    "requiredQuantity": 960000,
    "proposedQuantity": 960000,
    "unitPriceCents": 40,
    "costsCents": 2170000,
    "bookValueCents": 48000000,
    "ageDays": 238,
    "coverDays": 153,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "Available matching stock can cover part of the upcoming purchase.",
    "recommendation": "Review moving 960,000 bottle and reducing the linked external purchase.",
    "evidence": [
      "960,000 bottle at $0.40 per bottle.",
      "Stock and specification checks cover the proposed 960,000 bottle.",
      "Incremental handling and movement costs: $21,700.00."
    ],
    "blockers": [],
    "protectedQuantity": 240000,
    "formatCompatibility": "330 ml amber glass; compatible neck finish and filling line"
  },
  {
    "id": "sa-printed-carton",
    "code": "SA-PK-3102",
    "name": "Printed carton, 24-pack",
    "category": "packaging",
    "plant": "Karoo Plant",
    "sourcePlant": null,
    "action": "buy-less",
    "stage": "Order placed",
    "unit": "carton",
    "stockQuantity": 368000,
    "requiredQuantity": 240000,
    "proposedQuantity": 240000,
    "unitPriceCents": 80,
    "costsCents": 630000,
    "bookValueCents": 29440000,
    "ageDays": 428,
    "coverDays": 288,
    "readiness": "review",
    "avoidsPurchase": true,
    "issue": "Available matching stock can cover part of the upcoming purchase.",
    "recommendation": "Review using 240,000 carton and reducing the linked external purchase.",
    "evidence": [
      "240,000 carton at $0.80 per carton.",
      "Stock and specification checks cover the proposed 240,000 carton.",
      "Incremental handling and movement costs: $6,300.00."
    ],
    "blockers": [
      "Buyer must confirm that the supplier can reduce the open order before release."
    ],
    "protectedQuantity": 128000,
    "formatCompatibility": "24-pack carton; current receiving artwork approved"
  },
  {
    "id": "sa-gold-crown",
    "code": "SA-PK-3103",
    "name": "Gold crown, 26 mm",
    "category": "packaging",
    "plant": "Kestrel Plant",
    "sourcePlant": "Fynbos Plant",
    "action": "move",
    "stage": "Request made",
    "unit": "crown",
    "stockQuantity": 2240000,
    "requiredQuantity": 1600000,
    "proposedQuantity": 1600000,
    "unitPriceCents": 16,
    "costsCents": 1260000,
    "bookValueCents": 35840000,
    "ageDays": 268,
    "coverDays": 198,
    "readiness": "ready",
    "avoidsPurchase": true,
    "issue": "Available matching stock can cover part of the upcoming purchase.",
    "recommendation": "Review moving 1,600,000 crown and reducing the linked external purchase.",
    "evidence": [
      "1,600,000 crown at $0.16 per crown.",
      "Stock and specification checks cover the proposed 1,600,000 crown.",
      "Incremental handling and movement costs: $12,600.00."
    ],
    "blockers": [],
    "protectedQuantity": 640000,
    "formatCompatibility": "26 mm crown; matching liner and closure specification"
  },
  {
    "id": "sa-lager-cases",
    "code": "SA-FG-5101",
    "name": "Amber lager, 24-pack",
    "category": "finished",
    "plant": "Karoo Plant",
    "sourcePlant": "Fynbos Plant",
    "action": "move",
    "stage": "In stock",
    "unit": "case",
    "stockQuantity": 14400,
    "requiredQuantity": 6400,
    "proposedQuantity": 6400,
    "unitPriceCents": 2000,
    "costsCents": 980000,
    "bookValueCents": 28800000,
    "ageDays": 98,
    "coverDays": 41,
    "readiness": "blocked",
    "avoidsPurchase": false,
    "issue": "The source stock is reserved for confirmed dispatches.",
    "recommendation": "Keep protected stock in place until the owner releases an allocation.",
    "evidence": [
      "6,400 case at $20.00 per case.",
      "All 14,400 case are protected for dispatch.",
      "Incremental handling and movement costs: $9,800.00."
    ],
    "blockers": [
      "All source stock is protected. There is no eligible quantity to move."
    ],
    "protectedQuantity": 14400,
    "remainingLifeDays": 166
  },
  {
    "id": "sa-recovery-lot",
    "code": "SA-FG-5102",
    "name": "Returned end-of-line finished-goods cases",
    "category": "finished",
    "plant": "Kestrel Plant",
    "sourcePlant": null,
    "action": "recover",
    "stage": "Delivered",
    "unit": "case",
    "stockQuantity": 9600,
    "requiredQuantity": 0,
    "proposedQuantity": 9600,
    "unitPriceCents": 280,
    "costsCents": 420000,
    "bookValueCents": 11520000,
    "ageDays": 418,
    "coverDays": null,
    "readiness": "review",
    "avoidsPurchase": false,
    "issue": "Customer returns have been received back at Kestrel after delivery; a recovery route needs review.",
    "recommendation": "Review recovery of the 9,600 returned cases after the owner confirms the route.",
    "evidence": [
      "All 9,600 cases were received back into plant stock after customer delivery; Delivered describes the original customer fulfilment stage.",
      "Indicative recovery quote: $2.80 per case; this is a recovery price, not a purchase price.",
      "Collection and handling costs: $4,200.00."
    ],
    "blockers": [
      "Recovery quote and the disposition owner’s decision remain pending."
    ],
    "protectedQuantity": 0,
    "remainingLifeDays": 21
  },
  {
    "id": "sa-seal-kit",
    "code": "SA-SP-4103",
    "name": "Sanitary seal kit",
    "category": "spares",
    "plant": "Karoo Plant",
    "sourcePlant": "Kestrel Plant",
    "action": "move",
    "stage": "Stock received",
    "unit": "kit",
    "stockQuantity": 80,
    "requiredQuantity": 24,
    "proposedQuantity": 24,
    "unitPriceCents": 36000,
    "costsCents": 98000,
    "bookValueCents": 2880000,
    "ageDays": 208,
    "coverDays": 216,
    "issue": "Available stock can support demand at another location.",
    "recommendation": "Review moving 24 kit.",
    "readiness": "ready",
    "evidence": [
      "24 kit at $360.00 per kit.",
      "Stock and specification checks cover the proposed 24 kit.",
      "Incremental handling and movement costs: $980.00."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 56
  },
  {
    "id": "sa-obsolete-labels",
    "code": "SA-PK-3104",
    "name": "Superseded paper labels",
    "category": "packaging",
    "plant": "Kestrel Plant",
    "sourcePlant": null,
    "action": "recover",
    "stage": "Invoice received",
    "unit": "label",
    "stockQuantity": 72000,
    "requiredQuantity": 0,
    "proposedQuantity": 72000,
    "unitPriceCents": 6,
    "costsCents": 17500,
    "bookValueCents": 1152000,
    "ageDays": 708,
    "coverDays": null,
    "issue": "Stock has no current receiving use and a recovery route is available.",
    "recommendation": "Review recovery of 72,000 label.",
    "readiness": "ready",
    "evidence": [
      "Indicative recovery quote: $0.06 per label; this is a recovery price, not a purchase price.",
      "Stock and specification checks cover the proposed 72,000 label.",
      "Incremental handling and movement costs: $175.00."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 0,
    "formatCompatibility": "Superseded artwork; no compatible current production format"
  },
  {
    "id": "sa-pallet-return",
    "code": "SA-PK-3105",
    "name": "Reusable shipping pallets",
    "category": "packaging",
    "plant": "Karoo Plant",
    "sourcePlant": null,
    "action": "recover",
    "stage": "Paid",
    "unit": "pallet",
    "stockQuantity": 4800,
    "requiredQuantity": 0,
    "proposedQuantity": 3200,
    "unitPriceCents": 400,
    "costsCents": 112000,
    "bookValueCents": 3072000,
    "ageDays": 393,
    "coverDays": null,
    "issue": "Stock has no current receiving use and a recovery route is available.",
    "recommendation": "Review recovery of 3,200 pallet.",
    "readiness": "ready",
    "evidence": [
      "Indicative recovery quote: $4.00 per pallet; this is a recovery price, not a purchase price.",
      "Of 4,800 pallets, 1,600 are protected for planned dispatches and 3,200 are available for return.",
      "Collection and sorting costs: $1,120.00."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 1600,
    "formatCompatibility": "Standard reusable shipping pallet; compatible handling footprint"
  },
  {
    "id": "sa-repairable-pumps",
    "code": "SA-SP-4104",
    "name": "Repairable process pump cores",
    "category": "spares",
    "plant": "Fynbos Plant",
    "sourcePlant": null,
    "action": "recover",
    "stage": "Stock already here",
    "unit": "pump",
    "stockQuantity": 6,
    "requiredQuantity": 0,
    "proposedQuantity": 4,
    "unitPriceCents": 72000,
    "costsCents": null,
    "bookValueCents": 1536000,
    "ageDays": 1928,
    "coverDays": null,
    "issue": "Stock has no current receiving use and a recovery route is available.",
    "recommendation": "Review recovery of 4 pump.",
    "readiness": "review",
    "evidence": [
      "Indicative recovery quote: $720.00 per pump; this is a recovery price, not a purchase price.",
      "Two of six pump cores are protected for maintenance; four are available for recovery.",
      "Collection quote missing; net value cannot be evaluated."
    ],
    "blockers": [
      "Collection quote missing; net value cannot be evaluated."
    ],
    "avoidsPurchase": false,
    "protectedQuantity": 2
  },
  {
    "id": "sa-seasonal-cases",
    "code": "SA-FG-5103",
    "name": "Seasonal lager, 24-pack",
    "category": "finished",
    "plant": "Karoo Plant",
    "sourcePlant": "Kestrel Plant",
    "action": "move",
    "stage": "Made",
    "unit": "case",
    "stockQuantity": 9600,
    "requiredQuantity": 6400,
    "proposedQuantity": 6400,
    "unitPriceCents": 1920,
    "costsCents": 665000,
    "bookValueCents": 18432000,
    "ageDays": 52,
    "coverDays": 61,
    "issue": "Available stock can support demand at another location.",
    "recommendation": "Review moving 6,400 case.",
    "readiness": "ready",
    "evidence": [
      "6,400 case at $19.20 per case.",
      "Stock and specification checks cover the proposed 6,400 case.",
      "Incremental handling and movement costs: $6,650.00."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 3200,
    "remainingLifeDays": 226
  },
  {
    "id": "sa-export-lager",
    "code": "SA-FG-5104",
    "name": "Export lager, 12-pack",
    "category": "finished",
    "plant": "Fynbos Plant",
    "sourcePlant": "Karoo Plant",
    "action": "move",
    "stage": "Sent",
    "unit": "case",
    "stockQuantity": 4800,
    "requiredQuantity": 1600,
    "proposedQuantity": 1600,
    "unitPriceCents": 2400,
    "costsCents": 147000,
    "bookValueCents": 11520000,
    "ageDays": 63,
    "coverDays": 45,
    "issue": "A source-owned in-transit shipment includes 1,600 unallocated cases that fit Fynbos demand.",
    "recommendation": "Review rerouting 1,600 cases to Fynbos before the shipment is delivered.",
    "readiness": "ready",
    "evidence": [
      "The 4,800 cases are source-owned in-transit inventory, not source warehouse stock.",
      "Three thousand two hundred cases retain their destination; 1,600 can be reassigned before delivery.",
      "Rerouting and handling costs: $1,470.00."
    ],
    "blockers": [],
    "avoidsPurchase": false,
    "protectedQuantity": 3200,
    "remainingLifeDays": 176
  }
];
const saPlants: readonly string[] = ['Fynbos Plant', 'Karoo Plant', 'Kestrel Plant'];

export function getCategories(zone: Zone = 'EU'): readonly Category[] { return zone === 'SA' ? saCategories : categories; }
export function getMaterials(zone: Zone = 'EU'): readonly Material[] { return zone === 'SA' ? saMaterials : materials; }
export function getPlants(zone: Zone = 'EU'): readonly string[] { return zone === 'SA' ? saPlants : plants; }

// A case identifies one purchase event; a movement is not a second benefit.
const purchaseEventByMaterial: Readonly<Record<string, string>> = {
  'motor-15kw': 'SYN-PR-101',
  'bearing-set': 'SYN-PR-102',
  'pilsner-malt': 'SYN-PR-103',
  'maize-grits': 'SYN-PR-104',
  'amber-bottle': 'SYN-PR-105',
  'printed-carton': 'SYN-PR-106',
  'gold-crown': 'SYN-PR-107',
};

// Independent fictional current-stock cohorts, not inferred from the 90-day line.
// The last bucket deliberately preserves unknown age.
const ageLabels = ['0–90 days', '91–180 days', '181–365 days', '366–1,095 days', '1,096–1,825 days', 'Over 1,825 days', 'Age unknown'] as const;
const ageCohorts: Readonly<Record<CategoryKey, readonly number[]>> = {
  raw: [380_000_000, 190_000_000, 80_000_000, 40_000_000, 10_000_000, 5_000_000, 15_000_000],
  packaging: [190_000_000, 120_000_000, 130_000_000, 70_000_000, 25_000_000, 10_000_000, 15_000_000],
  spares: [110_000_000, 90_000_000, 170_000_000, 230_000_000, 140_000_000, 70_000_000, 30_000_000],
  finished: [180_000_000, 110_000_000, 40_000_000, 20_000_000, 0, 0, 10_000_000],
};

function nonnegativeInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a nonnegative safe integer.`);
  }
  return value;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => nonnegativeInteger(total + value, 'Money total'), 0);
}

export function getMaterial(id: string, zone: Zone = 'EU'): Material | undefined {
  return getMaterials(zone).find((material) => material.id === id);
}

export function filterMaterials(filter: MaterialFilter & { zone?: Zone; stage?: string }): readonly Material[] {
  const query = filter.query?.trim().toLocaleLowerCase('en-US') ?? '';
  return getMaterials(filter.zone).filter((material) => {
    if (filter.category !== 'all' && material.category !== filter.category) return false;
    if (filter.action && filter.action !== 'all' && material.action !== filter.action) return false;
    if (filter.stage && filter.stage !== 'all' && material.stage !== filter.stage) return false;
    // Plant means the receiving/owning plant. Source plants remain searchable.
    if (filter.plant && filter.plant !== 'all' && material.plant !== filter.plant) return false;
    return !query || [material.name, material.code, material.id, material.plant, material.sourcePlant ?? '']
      .join(' ').toLocaleLowerCase('en-US').includes(query);
  });
}

export function getBenefit(material: Material): Benefit {
  const quantity = nonnegativeInteger(material.proposedQuantity, 'Proposed quantity');
  const unitPrice = nonnegativeInteger(material.unitPriceCents, 'Unit price');
  const grossCents = nonnegativeInteger(quantity * unitPrice, 'Gross amount');
  const costsCents = material.costsCents === null ? null : nonnegativeInteger(material.costsCents, 'Incremental costs');
  return {
    grossCents,
    costsCents,
    // Stock valuation less freight is not a financial benefit measure.
    netCents: costsCents === null || (!material.avoidsPurchase && material.action !== 'recover') ? null : grossCents - costsCents,
    measure: material.action === 'recover' ? 'Recovery estimate' : material.avoidsPurchase ? 'Purchase avoidance' : 'Stock to redeploy',
  };
}

// Exact integer allocation. The final tranche receives any fractional-cent
// remainder, so no rounding changes the horizon total.
function cumulativeShare(totalCents: number, parts: number, denominator: number): number {
  return Math.floor(totalCents / denominator) * parts + Math.floor((totalCents % denominator) * parts / denominator);
}

function receiptCount(day: number): number {
  return Number(day >= 10) + Number(day >= 40) + Number(day >= 70);
}

function projectedBalance(openingCents: number, receiptsCents: number, consumptionCents: number, day: number): number {
  return openingCents + cumulativeShare(receiptsCents, receiptCount(day), 3) - cumulativeShare(consumptionCents, day, 90);
}

function inputQuantity(material: Material, inputs: Readonly<Record<string, MaterialInputs>>): number {
  const input = inputs[material.id];
  if (!input) return material.proposedQuantity;
  if (!Number.isFinite(input.quantity)) return 0;
  return Math.max(0, Math.min(material.proposedQuantity, Math.floor(input.quantity)));
}

function selectedPurchaseCases(scope: CategoryScope, appliedIds: readonly string[] | null, zone: Zone): readonly Material[] {
  const selected = appliedIds === null ? null : new Set(appliedIds);
  const seenEvents = new Set<string>();
  const result: Material[] = [];
  for (const material of getMaterials(zone)) {
    if (scope !== 'all' && material.category !== scope) continue;
    if (selected !== null && !selected.has(material.id)) continue;
    if (!material.avoidsPurchase || material.category === 'finished' || material.readiness === 'blocked') continue;
    const event = purchaseEventByMaterial[material.id.replace(/^sa-/, '')];
    if (!event || seenEvents.has(event)) continue;
    seenEvents.add(event);
    result.push(material);
  }
  return result;
}

function avoidedPurchases(scope: CategoryScope, appliedIds: readonly string[] | null, zone: Zone, inputs: Readonly<Record<string, MaterialInputs>>): number {
  return sum(selectedPurchaseCases(scope, appliedIds, zone).map((material) =>
    nonnegativeInteger(inputQuantity(material, inputs) * material.unitPriceCents, 'Avoided receipt')));
}

export function getScenario(category: CategoryScope, scenario: Scenario, appliedIds: readonly string[] | null = null, zone: Zone = 'EU', inputs: Readonly<Record<string, MaterialInputs>> = {}): ScenarioSnapshot {
  const scopedCategories = getCategories(zone).filter((item) => category === 'all' || item.key === category);
  const modeled = scopedCategories.map((item) => ({
    category: item,
    receiptsCents: scenario === 'normal' ? item.normalReceiptsCents : item.riskReceiptsCents,
    avoidedCents: scenario === 'action' ? avoidedPurchases(item.key, appliedIds, zone, inputs) : 0,
  }));
  const openingCents = sum(scopedCategories.map((item) => item.stockCents));
  const receiptsCents = sum(modeled.map((item) => item.receiptsCents));
  const consumptionCents = sum(scopedCategories.map((item) => item.consumptionCents));
  const avoidedReceiptsCents = sum(modeled.map((item) => item.avoidedCents));
  const closingCents = openingCents + receiptsCents - consumptionCents - avoidedReceiptsCents;

  // Historical receipts occur at -80, -50 and -20. Future receipts occur at
  // +10, +40 and +70. Adjacent pre/post points expose the replenishment pattern.
  const historicalDays = [-90, -81, -80, -61, -51, -50, -31, -21, -20, -1, 0];
  const futureDays = [9, 10, 29, 30, 39, 40, 59, 60, 69, 70, 89, 90];
  const series: TrendPoint[] = historicalDays.map((day) => ({
    day,
    historicalCents: sum(scopedCategories.map((item) => projectedBalance(item.stockCents, item.normalReceiptsCents, item.consumptionCents, day + 90))),
    baselineCents: day === 0 ? openingCents : null,
    proposedCents: day === 0 ? openingCents : null,
  }));
  for (const day of futureDays) {
    const balances = modeled.map((item) => ({
      baselineCents: projectedBalance(item.category.stockCents, item.receiptsCents, item.category.consumptionCents, day),
      avoidedCents: cumulativeShare(item.avoidedCents, receiptCount(day), 3),
    }));
    series.push({
      day,
      historicalCents: null,
      baselineCents: sum(balances.map((item) => item.baselineCents)),
      proposedCents: sum(balances.map((item) => item.baselineCents - item.avoidedCents)),
    });
  }
  const ageBuckets: AgeBucket[] = ageLabels.map((label, index) => ({
    label,
    valueCents: sum(scopedCategories.map((item) => (ageCohorts[item.key][index] ?? 0) * (zone === 'SA' ? 13 / 20 : 1))),
    // A review cue only; this is not a policy-based obsolescence determination.
    review: index >= 3,
  }));
  return { openingCents, receiptsCents, consumptionCents, closingCents, avoidedReceiptsCents, series, ageBuckets };
}

export function categoryName(key: CategoryScope): string {
  return key === 'all' ? 'All categories' : categories.find((category) => category.key === key)?.name ?? 'Unknown category';
}

// Values are per reporting period, not cumulative balances. Actuals stop at day
// zero. Future spend includes modeled external purchases and incremental costs
// of selected linked purchase actions; recoveries and stock values stay separate.
export function getSpendSeries(category: CategoryScope, scenario: Scenario, zone: Zone = 'EU', appliedIds: readonly string[] | null = null, inputs: Readonly<Record<string, MaterialInputs>> = {}): readonly SpendPoint[] {
  const scoped = getCategories(zone).filter((item) => category === 'all' || item.key === category);
  const days = [-90, -61, -31, 0, 30, 60, 90];
  const periods = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const historicalPercent = zone === 'SA' ? [98, 106, 111, 118] : [94, 101, 108, 116];
  const costsByCategory = new Map<CategoryKey, number | null>();
  for (const item of scoped) {
    let costs: number | null = 0;
    if (scenario === 'action') for (const material of selectedPurchaseCases(item.key, appliedIds, zone)) {
      if (inputQuantity(material, inputs) === 0) continue;
      const amount = inputs[material.id] ? inputs[material.id]!.costsCents : material.costsCents;
      if (amount === null) { costs = null; break; }
      costs = nonnegativeInteger(costs + nonnegativeInteger(amount, 'Incremental costs'), 'Incremental cost total');
    }
    costsByCategory.set(item.key, costs);
  }
  return days.map((day, index) => {
    const tranche = day > 0 ? index - 3 : 1;
    const budgetCents = sum(scoped.map((item) => cumulativeShare(item.normalReceiptsCents, tranche, 3) - cumulativeShare(item.normalReceiptsCents, tranche - 1, 3)));
    const actualCents = day <= 0 ? sum(scoped.map((item) => {
      const budget = cumulativeShare(item.normalReceiptsCents, 1, 3);
      return Math.floor(budget * (historicalPercent[index] ?? 100) / 100);
    })) : null;
    let projectedCents: number | null = null;
    if (day > 0 && [...costsByCategory.values()].every((value) => value !== null)) {
      projectedCents = sum(scoped.map((item) => {
        const receipts = scenario === 'normal' ? item.normalReceiptsCents : item.riskReceiptsCents;
        const avoided = scenario === 'action' ? avoidedPurchases(item.key, appliedIds, zone, inputs) : 0;
        const spend = receipts - avoided + (costsByCategory.get(item.key) ?? 0);
        return cumulativeShare(spend, tranche, 3) - cumulativeShare(spend, tranche - 1, 3);
      }));
    }
    return { day, period: periods[index] ?? '', actualCents, budgetCents, projectedCents };
  });
}

export function getCategorySignals(category: CategoryScope, zone: Zone = 'EU'): CategorySignals {
  if (category === 'spares') {
    const buckets = getScenario('spares', 'normal', null, zone).ageBuckets;
    return { title: 'Where spare parts are ageing', subtitle: 'Current stock value by age; no age forecast applied', unit: 'USD m', points: buckets.map(bucket => ({ label: bucket.label, actual: bucket.valueCents / 100_000_000, forecast: bucket.valueCents / 100_000_000 })), keyMessage: 'Start with older unallocated parts. Protected maintenance stock stays in place.' };
  }
  if (category === 'raw') {
    const sample = getMaterials(zone).filter(item => item.category === 'raw' && item.unit === 'kg');
    const unitBookCents = sum(sample.map(item => item.bookValueCents)) / sum(sample.map(item => item.stockQuantity));
    const categoryUseCents = getCategories(zone).find(item => item.key === 'raw')!.consumptionCents;
    const quarterTonnes = categoryUseCents / unitBookCents / 1000;
    // Authored monthly shape, scaled to the category's quarterly book-value use.
    const actual = [170, 180, 175, 260, 180, 185], forecast = [175, 180, 185, 185, 190, 195], future = [195, 200, 205];
    const tonnes = (value: number) => Math.round(value / 600 * quarterTonnes * 100) / 100;
    return { title: 'Consumption and the next 90 days', subtitle: 'Apr–Sep consumption and historical plan; Oct–Dec forecast at the representative raw-material book cost', unit: 'tonnes', points: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'].map((label, index) => ({ label, actual: tonnes(actual[index] ?? 0), forecast: tonnes(forecast[index] ?? 0) })), outlook: ['Oct', 'Nov', 'Dec'].map((label, index) => ({ label, forecast: tonnes(future[index] ?? 0) })), keyMessage: 'July consumption exceeded plan. Compare the next receipt with the October–December forecast.' };
  }
  if (category === 'packaging') {
    const labels = ['330 ml bottles', '24-pack cartons', '26 mm crowns', 'Old labels', 'Shipping pallets'];
    const points = getMaterials(zone).filter((item) => item.category === 'packaging').map((item, index) => {
      // Book-value allocation is used here; a recovery quote is not a stock price.
      const unitBookCents = item.stockQuantity > 0 ? item.bookValueCents / item.stockQuantity : 0;
      const available = Math.max(0, item.stockQuantity - (item.protectedQuantity ?? 0));
      return { label: labels[index] ?? item.name, actual: Math.round(available * unitBookCents / 1000) / 100, forecast: Math.round(item.requiredQuantity * unitBookCents / 1000) / 100 };
    });
    return { title: 'Stock against production needs', subtitle: 'Selected material requirements at book value; not total quarterly category use', unit: 'USD k', points, keyMessage: 'Check bottle, closure and artwork compatibility before moving stock between lines.' };
  }
  if (category === 'finished') {
    const locations = getPlants(zone);
    const sample = getMaterials(zone).filter(item => item.category === 'finished' && item.action !== 'recover' && item.unit === 'case');
    const unitBookCents = sum(sample.map(item => item.bookValueCents)) / sum(sample.map(item => item.stockQuantity));
    const categoryUseCents = getCategories(zone).find(item => item.key === 'finished')!.consumptionCents;
    const quarterCases = Math.round(categoryUseCents / unitBookCents);
    const actual = [31000, 42000, 27000], forecast = [34000, 39000, 36000];
    const planned = forecast.map(value => Math.round(value / 109000 * quarterCases));
    planned[planned.length - 1] = quarterCases - planned.slice(0, -1).reduce((total, value) => total + value, 0);
    return { title: 'Sales and receiving demand', subtitle: 'Recent 90-day sales and next 90-day demand; forecast reconciles at representative finished-goods book cost', unit: 'cases', points: locations.map((label, index) => ({ label, actual: Math.round((actual[index] ?? 0) / 109000 * quarterCases), forecast: planned[index] ?? 0 })), keyMessage: 'Match receiving demand and remaining product life before reallocating finished goods.' };
  }
  return { title: 'Expected consumption by category', subtitle: 'Current 90-day consumption plan and next-period requirement', unit: 'USD m', points: getCategories(zone).map((item) => ({ label: item.name, actual: item.consumptionCents / 100_000_000, forecast: Math.round(item.consumptionCents * 1.05) / 100_000_000 })), keyMessage: 'Each category uses its own stock, demand and compatibility checks.' };
}
