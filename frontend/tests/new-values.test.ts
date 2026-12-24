// @vitest-environment happy-dom
/** Every test of the cards again, with the option values since v0.9.0. */
import { useNewValues } from "./helpers";

useNewValues();
await import("./card.test");
await import("./themed-cards.test");
