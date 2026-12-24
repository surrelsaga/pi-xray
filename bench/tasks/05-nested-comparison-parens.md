Printing a nested comparison drops its parentheses, which changes the meaning:

    math.simplify('(x < 2) == y').toString()   // 'x < 2 == y', expected '(x < 2) == y'

mathjs reads `x < 2 == y` as a chained comparison, so parsing the printed text gives a different result. The same happens with `toString({ parenthesis: 'auto' })` and `toTex()`. The right-hand side, as in `c == (a < b)`, already prints correctly.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
