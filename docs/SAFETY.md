---
document_id: DO-SAFETY
version: 0.3.1
status: review-required
---

# Clinical safety and governance

Public clinical assessment is blocked for every cohort and language. No production medical rules are approved, no clinically valid diagnostic probabilities exist and no clinical validation has run. Never expose synthetic fixtures through a public assessment endpoint. Directory development is independent. Clinical content needs licensing and professional review. Legal and regulatory applicability require qualified review.

## Cohort configuration

The proposed versioned record contains cohort ID, age unit and derivation method, reference time, lower and upper bounds with explicit inclusivity, uncertainty handling, caregiver requirements, permitted pathway and locale, evidence revision and approval reference. The approved set is empty. All boundaries and associated actions remain proposals. Historical competing newborn definitions are retained only in archived research. Never default to adult logic or transfer adult rules to children. Newborn and pediatric caregiver flows each require specialist review.

Reject incomplete configurations, overlaps, uncovered inputs, inconsistent units, ambiguous age or missing required authority. Return unavailable without inference or matching, showing only the 112 line. Artificial boundaries belong only to isolated private synthetic tests.

## Proposed execution order

1. Check current release authority under [release controls](clinical-safety/RELEASE_CONTROLS.md). Normalize inputs and bind exactly one authorized cohort, caregiver context and language. Deny any mismatch.
2. Run approved emergency and cohort safety evaluation before any matching. Missing or indeterminate evaluation blocks matching. Seal terminal outcomes immediately. No later stage may replace, suppress or delay them.
3. Only an explicit nonterminal clearance permits deterministic matching within approved scope. Recheck current authorization before disclosure. A halt blocks disclosure without replacing a sealed outcome. Never depend on provider lookup for safety. Directory timeouts cannot change approved behavior.

Highest hazard is false reassurance after missed urgency. Also track mistranslation, age misclassification, stale evidence and outages. Clinical reviewers must specify reference cases, sensitivity and residual-risk criteria by cohort and language. Record severity, mitigation, independent review and regression results before qualification.

## Newborn stop

Newborn stop, proposed and awaiting clinical approval. When assessment is on, every symptom query for age 0 to 28 days inclusive ends here after the emergency check, even with no approved cohort. Show the danger signs: fever of [clinician to set: 38°C or 37.5°C], hypothermia, poor feeding, lethargy, fast breathing or chest indrawing, seizures and jaundice. Direct the caregiver to immediate pediatric or NICU evaluation and show 112. No conditions, likelihoods, self-care reassurance or routine doctor results; emergency hospitals may follow the instructions.
