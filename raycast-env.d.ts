/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `search-tabs` command */
  export type SearchTabs = ExtensionPreferences & {
  /** Hidden Windows - Also list tabs from Orion windows that are not visible. Orion keeps closed windows around as hidden windows, so this is off by default. */
  "includeHiddenWindows": boolean
}
}

declare namespace Arguments {
  /** Arguments passed to the `search-tabs` command */
  export type SearchTabs = {}
}

