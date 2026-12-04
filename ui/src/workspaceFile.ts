import type {
    Autostop,
    Autotrigger,
    Device,
    Display,
    DisplaySource,
    EventDisplayProperties,
    Lookback,
    SampleDisplayProperties,
} from "./appState.svelte";
import type { Layout } from "./constants";
import type { Configuration } from "./deviceConfiguration";

import { toast } from "svelte-sonner";

import * as constants from "./constants";
import * as utilities from "./utilities";
import appState, {
    attachDisplays,
    defaultDisplays,
    defaultEventDisplayProperties,
    defaultLayoutToPosition,
} from "./appState.svelte";
import { namedColormaps } from "./colormaps";
import { DEVICE_TYPES } from "./deviceConfiguration";

const FORMAT = "kairos-workspace";
const VERSION = 1;

const LAYOUT_TO_DISPLAYS_COUNT: { [key in Layout]: number } = {
    full: 1,
    h: 2,
    v: 2,
    hv1: 3,
    hv2: 3,
    vh1: 3,
    vh2: 3,
    hv1v2: 4,
    vh1h2: 4,
};

export interface CameraSettings {
    configuration: Configuration;
    lookback: Lookback;
    autostop: Autostop;
    autotrigger: Autotrigger;
    trigger_others: boolean;
}

export const rememberedCameras: Map<string, CameraSettings> = new Map();

export function serializeWorkspace(): string {
    for (const device of appState.shared.devices) {
        rememberedCameras.set(
            device.serial,
            JSON.parse(
                JSON.stringify({
                    configuration: device.configuration,
                    lookback: device.lookback,
                    autostop: device.autostop,
                    autotrigger: device.autotrigger,
                    trigger_others: device.trigger_others,
                }),
            ),
        );
    }
    return JSON.stringify(
        {
            format: FORMAT,
            version: VERSION,
            data_directory: appState.shared.data_directory,
            layout: appState.local.layout,
            layout_to_position: appState.local.layoutToPosition,
            displays: appState.local.displays.map(display => {
                if (display == null) {
                    return null;
                }
                const device = appState.shared.devices.find(
                    device => device.id === display.target?.deviceId,
                );
                return {
                    source:
                        display.source != null
                            ? {
                                  serial: display.source.serial,
                                  stream_index: display.source.streamIndex,
                              }
                            : device == null
                              ? null
                              : {
                                    serial: device.serial,
                                    stream_index: display.target.streamIndex,
                                },
                    properties:
                        display.properties.type === "EventDisplayProperties"
                            ? {
                                  type: display.properties.type,
                                  colormap_index:
                                      display.properties.colormapIndex,
                                  style: display.properties.style,
                                  tau: display.properties.tau,
                                  timestamp: display.properties.timestamp,
                                  reticle: display.properties.reticle,
                                  target_x: display.properties.targetX,
                                  target_y: display.properties.targetY,
                                  scale: display.properties.scale,
                              }
                            : {
                                  type: display.properties.type,
                                  orientation: display.properties.orientation,
                                  names_and_ranges_indices:
                                      display.properties.namesAndRangesIndices,
                              },
                };
            }),
            cameras: Object.fromEntries(rememberedCameras),
        },
        null,
        4,
    );
}

function fail(path: string, expected: string): never {
    throw new Error(`${path} must be ${expected}`);
}

function object(value: any, path: string): { [key: string]: any } {
    if (value == null || typeof value !== "object" || Array.isArray(value)) {
        fail(path, "an object");
    }
    return value;
}

function array(value: any, path: string, length: number | null): any[] {
    if (!Array.isArray(value) || (length != null && value.length !== length)) {
        fail(path, length == null ? "a list" : `a list of ${length} items`);
    }
    return value;
}

function number(
    value: any,
    path: string,
    minimum: number,
    maximum: number,
    integer: boolean,
): number {
    if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        (integer && !Number.isInteger(value)) ||
        value < minimum ||
        value > maximum
    ) {
        fail(
            path,
            `${integer ? "an integer" : "a number"} in [${minimum}, ${maximum}]`,
        );
    }
    return value;
}

function boolean(value: any, path: string): boolean {
    if (typeof value !== "boolean") {
        fail(path, "true or false");
    }
    return value;
}

function oneOf<Choice>(value: any, path: string, choices: Choice[]): Choice {
    if (!choices.includes(value)) {
        fail(path, `one of ${choices.map(choice => `"${choice}"`).join(", ")}`);
    }
    return value;
}

function parseSource(value: any, path: string): DisplaySource | null {
    if (value === null) {
        return null;
    }
    const source = object(value, path);
    if (typeof source.serial !== "string" || source.serial.length === 0) {
        fail(`${path}.serial`, "a non-empty string");
    }
    return {
        serial: source.serial,
        streamIndex: number(
            source.stream_index,
            `${path}.stream_index`,
            0,
            255,
            true,
        ),
    };
}

