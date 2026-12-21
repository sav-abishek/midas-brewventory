# How an inventory investigation works

A buyer asks whether one plant’s spare stock could cover another plant’s order. Answering that question takes more than finding two parts with similar names. Someone has to check the receiving need, the stock the source must keep, the purchase that could change and the cost of moving the goods.

The hackathon design gives these questions to eight specialist roles. Application code selects a workflow, gives each selected role evidence for the same case and checks its findings before passing them on.

## Who answers which question?

| Role | Question | What it hands on |
| --- | --- | --- |
| Inventory & Financial Context Analyst | What changed in stock or spending? | The observed change, its scope and possible explanations to investigate. |
| Purchasing Action Analyst | Can the purchase still be reduced? | The purchasing stage, the requirement and any missing evidence from the buyer. |
| Stock Match & Reuse Analyst | Could this stock meet a real need? | A candidate source and receiver, with questions about fit, condition or reserves. |
| Transfer Planner | Can the stock arrive in time? | The route, timing and available cost quote, or a request for the missing quote. |
| Recovery Analyst | What options remain for stock already received? | Supported options such as retaining, returning or recycling it, with conditions to check. |
| Policy & Evidence Analyst | Which rules apply to this case? | Supporting references, conflicting requirements and questions for the responsible person. |
| Investigation Lead | What can the team recommend for review? | A brief bringing together the proposed action, alternatives, evidence and open questions. |
| Independent Model & Value Reviewer | Does the evidence support this exact brief? | A finding to accept it for display, request a correction or withhold it. |

## How the work is routed

- **Explain a stock signal.** Context investigates the trend. Policy joins if the question involves a rule.
- **Check a purchase.** Purchasing examines the request while Match looks for suitable stock. A possible move brings in Transfer. Policy checks the proposed action.
- **Consider reuse or recovery.** Match investigates other uses first. Recovery uses those findings, and Transfer joins for a possible move. If receiving demand is unknown, the brief records an open question.

The design links each requirement to a candidate material, the plants involved and the evidence for that match. A specialist hands on its finding with references to the candidate, the evidence it used and any missing facts. Code checks that the references belong to the current case before another role uses them. This keeps a quote for one route from being applied to a different transfer.

Each route ends with the Lead and Reviewer. The calculation code supplies eligible quantities and cost estimates from the case inputs. The Reviewer can send the brief back once. The revised version is checked again. If evidence still conflicts, the brief identifies what a person must resolve or withholds the recommendation.

## What the two prototypes demonstrate

The earlier explorer fetched facts and candidates for the selected case, checked calculation references and assembled scripted findings. Its trace identified which roles were relevant and which were skipped.

The public demo builds its explanation from the selected material. When several cases match the filters, the insights panel gives priority to cases ready for review, then to the highest known net estimate within that group. For a stock move, it shows the source’s available quantity, the costs and the questions the receiving plant needs to answer. The text follows scripted rules. [Case selection and explanations](../src/features/insights/AIInsightsPanel.tsx) · [Review questions](../src/lib/policy-insights.ts)

For the drive-motor example, the visitor plays the technical reviewer, stock owner and buyer. Their decisions apply to one version of the proposal. Changing its quantity or transfer cost reopens review. Once all three accept, the browser simulates the action and checks the resulting quantities against the proposal. [Review and result logic](../src/lib/workflow.ts)

[Back to MIDAS + Brewventory](../README.md)
