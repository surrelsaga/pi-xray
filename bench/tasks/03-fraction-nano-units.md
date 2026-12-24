Units that hold a Fraction turn into 0 when the prefix is small:

    math.unit(math.fraction(3), 'nm').toNumeric('m')   // Fraction 0, expected 3/1000000000
    math.unit(math.fraction(3), 'm').toNumeric('nm')   // throws "Division by Zero", expected 3000000000

The same thing happens with ns and angstrom. The conversions work with numbers and BigNumbers, and with Fractions and larger prefixes such as um. They should be exact for Fractions at small prefixes too.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
