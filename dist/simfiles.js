"use strict";
var Simfiles = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    SimfileFormatError: () => SimfileFormatError,
    convertSimfile: () => convertSimfile,
    getFieldValue: () => getFieldValue,
    parseSimfile: () => parseSimfile,
    serializeSimfile: () => serializeSimfile
  });

  // src/parser.ts
  var SimfileFormatError = class extends Error {
    /** Create a format error with a useful source location when available. */
    constructor(message) {
      super(message);
      this.name = "SimfileFormatError";
    }
  };
  function skipLine(text, index, line) {
    const end = text.indexOf("\n", index);
    if (end === -1) {
      return [text.length, line];
    }
    return [end + 1, line + 1];
  }
  function isDecorationLine(text) {
    const decoration = text.trim();
    return decoration.length >= 3 && /^[-=*_]+$/.test(decoration);
  }
  function isStandaloneUrl(text) {
    return /^[a-z][a-z0-9+.-]*:\/\/\S+$/i.test(text.trim());
  }
  function scanTags(source) {
    const text = source;
    const tags = [];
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
          `Expected a tag or comment at line ${line}, got ${JSON.stringify(text[index])}.`
        );
      }
      const tagLine = line;
      index += 1;
      const nameStart = index;
      while (index < text.length && ![":", ";", "\r", "\n"].includes(text[index] ?? "")) {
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
      const value = [];
      let terminated = false;
      while (index < text.length) {
        const previous = index === 0 ? "" : text[index - 1] ?? "";
        if (text.startsWith("//", index) && (index === 0 || /\s/.test(previous))) {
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
          `Tag #${name} opened at line ${tagLine} has no terminating semicolon.`
        );
      }
      tags.push({ name, value: value.join(""), line: tagLine });
    }
    return tags;
  }
  function splitEscaped(value, separator, maxSplits = Number.POSITIVE_INFINITY) {
    const parts = [];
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
  function parseMeasures(value) {
    return value.split(",").map(
      (measure) => measure.split(/\r?\n/).map((row) => row.trim()).filter((row) => row.length > 0)
    ).filter((measure) => measure.length > 0);
  }
  function createChart() {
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
      notes: []
    };
  }
  function parseLegacyNotes(tag) {
    const parts = splitEscaped(tag.value, ":", 5);
    if (parts.length !== 6) {
      throw new SimfileFormatError(
        `Expected six colon-separated values in #NOTES at line ${tag.line}.`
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
  function setChartField(chart, tag) {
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
  function addLegacyChartIfNeeded(simfile, tag) {
    if (tag.name !== "NOTES") {
      return false;
    }
    simfile.charts.push(parseLegacyNotes(tag));
    return true;
  }
  function createSimfile(sourceFormat) {
    return { sourceFormat, songFields: [], charts: [] };
  }
  function parseSimfile(source, format) {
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
    let currentChartTags;
    const chartGroups = [];
    const songTags = [];
    for (const tag of tags) {
      if (tag.name === "NOTEDATA") {
        if (currentChartTags !== void 0) {
          chartGroups.push(currentChartTags);
        }
        currentChartTags = [];
      } else if (currentChartTags === void 0) {
        songTags.push(tag);
      } else {
        currentChartTags.push(tag);
      }
    }
    if (currentChartTags !== void 0) {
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
  function getFieldValue(fields, name) {
    const normalizedName = name.toUpperCase();
    return fields.find((field) => field.name === normalizedName)?.value;
  }

  // src/serializer.ts
  function writeTag(field) {
    const value = field.value.replace(/;/g, "\\;");
    return `#${field.name.toUpperCase()}:${value};`;
  }
  function formatMeasures(measures) {
    return measures.map((measure) => measure.join("\n")).join("\n,\n");
  }
  function escapeLegacyHeader(value) {
    return value.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/;/g, "\\;");
  }
  function writeSm(simfile) {
    const output = simfile.songFields.map(writeTag);
    for (const chart of simfile.charts) {
      const header = [
        chart.stepType,
        chart.description,
        chart.difficulty,
        chart.meter,
        chart.radarValues
      ].map(escapeLegacyHeader).join(":");
      const measures = formatMeasures(chart.notes);
      output.push(`#NOTES:${header}:
${measures}
;`);
    }
    return output.join("\n");
  }
  function getSscChartFields(chart) {
    const fields = [];
    const knownFields = [
      ["CHARTNAME", chart.chartName],
      ["STEPSTYPE", chart.stepType],
      ["DESCRIPTION", chart.description],
      ["CHARTSTYLE", chart.chartStyle],
      ["DIFFICULTY", chart.difficulty],
      ["METER", chart.meter],
      ["RADARVALUES", chart.radarValues],
      ["CREDIT", chart.credit],
      ["DISPLAYBPM", chart.displayBpm]
    ];
    for (const [name, value] of knownFields) {
      if (value.length > 0) {
        fields.push({ name, value });
      }
    }
    fields.push(...chart.extraFields);
    return fields;
  }
  function writeSsc(simfile) {
    const output = [];
    if (getFieldValue(simfile.songFields, "VERSION") === void 0) {
      output.push("#VERSION:0.83;");
    }
    output.push(
      ...simfile.songFields.filter((field) => field.name !== "NOTEDATA").map(writeTag)
    );
    for (const chart of simfile.charts) {
      output.push("#NOTEDATA:;");
      output.push(...getSscChartFields(chart).map(writeTag));
      output.push(`#NOTES:
${formatMeasures(chart.notes)}
;`);
    }
    return output.join("\n");
  }
  function getSmWarnings(simfile) {
    const warnings = [];
    for (const [index, chart] of simfile.charts.entries()) {
      const unrepresented = [
        chart.chartName ? "CHARTNAME" : "",
        chart.chartStyle ? "CHARTSTYLE" : "",
        chart.credit ? "CREDIT" : "",
        chart.displayBpm ? "DISPLAYBPM" : "",
        ...chart.extraFields.map((field) => field.name)
      ].filter((field) => field.length > 0);
      if (unrepresented.length > 0) {
        warnings.push(
          `Chart ${index + 1} fields not represented in .sm: ${unrepresented.join(", ")}`
        );
      }
    }
    return warnings;
  }
  function serializeSimfile(simfile, outputFormat) {
    if (outputFormat !== "sm" && outputFormat !== "ssc") {
      throw new Error(`Unsupported simfile format: ${String(outputFormat)}.`);
    }
    if (outputFormat === "sm") {
      return {
        text: writeSm(simfile),
        simfile,
        warnings: getSmWarnings(simfile)
      };
    }
    return { text: writeSsc(simfile), simfile, warnings: [] };
  }
  function convertSimfile(source, sourceFormat, outputFormat) {
    const simfile = parseSimfile(source, sourceFormat);
    return serializeSimfile(simfile, outputFormat);
  }
  return __toCommonJS(index_exports);
})();
