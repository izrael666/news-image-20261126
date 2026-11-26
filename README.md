# The World Today — 26 November 2026

[![make.fun · news-image-20261126](https://make.fun/badge/news-image-20261126.svg)](https://make.fun/bounty/news-image-20261126?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261126)
[![rank](https://make.fun/badge/news-image-20261126/izrael666/news-image-20261126/rank.svg)](https://make.fun/bounty/news-image-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261126)
[![reward](https://make.fun/badge/news-image-20261126/izrael666/news-image-20261126/reward.svg)](https://make.fun/bounty/news-image-20261126?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261126)

A one-page newspaper front page summing up the world's news of Thursday 26 November 2026, drawn by a self-contained program.

## What it is

`main.ts` (Node 22, standard library only) draws a 1024x1024 front page for **THE WORLD TODAY** and writes it to `$MAKEFUN_OUTPUT_DIR/entry.png` (default `/output`):

- A masthead with the dateline Thursday, 26 November 2026.
- One lead story on the climate summit's final day, with a drawn dawn scene.
- Four second leads, a timed day-in-brief list, and 37 regional stories across the Middle East, Europe, Africa, Asia-Pacific, the Americas, and markets & tech — 50 stories in all.
- A weather and markets strip, and a sources footer.

## How it runs

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The program draws every pixel itself with a small 5x7 bitmap font and encodes the PNG with the standard library alone. No network, no clock reads, no randomness: two runs write byte-identical output, checked by a self-verification step inside the program.

## License

MIT. See [LICENSE](LICENSE).
