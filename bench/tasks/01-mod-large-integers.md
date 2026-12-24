`mod` gives wrong answers for large integers:

    math.mod(1999999999999, 1000000000000)   // -1, expected 999999999999
    math.mod(1e17, 7)                        // 0, expected 5

It should be exact whenever both arguments are integers, for plain numbers and for BigNumbers, and `%` in the expression parser should agree. The result keeps the sign of the divisor, as it does today.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
