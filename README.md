# 石の上にも三年

**Three Years on a Stone**, a game about not standing up.

There is a saying in Japan that even a cold stone grows warm if you sit on it for three years. Here is a cold stone.

Play it at https://contemelia.github.io/ishi-no-ue-ni-mo-san-nen/

## How it works

- You sit. That is the whole of the correct strategy.
- The red button stands you up. Hold it down if you mean it.
- Hold down on the picture, or hold the space bar, to take a breath and feel how warm the stone is.
- The world starts out printed in blue. Colour spreads from the stone as it warms.
- Whatever you stand up for, you get, and you can watch yourself go and get it. Meanwhile the stone goes cold. The reason is kept in a list, and there are 17 to find.

You can sit for nine minutes, three hours or three years. The last one really does take three years, and carries on while the page is closed.

Progress is kept in your browser and is not sent anywhere.

## Running it yourself

There is nothing to build or install. Serve the folder with any web server and open it:

```
python -m http.server 8741
```

Then go to http://localhost:8741.

To look at one moment without sitting through the rest, add `?year=2.7` to the address. `&speed=20` makes time run faster and `&mute` keeps it quiet. Nothing is saved while you do this.

| File | What it holds |
| --- | --- |
| `scripts/story.js` | Every event, button and ending, with its place in the three years |
| `scripts/scene.js` | The landscape, the seasons and the stone |
| `scripts/figures.js` | The people, the cat and the props |
| `scripts/cast.js` | Who is on the hill, and when |
| `scripts/acts.js` | What you do after standing up, second by second |
| `scripts/rooms.js` | The places you go: home, a cupboard, soup, a meeting, the festival |
| `scripts/palette.js` | How blue turns into colour |
| `scripts/sound.js` | All of the sound, made in the browser |
| `scripts/save.js` | What is remembered between visits |
| `scripts/main.js` | The clock, the controls and the screens |

The typeface is [Piazzolla](https://github.com/huertatipografica/piazzolla), used under the SIL Open Font License (`assets/fonts/OFL.txt`).
