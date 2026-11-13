import type {
  Simfile,
  SimfileChart,
  SimfileField,
  SimfileFormat,
} from "./types.js";

interface ParsedTag {
  name: string;
  value: string;
  line: number;
}

/** Error raised when simfile text is malformed or its format is unsupported. */
export class SimfileFormatError extends Error {
  /** Create a format error with a useful source location when available. */
  public constructor(message: string) {
    super(message);
    this.name = "SimfileFormatError";
  }
}

function skipLine(text: string, index: number, line: number): [number, number] {
  const end = text.indexOf("\n", index);
  if (end === -1) {
    return [text.length, line];
  }
  return [end + 1, line + 1];
}

function isDecorationLine(text: string): boolean {
  const decoration = text.trim();
  return decoration.length >= 3 && /^[-=*_]+$/.test(decoration);
}

function isStandaloneUrl(text: string): boolean {
  return /^[a-z][a-z0-9+.-]*:\/\/\S+$/i.test(text.trim());
}

function scanTags(source: string): ParsedTag[] {
  const text = source;
  const tags: ParsedTag[] = [];
  let index = 0;
  let line = 1;

  while (index < text.length) {
    while (index < text.length && /\s/.test(text[index] ?? "")) {
      if (text[index] === "\n") {
        line += 1;
      }
      index += 1;
    }

    if (index >= text.length) {
      break;
    }
    if (text[index] === "\uFEFF") {
      index += 1;
      continue;
    }
    if (text.startsWith("//", index)) {
      [index, line] = skipLine(text, index, line);
      continue;
    }
    if (text[index] === ";") {
      index += 1;
      continue;
    }

    const lineEnd = text.indexOf("\n", index);
    const currentLine = text.slice(index, lineEnd === -1 ? text.length : lineEnd);
    if (isDecorationLine(currentLine) || isStandaloneUrl(currentLine)) {
      [index, line] = skipLine(text, index, line);
      continue;
    }
    if (text[index] !== "#") {
      throw new SimfileFormatError(
        `Expected a tag or comment at line ${line}, got ${JSON.stringify(text[index])}.`,
      );
    }

    const tagLine = line;
    index += 1;
    const nameStart = index;
    while (
      index < text.length &&
      ![":", ";", "\r", "\n"].includes(text[index] ?? "")
    ) {
      index += 1;
    }
    const name = text.slice(nameStart, index).trim().toUpperCase();
    if (name.length === 0 || index >= text.length || /[\r\n]/.test(text[index] ?? "")) {
      throw new SimfileFormatError(`Malformed tag at line ${tagLine}.`);
    }

    if (text[index] === ";") {
      tags.push({ name, value: "", line: tagLine });
      index += 1;
      continue;
    }

    index += 1;
    const value: string[] = [];
    let terminated = false;
    while (index < text.length) {
      const previous = index === 0 ? "" : text[index - 1] ?? "";
      if (
        text.startsWith("//", index) &&
        (index === 0 || /\s/.test(previous))
      ) {
        [index, line] = skipLine(text, index, line);
        value.push("\n");
        continue;
      }

      const character = text[index] ?? "";
      if (character === "\\" && text[index + 1] === ";") {
        value.push(";");
        index += 2;
        continue;
      }
      if (character === ";") {
        index += 1;
        terminated = true;
        break;
      }

      value.push(character);
      if (character === "\n") {
        line += 1;
      }
      index += 1;
    }

    if (!terminated) {
      throw new SimfileFormatError(
        `Tag #${name} opened at line ${tagLine} has no terminating semicolon.`,
      );
    }
    tags.push({ name, value: value.join(""), line: tagLine });
  }

  return tags;
}

function splitEscaped(
  value: string,
  separator: string,
  maxSplits = Number.POSITIVE_INFINITY,
): string[] {
  const parts: string[] = [];
  let current = "";
  let index = 0;
  let splitCount = 0;

  while (index < value.length) {
    const character = value[index] ?? "";
    const next = value[index + 1] ?? "";
    if (character === "\\" && (next === separator || next === "\\")) {
      current += next;
      index += 2;
      continue;
    }
    if (character === separator && splitCount < maxSplits) {
      parts.push(current);
      current = "";
      splitCount += 1;
    } else {
      current += character;
    }
    index += 1;
  }

  parts.push(current);
  return parts;
}

