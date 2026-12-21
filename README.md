# Hackathon 2026 | MIDAS + Brewventory

Before a plant buys more stock, could another plant supply what it needs? MIDAS + Brewventory lets you find spare inventory, compare the cost of moving it with the cost of buying it, and follow the decision through review. This hackathon demo uses fictional plants, prices and inventory in Europe and South Africa.

## Preview

![Website preview showing the inventory categories and stock history in the Europe demo.](docs/images/overview.png)

![The inventory planning journey, from finding spare stock to reviewing an action and checking its result.](docs/images/inventory-journey.png)

![Worked example showing how 20 available motors could cover an order and avoid an estimated $113,500 in purchase costs after handling.](docs/images/motor-decision.png)

[Take the four-screen website tour](docs/walkthrough.md) · [See how the earlier site worked](docs/earlier-site.md)

## Setup Instructions

### Prerequisites

- Node.js 24.21.0
- pnpm 10.17.1. If you have Node and need pnpm, run `npm install --global pnpm@10.17.1`.
- For a Git clone, use a client with SHA-256 repository support. You can also choose **Code → Download ZIP** on GitHub.

### Installation

```bash
git clone https://github.com/sav-abishek/midas-brewventory.git
cd midas-brewventory
pnpm install --frozen-lockfile
```

If you downloaded the ZIP, extract it, open a terminal in the folder containing `package.json`, and run `pnpm install --frozen-lockfile`.

### Running the Application

```bash
pnpm dev
```

Open [localhost on port 3000](http://localhost:3000). Choose **Start 3-minute demo** to follow the Europe spare-parts case. To explore on your own, select a region and inventory family on **Overview**, then open **Opportunities** or **Materials**. The sample data is included and the demo runs without an account or API key.

To run the production build locally, use `pnpm build` followed by `pnpm start`.

### Running Tests

```bash
pnpm test
pnpm lint
pnpm typecheck
```

The tests cover inventory quantities, cost estimates, changes to a proposal, and what happens when a reviewer approves or sends it back.

## How the Inventory Decision Works

Harbor Plant needs **20 drive motors**. Cedar Plant has **32 matching motors** and must keep **12** for maintenance. That leaves exactly enough to cover Harbor’s order.

| Step | Motor case |
| --- | --- |
| Check the stock | 32 on hand − 12 reserved = **20 available** |
| Compare the options | Buying 20 at $6,000 each would cost **$120,000**. Moving them costs **$6,500**, including handling. |
| Estimate the difference | $120,000 − $6,500 = **$113,500 in estimated purchase cost avoided** |
| Review and check | The technical reviewer, stock owner and buyer review the same proposal. The demo then compares the expected quantities with the simulated result. |

Changing the quantity or cost requires fresh review. The app counts each eligible purchase reduction once. If a cost quote is missing, the net estimate stays open. The explanations are scripted, the approvals and transfers are simulated, and each dollar figure is an estimate.

## Project Structure

```text
├── docs/                            # Illustrated guides and website screenshots
├── public/scenario-manifest.json     # What the fictional dataset contains
├── src/
│   ├── app/                         # Website pages and routes
│   ├── components/                  # Navigation, controls and shared layout
│   ├── features/                    # Inventory screens and review steps
│   └── lib/
│       ├── data.ts                  # Sample records and cost calculations
│       ├── opportunity-metrics.ts   # Totals for each type of opportunity
│       ├── intervention-simulation.ts   # The 90-day stock projection
│       └── workflow.ts              # Review decisions and simulated results
└── test/unit/                       # Data, calculation and workflow tests
```

## Documentation

- [Website walkthrough](docs/walkthrough.md) — follow the motor case from stock history to the checked result.
- [Earlier inventory explorer](docs/earlier-site.md) — see the first site's screens and where its review process ended.
- [Scenario manifest](public/scenario-manifest.json) — inspect the source, units and coverage of the demo data.

## Reuse

This repository is a public portfolio. The respective rights holders reserve all rights in the original project material. The adapted scenario selector carries its own license. [Third-party notices](THIRD_PARTY_NOTICES.md)

## Troubleshooting

- **The motor is missing from the list.** Select **Europe** and **Spare parts**, clear any plant or search filter, and open **Opportunities**. Choose **Request approved** and **Move Stock**.
- **The app asks for review again.** Changing the quantity or transfer cost creates a new proposal. Use **Prepare review** and review the revised figures.
- **You want to replay a finished case.** Choose **Reset this material** on the review page. Other materials keep their progress within the same browser tab.
