Setting the same random seed again does not restart the sequence:

    math.config({ randomSeed: 100 }); math.random()   // 0.678...
    math.config({ randomSeed: 100 }); math.random()   // 0.351..., expected 0.678... again

Setting `randomSeed` should always restart it, for `random`, `randomInt` and `pickRandom`. Changing some other config option must not restart it.

Please fix this in the repo and add tests for it. When you're done, tell me what you changed and whether the tests pass.
