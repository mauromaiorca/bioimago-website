# Can a correct count hide a segmentation error?

For each prediction, find the foreground overlap with the reference and count the objects before looking at the solutions. Each solid square represents a foreground pixel. A dot marks background.

1. How many foreground pixels are shared, added and missed? Calculate the Dice score for A and B. Does it change for the other cases?
2. Count the connected foreground components using only shared edges. Compare B and F. Which case would be more useful if the aim were to measure the area of each object separately?
3. Allow pixels that touch at corners to connect too. Which counts change? Explain the difference.
4. How would you change an evaluation if the scientific question concerned cell count instead of total foreground area?

## Reference

```
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · ■ ■ ■ · · ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ ■ · ·
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · · · · · · · · · · ·
```

## Prediction A

```
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · · ■ ■ · · ■ ■ ■ · ·
· · ■ ■ ■ ■ ■ ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ · · ·
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · · · · · · · · · · ·
```

## Prediction B

```
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · · ■ ■ · · ■ ■ ■ · ·
· ■ ■ ■ ■ · · ■ ■ ■ ■ ·
· · ■ ■ ■ · · ■ ■ · · ·
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · · · · · · · · · · ·
```

## Prediction C

```
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · · ■ ■ · · ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ · · ·
· · · · · · · · · · · ·
· · · · · ■ ■ · · · · ·
· · · · · · · · · · · ·
```

## Prediction D

```
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · · ■ ■ · · ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ · · ·
· · · · · · · · · · · ·
· ■ · · · · · · · · ■ ·
· · · · · · · · · · · ·
```

## Prediction E

```
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · ■ · ■ · · ■ ■ ■ · ·
· · · ■ ■ · · ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ ■ · ·
· · · · · · · · · · · ·
· ■ · · · · · · · · ■ ·
· · · · · · · · · · · ·
```

## Prediction F

```
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · ■ · ■ · · ■ ■ ■ · ·
· · · ■ ■ ■ ■ ■ ■ ■ · ·
· · ■ ■ ■ · · ■ ■ ■ · ·
· · · · · · · · · · · ·
· · · · · · · · · · · ·
· · · · · · · · · · · ·
```
