# StepMania Simfile Converter

Static GitHub Pages build for converting StepMania `.sm` and `.ssc` simfiles.
The site and standalone browser bundle are already included; no build step is
required.

## GitHub Pages setup

In the repository's **Settings → Pages**, choose **Deploy from a branch**, then
select the `gh-pages` branch and `/(root)` as the folder.

The site uses relative paths for the worker and bundle, so it works both at a
custom domain root and under a project-page path.