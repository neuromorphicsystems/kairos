export const DEVICE_TYPES = [
    "inivation_davis346",
    "inivation_dvxplorer",
    "prophesee_evk1_gen4",
    "prophesee_evk3_hd",
    "prophesee_evk4",
    "centuryarks_vga",
    "lucid_triton",
] as const;

export type DeviceType = (typeof DEVICE_TYPES)[number];

export interface Configuration {
    type: DeviceType;
    configuration: { [key: string]: any };
}

export interface Bounds {
    minimum: number;
    maximum: number;
}

export interface BiasesBounds {
    type: DeviceType;
    biases_bounds: { [key: string]: Bounds };
}

export interface IntegerParameter {
    type: "integer";
    name: string;
    description: string;
    value: number;
    minimum: number;
    maximum: number;
    default: number;
    update: (newValue: number) => void;
}

export interface BooleanParameter {
    type: "boolean";
    name: string;
    description: string;
    value: boolean;
    default: boolean;
    update: (newValue: boolean) => void;
}

export const GROUP_DESCRIPTIONS: { [key: string]: string } = {
    Biases: "Analog settings of the pixel circuits, which control contrast sensitivity, bandwidth, and refractory period. Hover over a bias for details. Bold names mark values that differ from the default. Some cameras (Prophesee EVK4 and IDS) express biases as offsets from the sensor's factory calibration, so 0 is the factory value.",
    "Region of interest":
        "Restricts the sensor output to a rectangle. Pixels outside the region do not produce events.",
};

const BIAS_DESCRIPTIONS: { [key: string]: string } = {
    pr: "<strong>Photoreceptor.</strong> <em>Increasing</em> the value <em>increases</em> the speed with which the first stage responds to changes at the cost of a higher power consumption. In low-light conditions, the response speed is dictated by the scene illuminance.",
    fo: "<strong>Low pass filter.</strong> <em>Increasing</em> the value <em>increases</em> the bandwidth, allowing for the detection of quicker fluctuations with lower latency but at the cost of letting more flicker noise through.",
    fo_p: "<strong>Low pass filter (p branch).</strong> <em>Increasing</em> the value <em>increases</em> the bandwidth, allowing for the detection of quicker fluctuations with lower latency but at the cost of letting more flicker noise through.",
    fo_n: "<strong>Low pass filter (n branch).</strong> <em>Increasing</em> the value <em>increases</em> the bandwidth, allowing for the detection of quicker fluctuations with lower latency but at the cost of letting more flicker noise through.",
    hpf: "<strong>High pass filter.</strong> <em>Increasing</em> the value <em>decreases</em> the bandwidth, which reduces background noise but discards slow illumination changes.",
    diff_on:
        "<strong>Contrast threshold for ON events.</strong> <em>Increasing</em> the value <em>increases</em> the threshold and thus reduces sensitivity.",
    diff: "<strong>Second stage amplifier.</strong> <em>Increasing</em> the value <em>increases</em> the speed with which the second stage responds to changes.",
    diff_off:
        "<strong>Contrast threshold for OFF events.</strong> <em>Increasing</em> the value <em>increases</em> the threshold and thus reduces sensitivity.",
    inv: "<strong>Inverter.</strong> Not documented.",
    refr: "<strong>Refractory period.</strong> <em>Increasing</em> the value <em>decreases</em> the refractory period (pixels can spike again more quickly).",
    reqpuy: "<strong>Y request pull-up</strong>. Impacts the arbiter's behavior.",
    reqpux: "<strong>X request pull-up</strong>. Impacts the arbiter's behavior.",
    sendreqpdy:
        "<strong>Send request pull-up</strong>. Impacts the arbiter's behavior.",
    blk: "<strong>Blanking</strong>. Not documented.",
    unknown_1: "<strong>Unknown 1</strong>. Not documented.",
    unknown_2: "<strong>Unknown 2</strong>. Not documented.",
};

// The bias list, its bounds and its defaults all come from the device at runtime
// (the driver reads the bounds off the sensor when it opens it, and they differ
// from one unit to the next), so nothing here is hardcoded per camera model.
function biases(
    configuration: Configuration,
    biasesBounds: BiasesBounds,
    defaultConfiguration: Configuration,
): IntegerParameter[] {
    const values = configuration.configuration.biases;
    const defaults = defaultConfiguration.configuration.biases;
    return Object.entries(biasesBounds.biases_bounds).map(([name, bounds]) => ({
        type: "integer",
        name,
        description: BIAS_DESCRIPTIONS[name] ?? "Not documented.",
        value: values[name],
        minimum: bounds.minimum,
        maximum: bounds.maximum,
        default: defaults[name],
        update: (newValue: number) => {
            values[name] = newValue;
        },
    }));
}

export function groupsAndParameters(
    configuration: Configuration,
    biasesBounds: BiasesBounds,
    defaultConfiguration: Configuration,
): [string, (IntegerParameter | BooleanParameter)[]][] {
    switch (configuration.type) {
        case "inivation_davis346":
        case "inivation_dvxplorer":
            return [];
        case "prophesee_evk1_gen4":
        case "prophesee_evk3_hd":
        case "centuryarks_vga":
        case "lucid_triton":
            return [
                [
                    "Biases",
                    biases(configuration, biasesBounds, defaultConfiguration),
                ],
            ];
        case "prophesee_evk4":
            return [
                [
                    "Biases",
                    biases(configuration, biasesBounds, defaultConfiguration),
                ],
                [
                    "Region of interest",
                    [
                        {
                            type: "integer",
                            name: "x",
                            description:
                                "Horizontal starting position (from the left) of the region of interest (pixels outside of the ROI are disabled).",
                            value: 0,
                            minimum: 0,
                            maximum: 1279,
                            default: 0,
                            update: (newValue: number) => {},
                        },
                        {
                            type: "integer",
                            name: "y",
                            description:
                                "Vertical starting position (from the top) of the region of interest (pixels outside of the ROI are disabled).",
                            value: 0,
                            minimum: 0,
                            maximum: 719,
                            default: 0,
                            update: (newValue: number) => {},
                        },
                        {
                            type: "integer",
                            name: "width",
                            description:
                                "Horizontal size of the region of interest (pixels outside of the ROI are disabled).",
                            value: 1280,
                            minimum: 1,
                            maximum: 1280,
                            default: 1280,
                            update: (newValue: number) => {},
                        },
                        {
                            type: "integer",
                            name: "height",
                            description:
                                "Vertical size of the region of interest (pixels outside of the ROI are disabled).",
                            value: 720,
                            minimum: 1,
                            maximum: 720,
                            default: 720,
                            update: (newValue: number) => {},
                        },
                    ],
                ],
            ];
        default:
            throw new Error(
                `unsupported configuration type ${configuration.type}`,
            );
    }
}
