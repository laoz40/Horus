import net from "node:net";

import { z } from "zod";

const addressSchema = z.object({
	port: z.number().int().positive(),
});

export function findFreePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const server = net.createServer();

		server.unref();
		server.once("error", reject);

		server.listen(0, "127.0.0.1", () => {
			const parsed = addressSchema.safeParse(server.address());

			server.close((closeError) => {
				if (closeError) {
					reject(closeError);

					return;
				}

				if (!parsed.success) {
					reject(new Error("Could not determine an available port on 127.0.0.1"));

					return;
				}

				resolve(parsed.data.port);
			});
		});
	});
}