function parseProperties(
    value: any,
    path: string,
): EventDisplayProperties | SampleDisplayProperties {
    const properties = object(value, path);
    if (
        oneOf(properties.type, `${path}.type`, [
            "EventDisplayProperties",
            "SampleDisplayProperties",
        ]) === "EventDisplayProperties"
    ) {
        return {
            ...defaultEventDisplayProperties(),
            colormapIndex: number(
                properties.colormap_index,
                `${path}.colormap_index`,
                0,
                namedColormaps.length - 1,
                true,
            ),
            style: number(properties.style, `${path}.style`, 0, 2, true),
            tau: number(
                properties.tau,
                `${path}.tau`,
                1,
                constants.MAXIMUM_F32_VALUE,
                false,
            ),
            timestamp: boolean(properties.timestamp, `${path}.timestamp`),
            reticle: boolean(properties.reticle, `${path}.reticle`),
            targetX: number(
                properties.target_x,
                `${path}.target_x`,
                -1e6,
                1e6,
                false,
            ),
            targetY: number(
                properties.target_y,
                `${path}.target_y`,
                -1e6,
                1e6,
                false,
            ),
            scale: number(
                properties.scale,
                `${path}.scale`,
                1,
                constants.MAXIMUM_SCALE,
                false,
            ),
        };
    }
    return {
        type: "SampleDisplayProperties",
        orientation: oneOf(properties.orientation, `${path}.orientation`, [
            "Auto",
            "Row",
            "Column",
        ]),
        namesAndRangesIndices: array(
            properties.names_and_ranges_indices,
            `${path}.names_and_ranges_indices`,
            null,
        ).map((nameAndRangeIndex, index) => {
            const itemPath = `${path}.names_and_ranges_indices[${index}]`;
            const [name, rangeIndex] = array(nameAndRangeIndex, itemPath, 2);
            if (typeof name !== "string") {
                fail(`${itemPath}[0]`, "a string");
            }
            return [
                name,
                number(
                    rangeIndex,
                    `${itemPath}[1]`,
                    0,
                    constants.CHART_RANGES.length - 1,
                    true,
                ),
            ] as [string, number];
        }),
        hash: utilities.nextUnique(),
    };
}

function parseCamera(value: any, path: string): CameraSettings {
    const camera = object(value, path);
    const configuration = object(camera.configuration, `${path}.configuration`);
    oneOf(configuration.type, `${path}.configuration.type`, [...DEVICE_TYPES]);
    object(configuration.configuration, `${path}.configuration.configuration`);
    const lookback = object(camera.lookback, `${path}.lookback`);
    const autostop = object(camera.autostop, `${path}.autostop`);
    const autotrigger = object(camera.autotrigger, `${path}.autotrigger`);
    return {
        configuration: configuration as Configuration,
        lookback: {
            enabled: boolean(lookback.enabled, `${path}.lookback.enabled`),
            maximum_duration_us: number(
                lookback.maximum_duration_us,
                `${path}.lookback.maximum_duration_us`,
                50000,
                200000000,
                true,
            ),
            maximum_size_bytes: number(
                lookback.maximum_size_bytes,
                `${path}.lookback.maximum_size_bytes`,
                256000000,
                16384000000,
                true,
            ),
        },
        autostop: {
            enabled: boolean(autostop.enabled, `${path}.autostop.enabled`),
            duration_us: number(
                autostop.duration_us,
                `${path}.autostop.duration_us`,
                50000,
                200000000,
                true,
            ),
        },
        autotrigger: {
            enabled: boolean(
                autotrigger.enabled,
                `${path}.autotrigger.enabled`,
            ),
            short_sliding_window: number(
                autotrigger.short_sliding_window,
                `${path}.autotrigger.short_sliding_window`,
                1,
                constants.AUTOTRIGGER_MAXIMUM_WINDOW_SIZE,
                true,
            ),
            long_sliding_window: number(
                autotrigger.long_sliding_window,
                `${path}.autotrigger.long_sliding_window`,
                1,
                constants.AUTOTRIGGER_MAXIMUM_WINDOW_SIZE,
                true,
            ),
            threshold: number(
                autotrigger.threshold,
                `${path}.autotrigger.threshold`,
                1,
                1000,
                false,
            ),
        },
        trigger_others: boolean(
            camera.trigger_others,
            `${path}.trigger_others`,
        ),
    };
}

