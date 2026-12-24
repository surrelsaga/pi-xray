`hypot` returns 0 for very small values:

    math.hypot(3e-16, 4e-16)   // 0, expected 5e-16
    math.hypot(1e-16)          // 0, expected 1e-16

BigNumbers have the same problem. Small values should not be treated as zero.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
