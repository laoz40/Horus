import { readFileSync } from "node:fs";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";

export default Effect.gen(function* () {
	const sql = yield* SqlClient.SqlClient;

	const schema = readFileSync(
		new URL("./004_normalize_muscle_groups.sql", import.meta.url),
		"utf8",
	);

	yield* sql.unsafe(schema);
});
