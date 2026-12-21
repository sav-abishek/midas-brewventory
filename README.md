# Hackathon 2026 | MIDAS + Brewventory

**Before a plant buys a part, can another plant spare one that fits?** A buyer sees a purchase request. A stock owner at another plant knows what is sitting on the shelf and what must stay for maintenance. The hackathon project brought those two views together so both people could review the same proposal.

**Brewventory** asks which plant has usable stock to spare. **MIDAS** keeps the evidence, cost estimate, reviewers’ decisions and eventual result together so the buyer can trace what happened.

The team designed an eight-role agent workflow to investigate these questions. The demo in this repository illustrates the business decision with fictional inventory, scripted explanations and a simulated transfer.

[Meet the eight agents](docs/agent-design.md) · [Follow the case in four screenshots](docs/walkthrough.md)

## How the agents work together

Consider a buyer asking whether an approved purchase request can still be reduced. In the proposed design, application code picks the investigation steps and gives each specialist the same version of the case.

![Proposed purchase investigation. Code scopes the case, purchasing and stock matching investigate in parallel, and a possible transfer goes through evidence checks, independent review and human decision.](docs/images/agent-orchestration.png)

1. **Can the order change, and is there usable stock?** The Purchasing Action Analyst checks the stage of the order. At the same time, the Stock Match & Reuse Analyst checks the proposed part, where it is held and how much the source plant needs to keep.
2. **Would a transfer work?** A matching candidate brings in the Transfer Planner to check the route, timing and quoted cost. The Policy & Evidence Analyst identifies conditions that still need a person’s judgment. Calculation code supplies the eligible quantity and cost estimate.
3. **Can a reviewer trace the recommendation?** The Investigation Lead assembles a brief from the findings. The Independent Model & Value Reviewer checks the claims against the same evidence and calculations. An unsupported claim can go back for correction. An unresolved gap stays visible to the reader.

Other questions take different routes. A planner investigating a stock spike may need the Inventory & Financial Context Analyst. An aging item goes through a search for another use before the Recovery Analyst considers return, sale or recycling. [Read the role and handoff guide](docs/agent-design.md)

## The logic behind one transfer

Harbor Plant needs **20 drive motors**. Cedar Plant has **32**. Twelve are reserved for maintenance, so **20** are available. The fictional case records a match on voltage, shaft and power rating. That gives the buyer a specific alternative to price.

![A motor, transfer truck and review checklist illustrate the worked example. Twenty motors at $6,000 each, less $6,500 to move them, gives $113,500 in estimated purchase cost avoided.](docs/images/motor-decision.png)

| Decision | What happens in the demo |
| --- | --- |
| Compare the costs | Buying 20 motors at $6,000 each would cost $120,000. Moving them costs $6,500, including handling. The estimated purchase cost avoided is **$113,500**. |
| Review this proposal | The visitor plays the technical reviewer, stock owner and buyer in turn. Their decisions apply to the quantity and cost they saw. |
| Change an assumption | If only 10 motors move and the transfer still costs $6,500, the estimate falls to **$53,500**. The revised proposal needs fresh decisions. A missing cost quote leaves the net estimate open. |
| Check the outcome | For the approved 20-motor example, the simulated receipt shows the purchase falling from 20 to zero and the transfer rising from zero to 20. The app checks those quantities against the approved proposal. The dollar amount remains an estimate. |

Moving a motor between plants changes where it sits. The estimated saving comes from reducing a specific planned purchase. The totals count each eligible purchase reduction once and track stock value and recovery proceeds separately. [How the demo counts opportunities](src/lib/opportunity-metrics.ts)

## What the website shows

The overview covers raw materials, packaging, spare parts and finished goods across two fictional regional portfolios. A stock trend tells a planner where to look. The material screen supplies the item, receiving need and costs that make a decision possible.

![Inventory overview showing the four material families and how stock compares with its expected range.](docs/images/overview.png)

[Follow the decision through four screens](docs/walkthrough.md) · [See the earlier inventory explorer](docs/earlier-site.md) · [Inspect the fictional data](public/scenario-manifest.json)

## Reuse

This repository is a public portfolio. The respective rights holders reserve all rights in the original project material. The adapted scenario selector carries its own license. [Third-party notices](THIRD_PARTY_NOTICES.md)
