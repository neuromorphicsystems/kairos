import type { Layout } from "./constants";
import type { BiasesBounds, Configuration } from "./deviceConfiguration";

import * as utilities from "./utilities";
import * as constants from "./constants";

interface Evt3Stream {
    type: "Evt3";
    width: number;
    height: number;
}

interface SamplesStream {
    type: "Samples";
    illuminance: boolean;
    temperature: boolean;
}

export type Stream = Evt3Stream | SamplesStream;

export interface Lookback {
    enabled: boolean;
    maximum_duration_us: number;
    maximum_size_bytes: number;
}

export interface Autostop {
    enabled: boolean;
    duration_us: number;
}

export interface Autotrigger {
    enabled: boolean;
    short_sliding_window: number;
    long_sliding_window: number;
    threshold: number;
}

export interface Device {
    id: number;
    name: string;
    serial: string;
    connection: string;
    location: string;
    streams: Stream[];
    configuration: Configuration;
    default_configuration: Configuration;
    biases_bounds: BiasesBounds;
    lookback: Lookback;
    autostop: Autostop;
    autotrigger: Autotrigger;
    trigger_others: boolean;
}

interface SharedState {
    data_directory: string;
    preferences_directory: string;
    disk_available_and_total_space: [number, number] | null;
    devices: Device[];
    errors: string[];
}

export interface EventDisplayProperties {
    type: "EventDisplayProperties";
    colormapIndex: number;
    style: number;
    tau: number;
    timestamp: boolean;
    reticle: boolean;
    width: number;
    height: number;
    targetX: number;
    targetY: number;
    scale: number;
}

export function defaultEventDisplayProperties(): EventDisplayProperties {
    return {
        type: "EventDisplayProperties",
        colormapIndex: 0,
        style: 0,
        tau: 200000.0,
        timestamp: false,
        reticle: false,
        width: 1280,
        height: 720,
        targetX: 0.5,
        targetY: 0.5,
        scale: 1,
    };
}

export interface SampleDisplayProperties {
    type: "SampleDisplayProperties";
    orientation: "Auto" | "Row" | "Column";
    namesAndRangesIndices: [string, number][];
    hash: number;
}

export function defaultNamesAndRanges(stream: Stream): [string, number][] {
    if (stream == null) {
        return [];
    }
    switch (stream.type) {
        case "Samples": {
            const namesAndRanges: [string, number][] = [["Event rate", 3]];
            if (stream.illuminance) {
                namesAndRanges.push(["Illuminance", 3]);
            }
            if (stream.temperature) {
                namesAndRanges.push(["Temperature", 0]);
            }
            namesAndRanges.push(["External events", 0], ["Autotrigger", 0]);
            return namesAndRanges;
        }
        default:
            throw new Error(
                `unsupported stream type ${stream.type} in defaultNamesAndRanges`,
            );
    }
}

export function defaultSampleDisplayProperties(
    stream: Stream,
): SampleDisplayProperties {
    return {
        type: "SampleDisplayProperties",
        orientation: "Auto",
        namesAndRangesIndices: defaultNamesAndRanges(stream),
        hash: utilities.nextUnique(),
    };
}

export interface DisplaySource {
    serial: string;
    streamIndex: number;
}

export interface Display {
    source: DisplaySource | null;
    target: {
        deviceId: number;
        streamIndex: number;
    } | null;
    properties: EventDisplayProperties | SampleDisplayProperties;
}

interface LocalState {
    connectionStatus: constants.ConnectionStatus;
    layout: Layout;
    layoutToPosition: { [key in Layout]: number[] };
    deviceIndex: number | null;
    devicePaneOpen: boolean;
    displayPaneOpen: boolean;
    displays: [Display, Display, Display, Display];
    nextErrorIndex: number;
}

export function defaultLayoutToPosition(): { [key in Layout]: number[] } {
    return {
        full: [],
        h: [0.75],
        hv1: [0.5, 0.5],
        hv2: [0.5, 0.5],
        v: [0.5],
        vh1: [0.5, 0.5],
        vh2: [0.5, 0.5],
        hv1v2: [0.5, 0.5, 0.5],
        vh1h2: [0.5, 0.5, 0.5],
    };
}

