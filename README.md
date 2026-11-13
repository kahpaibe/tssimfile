# tssimfile

A TypeScript library for parsing, editing, serializing, and converting
StepMania `.sm` and `.ssc` simfiles.

## Development

```sh
pnpm install
pnpm test
```

The test command builds the TypeScript modules and the standalone browser bundle
at `dist/simfiles.js`, then runs the conversion tests.

## API

Import `parseSimfile`, `serializeSimfile`, or `convertSimfile` from the package
entry point. `convertSimfile` accepts source text, its format (`"sm"` or
`"ssc"`), and the target format, and returns serialized text with warnings.

The browser bundle exposes the same API as `Simfiles` when loaded from a
`<script>` tag.