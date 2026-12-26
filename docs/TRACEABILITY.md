---
document_id: DO-TRACEABILITY
version: 0.3.1
status: review-required
---

# Requirement to release evidence

PRD defines IDs. TRD and architecture/SYSTEM define module boundaries. API operations are abbreviated. DATA and SECURITY govern each entity and policy. TESTING specifies procedures. Each E record requires a sanitized result tied to a commit. All are missing. Gate codes refer to RELEASE_CHECKLIST. Tests and modules are proposed.

| ID     | Module               | API or boundary                      | Entity              | Policy              | Test                       | Evidence due | Gate            |
| ------ | -------------------- | ------------------------------------ | ------------------- | ------------------- | -------------------------- | ------------ | --------------- |
| P01    | Engine               | symptoms/search                      | bundle              | scope               | inactive response          | E-P01        | C               |
| P02    | Knowledge            | conditions                           | condition           | rights              | license review             | E-P02        | C               |
| P03    | Engine               | symptoms/search                      | rule                | terminal lock       | directory outage           | E-P03        | C               |
| P04    | Directory            | providers/search                     | site                | verified only       | specialty search           | E-P04        | D               |
| P05    | Directory            | providers/search                     | facility            | verified only       | city and language filters  | E-P05        | D               |
| P06    | Clients              | providers/search                     | site                | no history          | anonymous browse           | E-P06        | D               |
| P07    | Identity             | history/consent and sessions         | consent             | opt-in              | withdrawal                 | E-P07        | S               |
| P08    | Verification         | provider-claims                      | provider            | ownership           | foreign edit denial        | E-P08        | D               |
| P09    | Verification         | admin/verifications                  | credential          | reviewer            | D6                         | E-P09        | D               |
| P10    | Clients              | conditions and providers             | locale              | review              | bilingual parity           | E-P10        | D or C by scope |
| P11    | Engine               | symptoms/search                      | cohort              | deny unknown        | gap rejection              | E-P11        | C               |
| P12    | Engine               | symptoms/search                      | cohort              | specialist approval | disabled pathway           | E-P12        | C               |
| P13    | Engine               | symptoms/search                      | cohort              | no adult fallback   | unsupported scope denial   | E-P13        | C               |
| P14    | Identity             | delegations                          | grant               | purpose             | D5                         | E-P14        | S               |
| P15    | Verification         | listing-reports                      | report              | rate limit          | moderation review          | E-P15        | D               |
| P16    | Directory            | providers/search                     | facility            | verified fields     | filter accuracy            | E-P16        | D               |
| P17    | Directory and engine | providers/search and symptoms/search | site and rule       | exclude payment     | invariance                 | E-P17        | D or C by scope |
| P18    | Identity             | history/consent                      | tombstone           | minimize            | restore drill              | E-P18        | S               |
| NFR-01 | Gate                 | emergency-stop                       | stop event          | deny stale          | halt latency               | E-NFR-01     | C               |
| NFR-02 | Engine               | symptoms/search                      | cohort              | fail closed         | artificial edges           | E-NFR-02     | C               |
| NFR-03 | Identity             | history/sessions                     | session             | RLS                 | D1–D7                      | E-NFR-03     | F               |
| NFR-04 | API                  | both searches                        | request             | no-store            | sentinel scan              | E-NFR-04     | S               |
| NFR-05 | Verification         | document download                    | credential          | revocation          | D6 race                    | E-NFR-05     | S               |
| NFR-06 | Clients              | session boundary                     | token               | secure storage      | native failure             | E-NFR-06     | F               |
| NFR-07 | Directory            | providers/search                     | cursor              | eligibility         | mutation replay            | E-NFR-07     | D               |
| NFR-08 | Operations           | all routes                           | processor inventory | location review     | contract audit             | E-NFR-08     | R               |
| NFR-09 | Operations           | history/sessions                     | tombstone           | quarantine          | replay proof               | E-NFR-09     | R               |
| NFR-10 | Clients              | public views                         | locale              | review              | manual and automated audit | E-NFR-10     | S               |
| NFR-11 | Delivery             | build boundary                       | artifact            | least privilege     | job review                 | E-NFR-11     | F               |
| NFR-12 | Release              | review boundary                      | evidence            | review rights       | status audit               | E-NFR-12     | R               |

> [Clinical restrictions](SAFETY.md) apply throughout. Public assessment and synthetic exposure are prohibited. No approved production rules, validated probabilities or clinical validation. Directory work is independent. Licensing, professional and legal/regulatory review remain pending.
