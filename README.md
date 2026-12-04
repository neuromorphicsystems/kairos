# Build from source

1. Install rust (https://rustup.rs) and node (https://formulae.brew.sh/formula/node).

2. Install the WASM target.

    ```sh
    rustup target add wasm32-unknown-unknown
    ```

3. Build the interface.

    ```sh
    cd ui
    npm install
    cargo install --root extension/tools wasm-bindgen-cli@0.2.126
    npm run build
    ```

4. Compile and run the server (CTRL-C to stop it).

    ```sh
    cd ../
    cargo run --release
    ```

5. Open http://localhost:3000 in a browser.

# Local development

1. Build the interface with `npm run watch`.

2. Open _./ui/build/index.html_ in a browser (the browser must support WebTransport, see https://caniuse.com/webtransport for compatibility).

3. After making changes...
    - ...to a file in _./src_, stop the server and run `cargo run --release` again.
    - ...to a file in _./ui/src_, refresh the browser window (`npm run watch` automatically rebuilds _./ui/build/index.html_ when it detects source changes).
    - ...to a file in _./ui/extension_, stop the watcher and run `npm run watch` again (extension files are only compiled when the watcher starts).

# Workspace

The server saves the workspace to _workspace.json_ in the preferences directory whenever it changes. The workspace contains the data directory, the layout, the displays and their cameras, and the parameters of each camera (configuration and biases, lookback, autostop, autotrigger and trigger others). Cameras are identified by serial number.

- The server uses the data directory of the saved workspace when it starts, unless `--data-directory` is given. Without either, it uses _kairos-data_ in the user's home directory.
- The interface restores the layout when it connects. If the camera of a display is not connected, the display shows the first available camera, and switches back when its camera connects.
- The server applies the saved parameters of a camera when it opens the camera, even if no interface is connected. If a camera fails to open with its saved configuration, the server opens it with its default configuration and reports the error.
- Loading a workspace file switches to its data directory and applies its camera parameters to the connected cameras.
- Reset workspace restores the default layout and the default parameters of the connected cameras, and forgets the parameters saved for other cameras. It keeps the data directory, and switches off the event rate limiter even if `--maximum-event-rate` is given.

| Platform | Preferences directory                                   |
| -------- | ------------------------------------------------------- |
| macOS    | _~/Library/Application Support/Kairos_                  |
| Linux    | _$XDG_CONFIG_HOME/kairos_ (_~/.config/kairos_ if unset) |
| Windows  | _%APPDATA%\Kairos_                                      |

Use `--preferences-directory` to choose another directory. The desktop application uses its user data directory, which matches the table on macOS and Windows and is _~/.config/Kairos_ on Linux. The Workspace menu saves and loads the same versioned JSON format to and from any file. _kairos-workspace.schema.json_ describes this format as a JSON schema.

# Format specification

Recordings are saved in _recordings_ in the data directory. Their names are the UTC start time followed by the camera serial (and by the recording name, if any). A camera that records because another camera triggered it (trigger others) uses the time and name of the triggering camera's recording, so only the serials differ.

## Events (.raw.kai)

| Byte       | Hex value | ASCII | Description                       |
| ---------- | --------- | ----- | --------------------------------- |
| 0          | `0x4B`    | `K`   | Magic number                      |
| 1          | `0x41`    | `A`   | Magic number                      |
| 2          | `0x49`    | `I`   | Magic number                      |
| 3          | `0x52`    | `R`   | Magic number                      |
| 4          | `0x4F`    | `O`   | Magic number                      |
| 5          | `0x53`    | `S`   | Magic number                      |
| 6          | `0x2D`    | `-`   | Magic number                      |
| 7          | `0x52`    | `R`   | Magic number                      |
| 8          | `0x41`    | `A`   | Magic number                      |
| 9          | `0x57`    | `W`   | Magic number                      |
| 10         | `0x00`    |       | Version number                    |
| 11         | `0x00`    |       | Format id (`0` is EVT3)           |
| 12         | [U0]      |       | Decoder state length (4 bytes LE) |
| 13         | [U1]      |       | Decoder state length (4 bytes LE) |
| 14         | [U2]      |       | Decoder state length (4 bytes LE) |
| 15         | [U3]      |       | Decoder state length (4 bytes LE) |
| 16..16 + U |           |       | Decoder state                     |

The rest of the file contains raw EVT3 data.

## USB packets timings (.index.kai)

| Byte | Hex value | ASCII | Description             |
| ---- | --------- | ----- | ----------------------- |
| 0    | `0x4B`    | `K`   | Magic number            |
| 1    | `0x41`    | `A`   | Magic number            |
| 2    | `0x49`    | `I`   | Magic number            |
| 3    | `0x52`    | `R`   | Magic number            |
| 4    | `0x4F`    | `O`   | Magic number            |
| 5    | `0x53`    | `S`   | Magic number            |
| 6    | `0x2D`    | `-`   | Magic number            |
| 7    | `0x49`    | `I`   | Magic number            |
| 8    | `0x4E`    | `N`   | Magic number            |
| 9    | `0x44`    | `D`   | Magic number            |
| 10   | `0x45`    | `E`   | Magic number            |
| 11   | `0x58`    | `X`   | Magic number            |
| 12   | `0x00`    |       | Version number          |
| 13   | `0x00`    |       | Format id (`0` is EVT3) |

The rest of the file contains USB packets entries (packet offset in .raw.kai, computer timestamp, UTC time, and decoder state).

## Samples (.samples.kai)

| Byte | Hex value | ASCII | Description                       |
| ---- | --------- | ----- | --------------------------------- |
| 0    | `0x4B`    | `K`   | Magic number                      |
| 1    | `0x41`    | `A`   | Magic number                      |
| 2    | `0x49`    | `I`   | Magic number                      |
| 3    | `0x52`    | `R`   | Magic number                      |
| 4    | `0x4F`    | `O`   | Magic number                      |
| 5    | `0x53`    | `S`   | Magic number                      |
| 6    | `0x2D`    | `-`   | Magic number                      |
| 7    | `0x53`    | `S`   | Magic number                      |
| 8    | `0x41`    | `A`   | Magic number                      |
| 9    | `0x4D`    | `M`   | Magic number                      |
| 10   | `0x50`    | `P`   | Magic number                      |
| 11   | `0x4C`    | `L`   | Magic number                      |
| 11   | `0x45`    | `E`   | Magic number                      |
| 11   | `0x53`    | `S`   | Magic number                      |
| 12   | `0x00`    |       | Version number                    |
| 13   | `0x00`    |       | Format id (`0` is Prophesee Gen4) |

The rest of the file contains timestamped samples (illuminance and temperature).
