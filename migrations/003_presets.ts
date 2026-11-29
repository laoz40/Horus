import { readFileSync } from "node:fs";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";

export default Effect.gen(function* () {
	const sql = yield* SqlClient.SqlClient;
	const schema = readFileSync(new URL("./003_presets.sql", import.meta.url), "utf8");
	yield* sql.unsafe(schema);
});
