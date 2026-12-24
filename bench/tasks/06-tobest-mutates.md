Calling `toBest` on a unit changes the unit itself:

    const x = math.unit(0.05, 'm')
    x.toString()             // '50 mm'
    x.toBest(['cm', 'mm'])   // 5 cm, correct
    x.toString()             // now '5 cm', expected '50 mm'

`toBest` should return a new unit and leave the original as it was.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
