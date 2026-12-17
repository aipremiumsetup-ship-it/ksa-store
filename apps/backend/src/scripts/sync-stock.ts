import type { ExecArgs } from "@medusajs/framework/types"
import { readFileSync } from "fs"
import { kindOf, syncStockFromFile } from "../lib/stock-sync"

/** npx medusa exec ./src/scripts/sync-stock.ts <path to Stock_Sheet.xlsm> [dry] [force] */
export default async function ({ container, args }: ExecArgs) {
  const path = args.find((a) => !["dry", "force"].includes(a))
  if (!path) throw new Error("Give the path to the stock sheet")
  const res = await syncStockFromFile(container, readFileSync(path), kindOf(path), {
    dryRun: args.includes("dry"),
    force: args.includes("force"),
  })
  console.log(JSON.stringify({ ...res, changes: (res as any).changes?.slice(0, 30) }, null, 2))
}
