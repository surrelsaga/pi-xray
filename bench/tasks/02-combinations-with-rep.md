`combinationsWithRep` returns stray decimals when the true answer is a whole number:

    math.combinationsWithRep(33, 12)   // 21090682613.000004, expected 21090682613
    math.combinationsWithRep(39, 12)   // 121399651099.99998, expected 121399651100

For plain numbers the result should be exact whenever it is within the safe integer range.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
