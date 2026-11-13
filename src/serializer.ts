import type {
  Simfile,
  SimfileChart,
  SimfileConversionResult,
  SimfileField,
  SimfileFormat,
} from "./types.js";
import { getFieldValue, parseSimfile } from "./parser.js";

function writeTag(field: SimfileField): string {
  const value = field.value.replace(/;/g, "\\;");
  return `#${field.name.toUpperCase()}:${value};`;
}

function formatMeasures(measures: readonly (readonly string[])[]): string {
  return measures.map((measure) => measure.join("\n")).join("\n,\n");
}

function escapeLegacyHeader(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/;/g, "\\;");
}

function writeSm(simfile: Simfile): string {
  const output = simfile.songFields.map(writeTag);
  for (const chart of simfile.charts) {
    const header = [
      chart.stepType,
      chart.description,
      chart.difficulty,
      chart.meter,
      chart.radarValues,
    ]
      .map(escapeLegacyHeader)
      .join(":");
    const measures = formatMeasures(chart.notes);
    output.push(`#NOTES:${header}:\n${measures}\n;`);
  }
  return output.join("\n");
}

function getSscChartFields(chart: SimfileChart): SimfileField[] {
  const fields: SimfileField[] = [];
  const knownFields: [string, string][] = [
    ["CHARTNAME", chart.chartName],
    ["STEPSTYPE", chart.stepType],
    ["DESCRIPTION", chart.description],
    ["CHARTSTYLE", chart.chartStyle],
    ["DIFFICULTY", chart.difficulty],
    ["METER", chart.meter],
    ["RADARVALUES", chart.radarValues],
    ["CREDIT", chart.credit],
    ["DISPLAYBPM", chart.displayBpm],
  ];
  for (const [name, value] of knownFields) {
    if (value.length > 0) {
      fields.push({ name, value });
    }
  }
  fields.push(...chart.extraFields);
  return fields;
}

function writeSsc(simfile: Simfile): string {
  const output: string[] = [];
  if (getFieldValue(simfile.songFields, "VERSION") === undefined) {
    output.push("#VERSION:0.83;");
  }
  output.push(
    ...simfile.songFields
      .filter((field) => field.name !== "NOTEDATA")
      .map(writeTag),
  );

  for (const chart of simfile.charts) {
    output.push("#NOTEDATA:;");
    output.push(...getSscChartFields(chart).map(writeTag));
    output.push(`#NOTES:\n${formatMeasures(chart.notes)}\n;`);
  }
  return output.join("\n");
}

function getSmWarnings(simfile: Simfile): string[] {
  const warnings: string[] = [];
  for (const [index, chart] of simfile.charts.entries()) {
    const unrepresented = [
      chart.chartName ? "CHARTNAME" : "",
      chart.chartStyle ? "CHARTSTYLE" : "",
      chart.credit ? "CREDIT" : "",
      chart.displayBpm ? "DISPLAYBPM" : "",
      ...chart.extraFields.map((field) => field.name),
    ].filter((field) => field.length > 0);
    if (unrepresented.length > 0) {
      warnings.push(
        `Chart ${index + 1} fields not represented in .sm: ${unrepresented.join(", ")}`,
      );
    }
  }
  return warnings;
}

/** Serialize a loaded simfile as .sm or .ssc text. */
export function serializeSimfile(
  simfile: Simfile,
  outputFormat: SimfileFormat,
): SimfileConversionResult {
  if (outputFormat !== "sm" && outputFormat !== "ssc") {
    throw new Error(`Unsupported simfile format: ${String(outputFormat)}.`);
  }
  if (outputFormat === "sm") {
    return {
      text: writeSm(simfile),
      simfile,
      warnings: getSmWarnings(simfile),
    };
  }
  return { text: writeSsc(simfile), simfile, warnings: [] };
}

/** Parse and convert simfile text from one supported format to another. */
export function convertSimfile(
  source: string,
  sourceFormat: SimfileFormat,
  outputFormat: SimfileFormat,
): SimfileConversionResult {
  const simfile = parseSimfile(source, sourceFormat);
  return serializeSimfile(simfile, outputFormat);
}
