// Make the directory check fail after the fixture's temporary-file cleanup.
export const parseSources = (sources) =>
  new Map([...sources.keys()].map(path => [path, { file: undefined }]))

export const checkDirs = () => ({ findings: [], exported: 0, files: 0 })
