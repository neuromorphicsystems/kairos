const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const PORT_TIMEOUT = 10000;
const READY_TIMEOUT = 30000;
const READY_INTERVAL = 200;

let backend = null;
let quitting = false;

function backendPath() {
    const name = process.platform === "win32" ? "kairos.exe" : "kairos";
    return app.isPackaged
        ? path.join(process.resourcesPath, name)
        : path.join(__dirname, "..", "target", "release", name);
}

function waitForHttpPort() {
    return new Promise((resolve, reject) => {
        let pending = "";
        const onData = data => {
            process.stdout.write(data);
            pending += data.toString();
            const match = pending.match(
                /Listening for HTTP requests on port (\d+)/,
            );
            if (match != null) {
                backend.stdout.off("data", onData);
                backend.stdout.on("data", chunk => process.stdout.write(chunk));
                resolve(Number(match[1]));
            }
        };
        backend.stdout.on("data", onData);
        backend.on("exit", () =>
            reject(new Error("the Kairos backend stopped during startup")),
        );
        setTimeout(
            () =>
                reject(
                    new Error(
                        `the Kairos backend did not report its port within ${PORT_TIMEOUT / 1000} s`,
                    ),
                ),
            PORT_TIMEOUT,
        );
    });
}

function waitForBackend(httpPort) {
    const deadline = Date.now() + READY_TIMEOUT;
    return new Promise((resolve, reject) => {
        const attempt = () => {
            if (backend == null || backend.exitCode != null) {
                reject(new Error("the Kairos backend stopped during startup"));
                return;
            }
            const request = http.get(
                { host: "127.0.0.1", port: httpPort, path: "/" },
                response => {
                    response.resume();
                    if (response.statusCode === 200) {
                        resolve();
                    } else {
                        retry();
                    }
                },
            );
            request.on("error", retry);
        };
        const retry = () => {
            if (Date.now() > deadline) {
                reject(
                    new Error(
                        `the Kairos backend did not answer on port ${httpPort}`,
                    ),
                );
            } else {
                setTimeout(attempt, READY_INTERVAL);
            }
        };
        attempt();
    });
}

function installUdevRules() {
    const destination = "/etc/udev/rules.d/65-neuromorphic-drivers.rules";
    if (process.platform !== "linux" || fs.existsSync(destination)) {
        return;
    }
    const result = childProcess.spawnSync(
        "pkexec",
        [
            "/bin/sh",
            "-c",
            `umask 022 && cat > ${destination} && udevadm control --reload-rules && udevadm trigger --subsystem-match=usb`,
        ],
        {
            input: childProcess.execFileSync(backendPath(), ["--udev-rules"]),
            stdio: ["pipe", "inherit", "inherit"],
        },
    );
    if (
        result.error != null ||
        (result.status !== 0 && result.status !== 126)
    ) {
        dialog.showErrorBox(
            "Kairos",
            `Installing ${destination} failed (${result.error?.message ?? `pkexec exited with code ${result.status}`}). Kairos needs this udev rule to access USB cameras and will try again at the next start.`,
        );
    }
}

function startBackend() {
    const executable = backendPath();
    if (!fs.existsSync(executable)) {
        throw new Error(`the Kairos backend is missing (${executable})`);
    }
    backend = childProcess.spawn(
        executable,
        [
            "--http-port",
            "0",
            "--transport-port",
            "0",
            "--preferences-directory",
            app.getPath("userData"),
        ],
        { stdio: ["pipe", "pipe", "inherit"], windowsHide: true },
    );
    backend.on("exit", (code, signal) => {
        backend = null;
        if (!quitting) {
            dialog.showErrorBox(
                "Kairos",
                `The Kairos backend stopped unexpectedly (code ${code}, signal ${signal}).`,
            );
            app.quit();
        }
    });
}

function stopBackend() {
    if (backend != null) {
        const stopping = backend;
        backend = null;
        stopping.kill();
    }
}

function createWindow(httpPort) {
    const window = new BrowserWindow({
        width: 1440,
        height: 900,
        backgroundColor: "#191919",
        autoHideMenuBar: true,
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            preload: path.join(__dirname, "preload.js"),
        },
    });
    window.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: "deny" };
    });
    window.loadURL(`http://127.0.0.1:${httpPort}/`);
    return window;
}

ipcMain.handle("open-directory", (_, directory) =>
    fs.statSync(directory, { throwIfNoEntry: false })?.isDirectory() &&
    (process.platform !== "darwin" || path.extname(directory) === "")
        ? shell.openPath(directory)
        : shell.showItemInFolder(directory),
);

app.on("window-all-closed", () => {
    app.quit();
});

app.on("before-quit", () => {
    quitting = true;
    stopBackend();
});

process.on("exit", stopBackend);

app.whenReady()
    .then(async () => {
        installUdevRules();
        startBackend();
        const httpPort = await waitForHttpPort();
        await waitForBackend(httpPort);
        createWindow(httpPort);
        app.on("activate", () => {
            if (BrowserWindow.getAllWindows().length === 0) {
                createWindow(httpPort);
            }
        });
    })
    .catch(error => {
        quitting = true;
        stopBackend();
        dialog.showErrorBox("Kairos", error.message);
        app.quit();
    });