function shapeError(value: any, template: any, path: string): string | null {
    if (value === null || template === null) {
        return null;
    }
    if (Array.isArray(template)) {
        if (!Array.isArray(value) || value.length !== template.length) {
            return `${path} must be a list of ${template.length} items`;
        }
        for (let index = 0; index < template.length; ++index) {
            const error = shapeError(
                value[index],
                template[index],
                `${path}[${index}]`,
            );
            if (error != null) {
                return error;
            }
        }
        return null;
    }
    if (typeof template === "object") {
        if (typeof value !== "object" || Array.isArray(value)) {
            return `${path} must be an object`;
        }
        const unknown = Object.keys(value).find(key => !(key in template));
        if (unknown != null) {
            return `${path}.${unknown} is not a setting of this camera`;
        }
        for (const key of Object.keys(template)) {
            const error = shapeError(
                value[key],
                template[key],
                `${path}.${key}`,
            );
            if (error != null) {
                return error;
            }
        }
        return null;
    }
    return typeof value === typeof template
        ? null
        : `${path} must be a ${typeof template}`;
}

export function configurationError(
    configuration: Configuration,
    device: Device,
): string | null {
    if (configuration.type !== device.configuration.type) {
        return `the saved configuration is for a ${configuration.type} camera, not a ${device.configuration.type}`;
    }
    const error = shapeError(
        configuration.configuration,
        device.configuration.configuration,
        "configuration",
    );
    if (error != null) {
        return error;
    }
    for (const [name, bounds] of Object.entries(
        device.biases_bounds.biases_bounds,
    )) {
        const value = configuration.configuration.biases?.[name];
        if (value < bounds.minimum || value > bounds.maximum) {
            return `configuration.biases.${name} must be in [${bounds.minimum}, ${bounds.maximum}]`;
        }
    }
    return null;
}

export function loadWorkspace(text: string): string | null {
    let json: any;
    try {
        json = JSON.parse(text);
    } catch (error) {
        throw new Error(`the file is not valid JSON (${error.message})`);
    }
    const workspace = object(json, "the workspace");
    if (workspace.format !== FORMAT) {
        throw new Error("the file is not a Kairos workspace");
    }
    const version = number(
        workspace.version,
        "version",
        1,
        Number.MAX_SAFE_INTEGER,
        true,
    );
    if (version !== VERSION) {
        throw new Error(
            `workspace version ${version} is not supported (this version of Kairos reads version ${VERSION})`,
        );
    }
    if (!["undefined", "string"].includes(typeof workspace.data_directory)) {
        fail("data_directory", "a string");
    }
    const layout = oneOf(
        workspace.layout,
        "layout",
        Object.keys(LAYOUT_TO_DISPLAYS_COUNT) as Layout[],
    );
    const layoutToPosition = defaultLayoutToPosition();
    const positions = object(
        workspace.layout_to_position,
        "layout_to_position",
    );
    for (const key of Object.keys(layoutToPosition) as Layout[]) {
        layoutToPosition[key] = array(
            positions[key],
            `layout_to_position.${key}`,
            layoutToPosition[key].length,
        ).map((position, index) =>
            number(
                position,
                `layout_to_position.${key}[${index}]`,
                0.1,
                0.9,
                false,
            ),
        );
    }
    const displays = array(workspace.displays, "displays", 4).map(
        (value, index): Display => {
            if (value === null) {
                if (index < LAYOUT_TO_DISPLAYS_COUNT[layout]) {
                    throw new Error(
                        `displays[${index}] is required by layout "${layout}"`,
                    );
                }
                return null;
            }
            const display = object(value, `displays[${index}]`);
            return {
                source: parseSource(
                    display.source,
                    `displays[${index}].source`,
                ),
                target: null,
                properties: parseProperties(
                    display.properties,
                    `displays[${index}].properties`,
                ),
            };
        },
    ) as [Display, Display, Display, Display];
    const cameras = Object.entries(object(workspace.cameras, "cameras")).map(
        ([serial, camera]): [string, CameraSettings] => [
            serial,
            parseCamera(camera, `cameras["${serial}"]`),
        ],
    );
    for (const [serial, camera] of cameras) {
        rememberedCameras.set(serial, camera);
    }
    appState.local.layout = layout;
    appState.local.layoutToPosition = layoutToPosition;
    appState.local.displays = displays;
    attachDisplays();
    return workspace.data_directory || null;
}

export function resetWorkspace() {
    rememberedCameras.clear();
    appState.local.layout = "h";
    appState.local.layoutToPosition = defaultLayoutToPosition();
    appState.local.displays = defaultDisplays();
    attachDisplays();
}

export async function saveWorkspace() {
    const text = serializeWorkspace();
    try {
        if ("showSaveFilePicker" in window) {
            const handle = await (window as any).showSaveFilePicker({
                suggestedName: "kairos-workspace.json",
                types: [
                    {
                        description: "Kairos workspace",
                        accept: { "application/json": [".json"] },
                    },
                ],
            });
            const writable = await handle.createWritable();
            await writable.write(text);
            await writable.close();
        } else {
            const url = URL.createObjectURL(
                new Blob([text], { type: "application/json" }),
            );
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = "kairos-workspace.json";
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
    } catch (error) {
        if (error.name !== "AbortError") {
            toast.error(`Saving the workspace failed: ${error.message}`, {
                duration: Number.POSITIVE_INFINITY,
            });
        }
    }
}
