# ExeLib

Open a GGExe in the browser and play it.

A GGExe is a folder, or a `.ggexe` file, with a game's `.exe` and its files inside. ExeLib finds the HTML game packed into the `.exe` and runs that directly, so nothing is emulated.

## Run it

- On Windows, extract `start.exe` from `start.zip` into this folder and open it. It serves this folder at `http://localhost:7373`.
- To put it online, push this folder to a GitHub Pages repo. There is no build step.

Opening `index.html` as a file does not work, because browsers only allow service workers on `https` and `localhost`.

## What it opens

| Made with | What to open |
| --- | --- |
| Electron | The whole app folder, or the installer or portable `.exe` |
| NW.js | The folder, or the single `.exe` |
| Tauri, Go, Rust or C# with WebView2 | The `.exe` |
| PyInstaller with pywebview | The `.exe` or its folder |
| Neutralino | The folder with `resources.neu` |
| Any `.exe` with its web files beside it | The folder |

C# and other builds that embed several separate web files only work when the game is a single HTML file. Native programs with no web game inside do not run.

## The .ggexe format

A `.ggexe` is a normal zip. Put the `.exe` and its files in a zip and rename it, or use Save as .ggexe in ExeLib, which keeps only the files the browser needs. An optional `ggexe.json` sets the details:

```json
{"name":"My Game","entry":"dist/index.html","icon":"icon.png"}
```

## Put games on the shelf for everyone

Add the `.ggexe` files to a `games` folder and list them in `library.json`:

```json
[{"name":"My Game","src":"games/My Game.ggexe","icon":"games/my-game.png"}]
```

`?play=My Game` on the end of the address opens that game straight away.

## Good to know

Games are stored in the visitor's browser and are never uploaded. They run on the same address as ExeLib, so they can read what other pages on that address have saved. Only open games you trust.

Third-party parts keep their own licenses: 7-Zip and brotli-dec-wasm in `vendor`, Archivo in `fonts`.
