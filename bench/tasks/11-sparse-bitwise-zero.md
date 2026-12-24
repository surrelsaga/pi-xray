Bitwise functions give different answers for sparse matrices when one side is zero:

    math.bitOr(2147483648, 0)                                   // -2147483648
    math.bitOr(math.sparse([[2147483648]]), math.sparse([[0]])) // 2147483648, expected -2147483648

`leftShift`, `rightArithShift` and `rightLogShift` have the same kind of problem. For example, shifting a matrix by 0 returns the values unconverted, and `rightLogShift(-4, sparse([[0]]))` gives -4 instead of 4294967292. For all four functions, every matrix form (sparse, dense or array, on either side) should give the same values as calling the function on the individual numbers.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
