// Copies the stylesheets into dist: one base sheet and one file per theme.
// Apps import them explicitly, e.g. "@c-demone/canvas/styles.css".
import { cpSync, mkdirSync } from "node:fs"

mkdirSync("dist/themes", { recursive: true })
cpSync("src/styles.css", "dist/styles.css")
cpSync("src/themes/rubix.css", "dist/themes/rubix.css")
cpSync("src/themes/catena.css", "dist/themes/catena.css")
