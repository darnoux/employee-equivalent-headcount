# Holdout, method O-1.2.0

Gates were written to prereg.md before the first run. The order of events cannot be checked from outside.

| Test | Result | Verdict |
|---|---|---|
| C1 form | India / US 0.93, 1.28, 1.09. China / US 1.71, 1.44, 1.46. Spread above 1.5x for RUS, BRA, ARG, VNM | Fail |
| C2 slope inside A and B | Held out TUR, JPN, POL, SAU, KOR, TWN. Slope 0.687. Error 1.42x with slope, 1.29x with constant | Fail |
| C3 slope vs class C gap | Slope 0.475 (se 0.164). Predicted mean -0.656. Actual -0.671. Share 0.98. 7 economies | Fail |
| C4 same rule inside A and B | 6 move more than 1.25x. Top five per 100 would be SGP, NLD, NOR, CHE, KOR | Diagnostic |
| C5 leave one out | Median 1.324x. Largest 2.52x | Pass |

## With the GDP rows found after the method froze (diagnostic)

- C2. 24 economies. Held out TUR, JPN, POL, SAU, KOR, TWN. Slope 0.724. Errors 1.44x and 1.23x. Fail.
- C3. Slope 0.496 (se 0.157). 12 economies. Share 1.39. Fail, verdict unchanged.
