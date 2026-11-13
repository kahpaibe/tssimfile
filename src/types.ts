/** A supported simfile serialization format. */
export type SimfileFormat = "sm" | "ssc";

/** A simfile tag that is preserved for serialization. */
export interface SimfileField {
  /** Uppercase tag name without the leading hash. */
  name: string;
  /** Raw tag value without the surrounding delimiters. */
  value: string;
}

/** A single editable chart and its measure-oriented note rows. */
export interface SimfileChart {
  /** StepMania step type, such as `dance-single`. */
  stepType: string;
  /** Chart description. */
  description: string;
  /** Difficulty name. */
  difficulty: string;
  /** Difficulty meter as written in the simfile. */
  meter: string;
  /** Legacy .sm radar value field. */
  radarValues: string;
  /** .ssc chart name. */
  chartName: string;
  /** .ssc chart style. */
  chartStyle: string;
  /** Chart credit. */
  credit: string;
  /** Chart-specific display BPM. */
  displayBpm: string;
  /** Unknown or format-specific chart tags. */
  extraFields: SimfileField[];
  /** Note rows grouped by measure. */
  notes: string[][];
}

/** A parsed song with common song-level fields and one or more charts. */
export interface Simfile {
  /** Format from which the model was parsed. */
  sourceFormat: SimfileFormat;
  /** Song-level tags, including timing and unknown tags. */
  songFields: SimfileField[];
  /** Song charts in file order. */
  charts: SimfileChart[];
}

/** Text produced by serializing a simfile to a target format. */
export interface SimfileConversionResult {
  /** The serialized simfile text. */
  text: string;
  /** The model that was serialized. */
  simfile: Simfile;
  /** Chart fields not representable in legacy .sm syntax. */
  warnings: string[];
}
