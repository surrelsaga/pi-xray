The error for mismatched matrix shapes names the wrong dimension:

    math.add([[1], [2], [3]], [[4], [5]])
    // Error: ... not possible to broadcast dimension 2 with size 2 to size 3

It prints the number of dimensions instead of the one that doesn't match, which here is dimension 0. Direct JavaScript calls should report the mismatched dimension counting from 0. Inside the expression parser indexes start at 1, so `math.evaluate('[1, 2] + [3, 4, 5]')` should report dimension 1. Keep the rest of the message the same.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
