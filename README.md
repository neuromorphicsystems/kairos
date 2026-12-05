<p align="center">
    <picture>
        <source media="(prefers-color-scheme: dark)" srcset="banner-dark.png">
        <img src="banner-light.png" width="530" alt="Kairos">
    </picture>
</p>

<p align="center">Kairos displays and records data from event cameras.</p>

- [Download](#download)
- [Build from source](#build-from-source)
- [Local development](#local-development)
- [Desktop application](#desktop-application)
- [Workspace](#workspace)
- [Format specification](#format-specification)
  - [Events (.raw.kai)](#events-rawkai)
  - [USB packets timings (.index.kai)](#usb-packets-timings-indexkai)
  - [Samples (.samples.kai)](#samples-sampleskai)


# Download

- macOS: [Apple Silicon](https://github.com/neuromorphicsystems/kairos/releases/latest/download/Kairos-mac-arm64.dmg), [Intel](https://github.com/neuromorphicsystems/kairos/releases/latest/download/Kairos-mac-x64.dmg)

    The application is not notarized, so macOS blocks it the first time. Click Done in the warning, click Open Anyway in System Settings > Privacy & Security (in the Security section), then open Kairos again and confirm. Alternatively, run `xattr -dr com.apple.quarantine /Applications/Kairos.app` after copying Kairos to _Applications_.

- Windows: [x64](https://github.com/neuromorphicsystems/kairos/releases/latest/download/Kairos-win-x64.exe), [ARM64](https://github.com/neuromorphicsystems/kairos/releases/latest/download/Kairos-win-arm64.exe)

    The installer is not signed. If Windows protects your PC, select More info > Run anyway.

- Debian and Ubuntu:

    ```sh
    curl -fLO https://github.com/neuromorphicsystems/kairos/releases/latest/download/Kairos-linux-$(dpkg --print-architecture).deb
    sudo apt install ./Kairos-linux-$(dpkg --print-architecture).deb
    ```

- Other Linux distributions (the AppImage needs FUSE 2):

    ```sh
    curl -fLo Kairos.AppImage https://github.com/neuromorphicsystems/kairos/releases/latest/download/Kairos-linux-$(uname -m | sed s/aarch64/arm64/).AppImage
    chmod +x Kairos.AppImage
    ./Kairos.AppImage
    ```

On Linux, Kairos asks for an administrator password at first start to install the udev rules that give it access to USB cameras.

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

# Desktop application

The _./electron_ directory wraps the server and the interface in a desktop application. Like the server, it stores recordings in _kairos-data_ in the user's home directory. The server exits when its standard input is a pipe and the pipe closes. The desktop application keeps such a pipe open, so the server stops and releases the cameras even if the application crashes.

1. Build the interface and the server (see above).

2. Package the application (the installers are written to _./electron/dist_).

    ```sh
    cd electron
    mkdir -p resources
    cp ../target/release/kairos resources/
    npm install
    npm run package
    ```

    On macOS, packaging requires Xcode 26 or later to compile the icon (_./electron/icon.icon_, an Icon Composer file). If `xcode-select -p` points to the command line tools, run `sudo xcode-select --switch /Applications/Xcode.app` or prefix the command with `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`.

    Run `npm start` instead of `npm run package` to run the application without packaging it.

Publishing a GitHub release with a version tag (three numbers, for example `0.2.0`), or pushing such a tag, builds the installers for Linux, macOS, and Windows with GitHub Actions and attaches them to the release (see _Download_ above).

On Linux, Kairos needs _/etc/udev/rules.d/65-neuromorphic-drivers.rules_ to access USB cameras. If the file is missing, the desktop application asks for an administrator password with pkexec at startup, writes the output of `kairos --udev-rules` to it, and reloads the udev rules, so connected cameras work without replugging them. `kairos --udev-rules` prints `neuromorphic_drivers::UDEV_RULES`, hence the rules match the neuromorphic-drivers version in _Cargo.lock_.

# Workspace

The desktop application saves the workspace to _workspace.json_ in the preferences directory whenever it changes. The interface does not do this in a browser, where several tabs may be open. The workspace contains the data directory, the layout, the displays and their cameras, and the parameters of each camera (configuration and biases, lookback, autostop, autotrigger and trigger others). Cameras are identified by serial number.

- The server uses the data directory of the saved workspace when it starts, unless `--data-directory` is given. Without either, it uses _kairos-data_ in the user's home directory.
- The interface restores the layout when it connects. If the camera of a display is not connected, the display shows the first available camera, and switches back when its camera connects.
- If the saved workspace cannot be loaded, the interface uses the default workspace, and the server copies the saved file to _workspace.json.backup_ before it gets overwritten.
- The server applies the saved parameters of a camera when it opens the camera, even if no interface is connected. If a camera fails to open with its saved configuration, the server opens it with its default configuration and reports the error.
- Loading a workspace file switches to its data directory and applies its camera parameters to the connected cameras.
- Reset workspace restores the default layout and the default parameters of the connected cameras, and forgets the parameters saved for other cameras. It keeps the data directory.

| Platform | Preferences directory                                   |
| -------- | ------------------------------------------------------- |
| macOS    | _~/Library/Application Support/Kairos_                  |
| Linux    | _$XDG_CONFIG_HOME/kairos_ (_~/.config/kairos_ if unset) |
| Windows  | _%APPDATA%\Kairos_                                      |

Use `--preferences-directory` to choose another directory. The desktop application uses its user data directory, which matches the table on macOS and Windows and is _~/.config/Kairos_ on Linux. The Workspace menu saves and loads the same versioned JSON format to and from any file. _kairos-workspace.schema.json_ describes this format as a JSON schema.

# Format specification

Recordings are saved in _recordings_ in the data directory. Their names are the UTC start time followed by the camera serial (and by the recording name, if any). A camera that records because another camera triggered it (trigger others) uses the time and name of the triggering camera's recording, so only the serials differ.

## Events (.raw.kai)

| Byte | Hex value | ASCII | Description             |
| ---- | --------- | ----- | ----------------------- |
| 0    | `0x4B`    | `K`   | Magic number            |
| 1    | `0x41`    | `A`   | Magic number            |
| 2    | `0x49`    | `I`   | Magic number            |
| 3    | `0x52`    | `R`   | Magic number            |
| 4    | `0x4F`    | `O`   | Magic number            |
| 5    | `0x53`    | `S`   | Magic number            |
| 6    | `0x2D`    | `-`   | Magic number            |
| 7    | `0x52`    | `R`   | Magic number            |
| 8    | `0x41`    | `A`   | Magic number            |
| 9    | `0x57`    | `W`   | Magic number            |
| 10   | `0x00`    |       | Version number          |
| 11   | `0x00`    |       | Format id (`0` is EVT3) |
| 12   | [W0]      |       | Width (2 bytes LE)      |
| 13   | [W1]      |       | Width (2 bytes LE)      |
| 14   | [H0]      |       | Height (2 bytes LE)     |
| 15   | [H1]      |       | Height (2 bytes LE)     |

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

| Byte | Hex value | ASCII | Description                                                     |
| ---- | --------- | ----- | --------------------------------------------------------------- |
| 0    | `0x4B`    | `K`   | Magic number                                                    |
| 1    | `0x41`    | `A`   | Magic number                                                    |
| 2    | `0x49`    | `I`   | Magic number                                                    |
| 3    | `0x52`    | `R`   | Magic number                                                    |
| 4    | `0x4F`    | `O`   | Magic number                                                    |
| 5    | `0x53`    | `S`   | Magic number                                                    |
| 6    | `0x2D`    | `-`   | Magic number                                                    |
| 7    | `0x53`    | `S`   | Magic number                                                    |
| 8    | `0x41`    | `A`   | Magic number                                                    |
| 9    | `0x4D`    | `M`   | Magic number                                                    |
| 10   | `0x50`    | `P`   | Magic number                                                    |
| 11   | `0x4C`    | `L`   | Magic number                                                    |
| 12   | `0x45`    | `E`   | Magic number                                                    |
| 13   | `0x53`    | `S`   | Magic number                                                    |
| 14   | `0x00`    |       | Version number                                                  |
| 15   | `0x00`    |       | Format id (`0` is time, timestamp, illuminance and temperature) |

The rest of the file contains timestamped samples (illuminance and temperature).