export function defaultDisplays(): [Display, Display, Display, Display] {
    return [
        {
            source: null,
            target: null,
            properties: defaultEventDisplayProperties(),
        },
        {
            source: null,
            target: null,
            properties: defaultSampleDisplayProperties(null),
        },
        null,
        null,
    ];
}

export interface RecordState {
    lookback: {
        duration_us: bigint;
        size_bytes: bigint;
    } | null;
    recording: {
        name: string;
        duration_us: bigint;
        size_bytes: bigint;
    } | null;
}

type RecordingState =
    | {
          type: "Ongoing";
      }
    | {
          type: "Incomplete";
          size_bytes: number;
      }
    | {
          type: "Complete";
          size_bytes: number;
          zip: boolean;
      }
    | {
          type: "Queued";
          size_bytes: number;
          zip: boolean;
      }
    | {
          type: "Converting";
          size_bytes: number;
          zip: boolean;
      };

export interface Recording {
    name: string;
    state: RecordingState;
}

interface SharedRecordingsState {
    data_directory: string;
    recordings: Recording[];
}

interface AppState {
    shared: SharedState;
    sharedRecordings: SharedRecordingsState;
    local: LocalState;
    deviceIdToRecordState: { [key: number]: RecordState };
}

const appState: AppState = $state({
    shared: {
        data_directory: "",
        preferences_directory: "",
        disk_available_and_total_space: null,
        devices: [],
        errors: [],
    },
    sharedRecordings: {
        data_directory: "",
        recordings: [],
    },
    local: {
        connectionStatus: "connecting",
        layout: "h",
        layoutToPosition: defaultLayoutToPosition(),
        deviceIndex: null,
        devicePaneOpen: false,
        displayPaneOpen: false,
        displays: defaultDisplays(),
        nextErrorIndex: 0,
    },
    deviceIdToRecordState: {},
});

export function attachDisplays() {
    const devices = appState.shared.devices;
    for (const display of appState.local.displays) {
        if (display == null) {
            continue;
        }
        const type =
            display.properties.type === "EventDisplayProperties"
                ? "Evt3"
                : "Samples";
        const matches = (device: Device, streamIndex: number) =>
            device.streams[streamIndex]?.type === type;
        const preferred =
            display.source == null
                ? null
                : devices.find(
                      device =>
                          device.serial === display.source.serial &&
                          matches(device, display.source.streamIndex),
                  );
        let target = display.target;
        if (preferred != null) {
            target = {
                deviceId: preferred.id,
                streamIndex: display.source.streamIndex,
            };
        } else if (
            target == null ||
            !devices.some(
                device =>
                    device.id === target.deviceId &&
                    matches(device, target.streamIndex),
            )
        ) {
            const device = devices.find(device =>
                device.streams.some(stream => stream.type === type),
            );
            target =
                device == null
                    ? null
                    : {
                          deviceId: device.id,
                          streamIndex: device.streams.findIndex(
                              stream => stream.type === type,
                          ),
                      };
        }
        if (
            target?.deviceId !== display.target?.deviceId ||
            target?.streamIndex !== display.target?.streamIndex
        ) {
            display.target = target;
        }
        if (
            target != null &&
            display.properties.type === "SampleDisplayProperties"
        ) {
            const previous = display.properties.namesAndRangesIndices;
            const namesAndRangesIndices = defaultNamesAndRanges(
                devices.find(device => device.id === target.deviceId).streams[
                    target.streamIndex
                ],
            ).map(([name, rangeIndex]): [string, number] => [
                name,
                previous.find(([previousName]) => previousName === name)?.[1] ??
                    rangeIndex,
            ]);
            if (
                JSON.stringify(namesAndRangesIndices) !==
                JSON.stringify(previous)
            ) {
                display.properties.namesAndRangesIndices =
                    namesAndRangesIndices;
                display.properties.hash = utilities.nextUnique();
            }
        }
    }
}

export default appState;
