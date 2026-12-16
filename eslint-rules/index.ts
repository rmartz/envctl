import { noImmediateReturn } from "./no-immediate-return.ts";

/** This repository's own ESLint rules, registered as the `local` plugin. */
export const localPlugin = {
  meta: { name: "local" },
  rules: {
    "no-immediate-return": noImmediateReturn,
  },
};
