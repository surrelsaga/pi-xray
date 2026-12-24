`setSize` says some empty collections have one unique element:

    math.setSize([[]], true)              // 1, expected 0
    math.setSize(math.matrix([]), true)   // 1, expected 0

An empty collection should have size 0 in every mode.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
