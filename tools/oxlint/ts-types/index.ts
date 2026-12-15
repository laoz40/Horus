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

export default eslintCompatPlugin({
	meta: { name: "ts-types" },
	rules: { "no-intersection-types": noIntersectionTypes },
});
