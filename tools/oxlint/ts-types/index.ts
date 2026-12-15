import { defineRule, eslintCompatPlugin } from "@oxlint/plugins";

const noIntersectionTypes = defineRule({
	meta: {
		type: "suggestion",
		docs: { description: "Disallow TypeScript intersection types (`&`)." },
		messages: {
			noIntersection:
				"Avoid `&` intersection types. Build object shapes upward with `interface B extends A`, share a base `interface` across union branches with `extends`, or wrap nested shapes instead of flattening.",
		},
	},
	createOnce(context) {
		return {
			TSIntersectionType(node) {
				context.report({ node, messageId: "noIntersection" });
			},
		};
	},
});

const noIndexedReturnType = defineRule({
	meta: {
		type: "suggestion",
		docs: { description: "Disallow indexing into ReturnType<...>." },
		schema: [],
		messages: {
			noIndexedReturnType:
				"Avoid indexing into ReturnType<...>. Export a named interface or type from the source function/hook instead.",
		},
	},
	createOnce(context) {
		return {
			TSIndexedAccessType(node) {
				let current = node.objectType;

				while (current.type === "TSTypeReference" && current.typeName.type === "Identifier") {
					if (current.typeName.name === "ReturnType") {
						context.report({ node, messageId: "noIndexedReturnType" });

						return;
					}

					if (
						(current.typeName.name === "Awaited" || current.typeName.name === "NonNullable") &&
						current.typeArguments?.params.length === 1
					) {
						const [inner] = current.typeArguments.params;

						if (inner === undefined) {
							return;
						}

						current = inner;
						continue;
					}

					return;
				}
			},
		};
	},
});

export default eslintCompatPlugin({
	meta: { name: "ts-types" },
	rules: {
		"no-intersection-types": noIntersectionTypes,
		"no-indexed-return-type": noIndexedReturnType,
	},
});