function parseMeasures(value: string): string[][] {
  return value
    .split(",")
    .map((measure) =>
      measure
        .split(/\r?\n/)
        .map((row) => row.trim())
        .filter((row) => row.length > 0),
    )
    .filter((measure) => measure.length > 0);
}

function createChart(): SimfileChart {
  return {
    stepType: "",
    description: "",
    difficulty: "",
    meter: "",
    radarValues: "",
    chartName: "",
    chartStyle: "",
    credit: "",
    displayBpm: "",
    extraFields: [],
    notes: [],
  };
}

function parseLegacyNotes(tag: ParsedTag): SimfileChart {
  const parts = splitEscaped(tag.value, ":", 5);
  if (parts.length !== 6) {
    throw new SimfileFormatError(
      `Expected six colon-separated values in #NOTES at line ${tag.line}.`,
    );
  }

  const chart = createChart();
  chart.stepType = (parts[0] ?? "").trim();
  chart.description = (parts[1] ?? "").trim();
  chart.difficulty = (parts[2] ?? "").trim();
  chart.meter = (parts[3] ?? "").trim();
  chart.radarValues = (parts[4] ?? "").trim();
  chart.notes = parseMeasures(parts[5] ?? "");
  return chart;
}

function setChartField(chart: SimfileChart, tag: ParsedTag): void {
  const value = tag.value.trim();
  switch (tag.name) {
    case "STEPSTYPE":
      chart.stepType = value;
      break;
    case "DESCRIPTION":
      chart.description = value;
      break;
    case "DIFFICULTY":
      chart.difficulty = value;
      break;
    case "METER":
      chart.meter = value;
      break;
    case "RADARVALUES":
      chart.radarValues = value;
      break;
    case "CHARTNAME":
      chart.chartName = value;
      break;
    case "CHARTSTYLE":
      chart.chartStyle = value;
      break;
    case "CREDIT":
      chart.credit = value;
      break;
    case "DISPLAYBPM":
      chart.displayBpm = value;
      break;
    default:
      chart.extraFields.push({ name: tag.name, value });
  }
}

function addLegacyChartIfNeeded(
  simfile: Simfile,
  tag: ParsedTag,
): boolean {
  if (tag.name !== "NOTES") {
    return false;
  }
  simfile.charts.push(parseLegacyNotes(tag));
  return true;
}

function createSimfile(sourceFormat: SimfileFormat): Simfile {
  return { sourceFormat, songFields: [], charts: [] };
}

/** Parse .sm or .ssc text into an editable simfile model. */
export function parseSimfile(
  source: string,
  format: SimfileFormat,
): Simfile {
  if (format !== "sm" && format !== "ssc") {
    throw new SimfileFormatError(`Unsupported simfile format: ${String(format)}.`);
  }

  const simfile = createSimfile(format);
  const tags = scanTags(source);
  if (format === "sm") {
    for (const tag of tags) {
      if (!addLegacyChartIfNeeded(simfile, tag)) {
        simfile.songFields.push({ name: tag.name, value: tag.value.trim() });
      }
    }
    return simfile;
  }

  let currentChartTags: ParsedTag[] | undefined;
  const chartGroups: ParsedTag[][] = [];
  const songTags: ParsedTag[] = [];
  for (const tag of tags) {
    if (tag.name === "NOTEDATA") {
      if (currentChartTags !== undefined) {
        chartGroups.push(currentChartTags);
      }
      currentChartTags = [];
    } else if (currentChartTags === undefined) {
      songTags.push(tag);
    } else {
      currentChartTags.push(tag);
    }
  }
  if (currentChartTags !== undefined) {
    chartGroups.push(currentChartTags);
  }

  for (const tag of songTags) {
    if (!addLegacyChartIfNeeded(simfile, tag)) {
      simfile.songFields.push({ name: tag.name, value: tag.value.trim() });
    }
  }
  for (const group of chartGroups) {
    const chart = createChart();
    for (const tag of group) {
      if (tag.name === "NOTES") {
        chart.notes = parseMeasures(tag.value);
      } else {
        setChartField(chart, tag);
      }
    }
    simfile.charts.push(chart);
  }
  return simfile;
}

/** Read the first value for a tag in a song or chart field list. */
export function getFieldValue(
  fields: readonly SimfileField[],
  name: string,
): string | undefined {
  const normalizedName = name.toUpperCase();
  return fields.find((field) => field.name === normalizedName)?.value;
}
