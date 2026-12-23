// The only Node.js API that the tests use, declared here to avoid a dependency
// on @types/node.
declare module "node:fs" {
    export function readFileSync(path: string, encoding: "utf8"): string;
}
